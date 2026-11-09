"use client";

import { useState, type ReactNode } from "react";
import { Header } from "./Header";
import { Sidebar } from "./Sidebar";

export function WorkspaceLayout({ projectId, children }: { projectId: string; children: ReactNode }) {
  const [navOpen, setNavOpen] = useState(false);

  return (
    <div className="flex h-dvh gap-3 p-3 sm:gap-4 sm:p-4">
      <div className="hidden w-80 shrink-0 md:block">
        <Sidebar projectId={projectId} />
      </div>

      {navOpen && (
        <div className="fixed inset-0 z-50 flex md:hidden">
          <div className="h-full w-[22rem] max-w-[88%] p-3">
            <Sidebar projectId={projectId} onNavigate={() => setNavOpen(false)} />
          </div>
          <button aria-label="Close menu" className="flex-1 bg-ink/40" onClick={() => setNavOpen(false)} />
        </div>
      )}

      <main className="clay clay-canvas flex min-w-0 flex-1 flex-col overflow-hidden rounded-panel">
        <Header onOpenNav={() => setNavOpen(true)} />
        <div className="min-h-0 flex-1">{children}</div>
      </main>
    </div>
  );
}
