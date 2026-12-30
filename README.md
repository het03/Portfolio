# Het Gajera — Portfolio

Personal portfolio site: <https://hetgajera.vercel.app>

Built with Next.js (App Router), React 18, Tailwind CSS, Framer Motion, `next-themes` and `react-pdf`. Deployed on Vercel.

## Getting started

Requires Node.js 20.9 or newer.

```bash
npm install
cp .env.example .env.local   # then fill in the values below
npm run dev                  # http://localhost:3000
```

| Script          | What it does                    |
| --------------- | ------------------------------- |
| `npm run dev`   | Start the dev server            |
| `npm run build` | Production build                |
| `npm start`     | Serve the production build      |
| `npm run lint`  | Run ESLint (flat config)        |

## Environment variables

Used by the contact form API (`app/api/contact/route.ts`).

| Variable           | Required | Description                                                                 |
| ------------------ | -------- | --------------------------------------------------------------------------- |
| `EMAIL_USER`       | yes      | Gmail address used to send the emails                                       |
| `EMAIL_PASSWORD`   | yes      | Gmail [App Password](https://support.google.com/accounts/answer/185833)     |
| `CONTACT_TO_EMAIL` | no       | Where messages are delivered. Defaults to `EMAIL_USER`                      |

Set the same variables in the Vercel project settings for production.

## Project structure

```
app/
  layout.tsx          Root layout: metadata, fonts, theme + motion providers
  page.tsx            Home
  about/ works/ resume/ contact/
  api/contact/        Contact form endpoint (validation, honeypot, rate limit)
  sitemap.ts robots.ts
components/           Header, Footer, Navigation
components/UI/        Back button, theme switcher, providers
lib/site.ts           Site name, URL, description and routes (used for SEO)
public/pdfs/          Resume PDF
```

## Notes

- **Adding a page:** create `app/<name>/page.tsx` and add the path to `routes` in `lib/site.ts` so it appears in the sitemap.
- **Updating the resume:** replace `public/pdfs/Myres.pdf`. The file name is kept because the URL may be linked elsewhere; the download button saves it as `Het-Gajera-Resume.pdf`.
- **PDF worker:** `pdfjs-dist` is pinned to the exact version `react-pdf` depends on. If you upgrade `react-pdf`, update that pin to match.
- **Custom domain:** change `url` in `lib/site.ts`.
- **Rate limiting:** the contact API's limiter is per serverless instance (best effort). Use a shared store such as Upstash for a hard limit.
