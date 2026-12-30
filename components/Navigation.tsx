"use client";
import Link from "next/link";
import { motion } from "framer-motion";
import React, { useState } from "react";

interface NavItem {
  href: string;
  label: string;
}

const navItems: NavItem[] = [
  { href: "/about", label: "ABOUT" },
  { href: "/works", label: "WORKS" },
  { href: "/resume", label: "RESUME" },
  { href: "/contact", label: "CONTACT" },
];

export default function Navigation() {
  const [hoveredIndex, setHoveredIndex] = useState<number | null>(null);

  return (
    <motion.nav
      aria-label="Main"
      initial={{ scale: 0, opacity: 0 }}
      animate={{ scale: 1, opacity: 1 }}
      transition={{ duration: 0.7 }}
      className="flex flex-grow items-center justify-center md:justify-center lg:justify-end xl:justify-end font-black overflow-visible"
    >
      <ul
        className={`md:mr-0 text-4xl items-center md:text-6xl lg:text-6xl lg:mr-14 xl:text-7xl xl:mr-28 2xl:text-8xl flex flex-col md:items-center lg:items-end xl:items-end list-none ${
          hoveredIndex !== null ? "parent-hover" : ""
        }`}
      >
        {navItems.map((item, index) => (
          <li
            key={item.href}
            className={`flex items-center h-full nav-item ${
              hoveredIndex === index ? "hovered" : ""
            }`}
            onMouseEnter={() => setHoveredIndex(index)}
            onMouseLeave={() => setHoveredIndex(null)}
            onFocus={() => setHoveredIndex(index)}
            onBlur={() => setHoveredIndex(null)}
          >
            <Link
              href={item.href}
              className="p-1 lg:p-2 visited:text-foreground"
            >
              {item.label}
            </Link>
          </li>
        ))}
      </ul>
    </motion.nav>
  );
}
