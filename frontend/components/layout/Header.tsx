"use client";

import { LogOut, Menu } from "lucide-react";
import { useAuth } from "@/lib/auth-context";

export function Header({ onOpenNav }: { onOpenNav?: () => void }) {
  const { user, logout } = useAuth();
  const initial = (user?.name || user?.email || "?").charAt(0).toUpperCase();

  return (
    <header className="flex items-center justify-between gap-3 px-4 py-3 sm:px-6">
      <div className="flex items-center gap-3">
        {onOpenNav && (
          <button onClick={onOpenNav} aria-label="Open research sessions" className="clay clay-lift grid h-11 w-11 place-items-center rounded-full md:hidden">
            <Menu className="h-5 w-5" strokeWidth={2} />
          </button>
        )}
        <p className="text-xs font-bold uppercase tracking-[0.16em] text-ink-soft">Research workspace</p>
      </div>
      {user && (
        <div className="flex items-center gap-2">
          <span className="clay hidden items-center gap-2 rounded-full py-1.5 pl-1.5 pr-4 text-sm font-medium sm:flex">
            <span className="grid h-8 w-8 place-items-center rounded-full bg-blush font-bold">{initial}</span>
            <span className="max-w-[14rem] truncate">{user.email}</span>
          </span>
          <button onClick={logout} aria-label="Log out" className="clay clay-lift grid h-11 w-11 place-items-center rounded-full">
            <LogOut className="h-5 w-5" strokeWidth={2} />
          </button>
        </div>
      )}
    </header>
  );
}
