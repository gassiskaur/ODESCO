import type { ReactNode } from "react";
import { BRAND } from "@/lib/brand";
import { HeroCluster, LogoMark } from "@/components/common/Decor";

export function AuthShell({ title, subtitle, children, footer }: {
  title: string; subtitle: string; children: ReactNode; footer: ReactNode;
}) {
  return (
    <div className="flex min-h-dvh p-3 sm:p-5">
      <div className="mx-auto grid w-full max-w-6xl items-stretch gap-4 lg:grid-cols-[1.1fr_1fr]">
        {/* Hero panel (desktop) */}
        <section className="clay clay-pink relative hidden flex-col justify-between overflow-hidden rounded-panel p-10 lg:flex">
          <div className="flex items-center gap-3">
            <LogoMark size={44} />
            <span className="text-2xl font-extrabold tracking-tight">{BRAND}</span>
          </div>
          <div>
            <h1 className="text-5xl font-extrabold leading-[1.02] tracking-tighter xl:text-6xl">
              Research, grounded in real papers.
            </h1>
            <p className="mt-5 max-w-md text-lg font-medium">
              Search OpenAlex, compare papers side by side and trace every claim back to its source.
            </p>
          </div>
          <HeroCluster className="self-end" />
        </section>

        {/* Compact hero banner (mobile / tablet) */}
        <section className="clay clay-pink relative flex items-center justify-between gap-2 overflow-hidden rounded-panel p-6 lg:hidden">
          <div>
            <div className="flex items-center gap-3">
              <LogoMark size={36} />
              <span className="text-xl font-extrabold tracking-tight">{BRAND}</span>
            </div>
            <p className="mt-3 max-w-[10.5rem] text-lg font-extrabold leading-tight tracking-tight sm:max-w-xs sm:text-2xl">
              Research, grounded in real papers.
            </p>
          </div>
          <HeroCluster scale={0.34} className="-mr-3 shrink-0" />
        </section>

        {/* Form panel */}
        <section className="clay flex flex-col justify-center rounded-panel p-6 sm:p-10">
          <h2 className="text-3xl font-extrabold sm:text-4xl">{title}</h2>
          <p className="mt-2 text-base text-ink-soft">{subtitle}</p>
          <div className="mt-8">{children}</div>
          <p className="mt-6 text-sm text-ink-soft">{footer}</p>
        </section>
      </div>
    </div>
  );
}

export function FormField({ label, ...props }: { label: string } & React.InputHTMLAttributes<HTMLInputElement>) {
  return (
    <label className="block">
      <span className="mb-2 block text-sm font-semibold">{label}</span>
      <input
        {...props}
        className="field min-h-[52px] w-full rounded-full px-5 text-[15px] outline-none placeholder:text-ink-soft"
      />
    </label>
  );
}
