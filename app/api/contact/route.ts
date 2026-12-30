import { NextResponse } from "next/server";
import nodemailer from "nodemailer";

export const runtime = "nodejs";

const MAX = { name: 150, email: 150, message: 1000 };
const MIN = { name: 2, message: 10 };
const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

// Best-effort, per-instance rate limit (resets on cold start / differs per
// serverless instance). Use a shared store (e.g. Upstash) for a hard limit.
const WINDOW_MS = 10 * 60 * 1000;
const MAX_PER_WINDOW = 5;
const hits = new Map<string, number[]>();

function rateLimited(ip: string): boolean {
  const now = Date.now();
  const recent = (hits.get(ip) ?? []).filter((t) => now - t < WINDOW_MS);
  recent.push(now);
  hits.set(ip, recent);
  if (hits.size > 1000) {
    for (const [key, times] of hits) {
      if (times.every((t) => now - t >= WINDOW_MS)) hits.delete(key);
    }
  }
  return recent.length > MAX_PER_WINDOW;
}

function escapeHtml(value: string): string {
  return value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

// Strip CR/LF so user input can never inject extra mail headers.
const singleLine = (value: string) => value.replace(/[\r\n]+/g, " ").trim();

export async function POST(req: Request) {
  const ip = req.headers.get("x-forwarded-for")?.split(",")[0]?.trim() ?? "unknown";
  if (rateLimited(ip)) {
    return NextResponse.json(
      { error: "Too many requests. Please try again later." },
      { status: 429 }
    );
  }

  let body: Record<string, unknown>;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: "Invalid request body" }, { status: 400 });
  }

  // Honeypot: real users never fill this hidden field. Pretend success to bots.
  if (typeof body.website === "string" && body.website.length > 0) {
    return NextResponse.json({ message: "Email sent successfully!" });
  }

  const name = typeof body.name === "string" ? singleLine(body.name) : "";
  const email = typeof body.email === "string" ? singleLine(body.email) : "";
  const message = typeof body.message === "string" ? body.message.trim() : "";

  if (
    name.length < MIN.name || name.length > MAX.name ||
    email.length > MAX.email || !EMAIL_RE.test(email) ||
    message.length < MIN.message || message.length > MAX.message
  ) {
    return NextResponse.json({ error: "Invalid form data" }, { status: 400 });
  }

  const { EMAIL_USER, EMAIL_PASSWORD, CONTACT_TO_EMAIL } = process.env;
  if (!EMAIL_USER || !EMAIL_PASSWORD) {
    console.error("Contact form: EMAIL_USER / EMAIL_PASSWORD are not configured");
    return NextResponse.json({ error: "Failed to send email" }, { status: 500 });
  }

  try {
    const transporter = nodemailer.createTransport({
      service: "gmail",
      auth: { user: EMAIL_USER, pass: EMAIL_PASSWORD },
    });

    await transporter.sendMail({
      from: EMAIL_USER,
      to: CONTACT_TO_EMAIL || EMAIL_USER,
      replyTo: `"${name.replace(/"/g, "")}" <${email}>`,
      subject: `New message from ${name}`,
      text: `Name: ${name}\nEmail: ${email}\n\n${message}`,
      html: `<p><strong>Name:</strong> ${escapeHtml(name)}</p>
<p><strong>Email:</strong> ${escapeHtml(email)}</p>
<p><strong>Message:</strong></p>
<p>${escapeHtml(message).replace(/\n/g, "<br>")}</p>`,
    });

    return NextResponse.json({ message: "Email sent successfully!" });
  } catch (error) {
    console.error("Error sending email:", error);
    return NextResponse.json({ error: "Failed to send email" }, { status: 500 });
  }
}
