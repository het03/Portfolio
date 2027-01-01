// Pages in scroll order: scrolling past an end goes to the next or previous page.
export const pages = [
  { href: "/", label: "Cover" },
  { href: "/about", label: "About" },
  { href: "/work", label: "Work" },
] as const;

export const pageIndex = (pathname: string) =>
  pages.findIndex((page) => page.href === pathname);
