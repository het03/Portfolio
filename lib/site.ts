// Site-wide constants: name, contact, URLs and the SEO description.
import { pages } from "@/lib/pages";

export const siteConfig = {
  name: "Het Gajera",
  email: "het36100@gmail.com",
  github: "https://github.com/het03",
  linkedin: "https://www.linkedin.com/in/het-gajera",
  url: "https://hetgajera.vercel.app",
  description:
    "Designer & Developer | Crafting engaging web experiences with a focus on animation, responsiveness, and interactivity",
  // Matches `--background` in app/globals.css.
  themeColor: "#f2f2f2",
} as const;

/** Every page, for the sitemap. The list itself is lib/pages.ts. */
export const routes = pages.map((page) => page.href);
