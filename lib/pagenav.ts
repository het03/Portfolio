"use client";
// Context for page navigation through the transition (null outside the provider).
import { createContext, useContext } from "react";

export interface PageNavigation {
  navigate: (href: string) => void;
}

export const PageNavigationContext = createContext<PageNavigation | null>(null);

export const usePageNavigation = () => useContext(PageNavigationContext);
