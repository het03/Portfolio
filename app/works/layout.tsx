import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "Works",
  description:
    "Selected projects by Het Gajera: PDF chat, e-commerce admin and storefront, plant identification and this portfolio.",
  alternates: { canonical: "/works" },
};

export default function WorksLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return children;
}
