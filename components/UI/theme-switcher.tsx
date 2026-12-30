"use client";
import React from "react";
import { useTheme } from "next-themes";
import { Sun, Moon } from "lucide-react";

const ThemeSwitcher: React.FC = () => {
  const { resolvedTheme, setTheme } = useTheme();

  // The theme is only known on the client, so render both icons and let CSS
  // (the `dark` class on <html>) pick one. This avoids a hydration mismatch.
  return (
    <button
      type="button"
      onClick={() => setTheme(resolvedTheme === "dark" ? "light" : "dark")}
      aria-label="Toggle light/dark theme"
      className="p-1"
    >
      <Moon className="hidden dark:block w-6 h-6" aria-hidden="true" />
      <Sun className="block dark:hidden w-6 h-6" aria-hidden="true" />
    </button>
  );
};

export default ThemeSwitcher;
