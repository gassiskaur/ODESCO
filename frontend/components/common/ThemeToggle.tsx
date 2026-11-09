"use client";

import { Moon, Sun } from "lucide-react";
import { useTheme } from "@/lib/theme-context";

// Not rendered anywhere yet: the clay design ships light-only. Re-enable together
// with a dusk palette and <ThemeProvider> in app/layout.tsx.
export function ThemeToggle() {
  const { theme, toggleTheme } = useTheme();
  const isDark = theme === "dark";
  return (
    <button
      type="button"
      role="switch"
      aria-checked={isDark}
      aria-label={`Switch to ${isDark ? "light" : "dark"} mode`}
      onClick={toggleTheme}
      className="clay clay-lift flex min-h-[44px] w-full items-center justify-between gap-2 rounded-full px-4 text-sm font-semibold"
    >
      <span className="flex items-center gap-2">
        {isDark ? <Moon className="h-4 w-4" strokeWidth={2} /> : <Sun className="h-4 w-4" strokeWidth={2} />}
        {isDark ? "Dusk" : "Light"}
      </span>
      <span className="clay-inset relative inline-flex h-6 w-11 shrink-0 items-center rounded-full p-0.5">
        <span className={`orb block h-5 w-5 transition-transform duration-150 ${isDark ? "translate-x-5" : "translate-x-0"}`} />
      </span>
    </button>
  );
}
