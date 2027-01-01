# Het Gajera — Portfolio

Personal portfolio site: <https://hetgajera.vercel.app>

Built with Next.js (App Router), React 19 and Tailwind CSS. The effects are Canvas 2D and CSS. Deployed on Vercel.

## Getting started

Requires Node.js 20.9 or newer.

```bash
npm install
npm run dev                  # http://localhost:3000
```

| Script          | What it does               |
| --------------- | -------------------------- |
| `npm run dev`   | Start the dev server       |
| `npm run build` | Production build           |
| `npm start`     | Serve the production build |
| `npm run lint`  | Run ESLint (flat config)   |

## Project structure

```
app/
  layout.tsx          Root layout: metadata, fonts, page transition
  page.tsx            Cover
  about/ work/        Pages
  sitemap.ts robots.ts
components/           PageShell, Header, PageLabel, HomeCover, TesseractWall
components/fx/        Datamosh, cursor trail, page transition, cover name
lib/site.ts           Site name, URL, description (used for SEO)
lib/pages.ts          Order the pages are scrolled through
```

## Notes

- **Adding a page:** create `app/<name>/page.tsx` and add it to `pages` in `lib/pages.ts`: that list drives the sitemap and the order the scroll moves through.
- **Custom domain:** change `url` in `lib/site.ts`.
