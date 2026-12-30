"use client";
import BackButton from "@/components/UI/back-button";
import React, { useState } from "react";

type Status =
  | { type: "idle" }
  | { type: "sending" }
  | { type: "success" | "error"; message: string };

// Underline-only fields: on focus the underline gets thicker and brighter
// (keyboard and mouse), so the focused field is always visible.
const fieldClass =
  "w-full bg-transparent border-b-2 border-primary focus:outline-none focus:border-foreground focus:shadow-[0_2px_0_0_hsl(var(--foreground))] h-auto text-xs md:text-base";

export default function ContactPage() {
  const [status, setStatus] = useState<Status>({ type: "idle" });

  async function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (status.type === "sending") return;

    const form = event.currentTarget;
    const data = Object.fromEntries(new FormData(form));

    setStatus({ type: "sending" });
    try {
      const response = await fetch("/api/contact", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(data),
      });

      if (response.ok) {
        form.reset();
        form.querySelector("textarea")?.style.removeProperty("height");
        setStatus({
          type: "success",
          message: "Message sent. Thanks, I'll get back to you soon.",
        });
      } else if (response.status === 429) {
        setStatus({
          type: "error",
          message: "Too many messages. Please try again in a few minutes.",
        });
      } else if (response.status === 400) {
        setStatus({
          type: "error",
          message: "Please check your details and try again.",
        });
      } else {
        setStatus({
          type: "error",
          message: "Message failed to send. Please try again later.",
        });
      }
    } catch {
      setStatus({
        type: "error",
        message: "Network error. Please check your connection and try again.",
      });
    }
  }

  const sending = status.type === "sending";

  return (
    <div className="min-h-dvh flex flex-col">
      <BackButton />
      <div className="flex-1 flex flex-col items-center justify-center w-full">
        <div className="grid w-full border-y-2 border-primary">
          {/* Upper Section with Fixed Height */}
          <div className="grid grid-cols-3 w-full h-28 md:h-64 border-b-2 border-primary">
            <div
              aria-hidden="true"
              className="col-span-1 antialiased border-r-2 border-primary bg-[length:4.9rem_4.9rem] md:bg-[length:8.9rem_8.9rem] dark:bg-[linear-gradient(-45deg,_white_25%,_transparent_25%,_transparent_50%,_white_50%,_white_75%,_transparent_75%,_transparent)] bg-[linear-gradient(-45deg,_black_25%,_transparent_25%,_transparent_50%,_black_50%,_black_75%,_transparent_75%,_transparent)] h-full"
            ></div>
            <h1 className="col-span-2 flex items-center justify-center h-full font-black md:text-3xl xl:text-6xl">
              CONTACT
            </h1>
          </div>

          {/* Lower Section with Flex Grow */}
          <div className="flex-grow">
            <div className="grid md:h-64">
              <form
                onSubmit={handleSubmit}
                className="grid col-span-4 grid-cols-1 md:grid-cols-4"
              >
                {/* Honeypot: hidden from users, bots fill it in */}
                <input
                  type="text"
                  name="website"
                  tabIndex={-1}
                  autoComplete="off"
                  aria-hidden="true"
                  className="absolute left-[-9999px] h-0 w-0 opacity-0"
                />
                <div className="grid md:col-span-3 md:grid-cols-3 px-6 py-12 md:px-0 md:py-0">
                  <div className="col-span-1 place-content-center pb-8 md:mx-8">
                    <label htmlFor="name" className="sr-only">
                      Name
                    </label>
                    <input
                      placeholder="NAME"
                      type="text"
                      id="name"
                      name="name"
                      autoComplete="name"
                      minLength={2}
                      maxLength={150}
                      required
                      className={fieldClass}
                    />
                  </div>
                  <div className="col-span-1 place-content-center pb-8 md:mx-8">
                    <label htmlFor="email" className="sr-only">
                      Email
                    </label>
                    <input
                      placeholder="EMAIL"
                      type="email"
                      id="email"
                      name="email"
                      autoComplete="email"
                      minLength={5}
                      maxLength={150}
                      required
                      className={fieldClass}
                    />
                  </div>
                  <div className="col-span-1 place-content-center pb-8 md:mx-8">
                    <label htmlFor="message" className="sr-only">
                      Message
                    </label>
                    <textarea
                      placeholder="MESSAGE"
                      name="message"
                      id="message"
                      autoComplete="off"
                      minLength={10}
                      maxLength={1000}
                      required
                      rows={1}
                      onInput={(e) => {
                        e.currentTarget.style.height = "auto";
                        e.currentTarget.style.height = `${Math.min(
                          e.currentTarget.scrollHeight,
                          160
                        )}px`;
                      }}
                      className={`${fieldClass} resize-none overflow-y-auto pt-2 lg:pt-1.5`}
                    />
                  </div>
                </div>
                <div className="col-span-1">
                  <button
                    type="submit"
                    disabled={sending}
                    className="w-full bg-foreground hover:bg-mixed active:bg-background active:text-foreground text-background font-bold transition-colors duration-300 ease-in-out border-l-2 border-primary text-2xl xl:text-6xl md:text-3xl h-28 md:h-full focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-inset focus-visible:ring-background disabled:opacity-60 disabled:cursor-not-allowed"
                  >
                    {sending ? "SENDING…" : "SEND"}
                  </button>
                </div>
              </form>
            </div>
            {/* Always rendered (so screen readers announce changes to it), but
                it only takes up space while there is a message to show. */}
            <p
              role="status"
              aria-live="polite"
              className={`px-6 text-center text-xs md:text-base font-normal ${
                status.type === "success" || status.type === "error"
                  ? "py-3"
                  : ""
              } ${status.type === "error" ? "text-red-500" : "text-mixed"}`}
            >
              {status.type === "success" || status.type === "error"
                ? status.message
                : ""}
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}
