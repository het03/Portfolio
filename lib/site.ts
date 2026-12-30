export const siteConfig = {
  name: "Het Gajera",
  url: "https://hetgajera.vercel.app",
  description:
    "Designer & Developer | Crafting engaging web experiences with a focus on animation, responsiveness, and interactivity",
  // Matches `--background` in the default (dark) theme.
  themeColor: "#121212",
} as const;

export const routes = ["/", "/about", "/works", "/resume", "/contact"] as const;
