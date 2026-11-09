import type { CSSProperties } from "react";
import { cn } from "@/lib/utils";

type Tone = "pink" | "lilac" | "mint" | "powder" | "butter";
const ORB: Record<Tone, string> = {
  pink: "", lilac: "orb-lilac", mint: "orb-mint", powder: "orb-powder", butter: "orb-butter",
};
const GRAD: Record<Tone, [string, string]> = {
  pink: ["#FBD0E5", "#F09BC8"], lilac: ["#E8DBF9", "#C9AEEF"], mint: ["#CDF3E5", "#9EDCC2"],
  powder: ["#CBE7F9", "#9CCBEE"], butter: ["#FAEDB9", "#F0D47A"],
};

export function Orb({ tone = "pink", size = 48, className, style }: {
  tone?: Tone; size?: number; className?: string; style?: CSSProperties;
}) {
  return <span aria-hidden="true" className={cn("orb block", ORB[tone], className)} style={{ width: size, height: size, ...style }} />;
}

/** Torus: a masked gradient disc; drop-shadow goes on the wrapper because mask clips box-shadow. */
export function Ring({ tone = "lilac", size = 160, className, style }: {
  tone?: Tone; size?: number; className?: string; style?: CSSProperties;
}) {
  const [a, b] = GRAD[tone];
  return (
    <span aria-hidden="true" className={cn("block", className)} style={{ width: size, height: size, filter: "drop-shadow(0 14px 16px rgb(120 90 170 / 0.28))", ...style }}>
      <span className="block h-full w-full rounded-full"
        style={{
          background: `radial-gradient(circle at 32% 24%, #fff 0 4%, ${a} 7% 55%, ${b} 100%)`,
          WebkitMask: "radial-gradient(circle, transparent 0 27%, #000 28%)",
          mask: "radial-gradient(circle, transparent 0 27%, #000 28%)",
        }} />
    </span>
  );
}

export function Capsule({ tone = "mint", w = 90, h = 190, className, style }: {
  tone?: Tone; w?: number; h?: number; className?: string; style?: CSSProperties;
}) {
  const [a, b] = GRAD[tone];
  return (
    <span aria-hidden="true" className={cn("block", className)}
      style={{ width: w, height: h, borderRadius: 9999, background: `linear-gradient(150deg, ${a}, ${b})`,
        boxShadow: "0 16px 24px rgb(90 160 130 / 0.25), inset 5px 6px 12px rgb(255 255 255 / 0.55), inset -6px -8px 14px rgb(0 0 0 / 0.05)", ...style }} />
  );
}

export function SoftTile({ tone = "powder", size = 120, className, style, children }: {
  tone?: Tone; size?: number; className?: string; style?: CSSProperties; children?: React.ReactNode;
}) {
  const [a, b] = GRAD[tone];
  return (
    <span aria-hidden="true" className={cn("grid place-items-center", className)}
      style={{ width: size, height: size, borderRadius: size * 0.3, background: `linear-gradient(145deg, ${a}, ${b})`,
        boxShadow: "0 16px 26px rgb(100 150 200 / 0.28), inset 5px 6px 12px rgb(255 255 255 / 0.6), inset -6px -8px 14px rgb(0 0 0 / 0.05)", ...style }}>
      {children}
    </span>
  );
}

/** Three overlapping orbs - the brand mark. */
export function LogoMark({ size = 40 }: { size?: number }) {
  return (
    <span aria-hidden="true" className="relative block" style={{ width: size, height: size }}>
      <Orb tone="pink" size={size * 0.62} className="absolute left-0 top-[10%]" />
      <Orb tone="lilac" size={size * 0.5} className="absolute right-0 top-0" />
      <Orb tone="mint" size={size * 0.46} className="absolute bottom-0 right-[12%]" />
    </span>
  );
}

/** Composed hero illustration used on the auth screens and empty states. */
export function HeroCluster({ scale = 1, className }: { scale?: number; className?: string }) {
  const s = (n: number) => n * scale;
  return (
    <div aria-hidden="true" className={cn("relative", className)} style={{ width: s(360), height: s(340) }}>
      <Capsule tone="mint" w={s(100)} h={s(210)} className="float-slow absolute" style={{ right: s(40), top: 0, transform: "rotate(14deg)", animationDelay: "-2s" }} />
      <Ring tone="lilac" size={s(210)} className="float-slow absolute" style={{ left: 0, top: s(70) }} />
      <SoftTile tone="powder" size={s(150)} className="absolute" style={{ right: 0, bottom: s(20), transform: "rotate(10deg)" }}>
        <svg width={s(64)} height={s(64)} viewBox="0 0 24 24" fill="none" stroke="#fff" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round"><path d="M5 12.5l4.5 4.5L19 7.5" /></svg>
      </SoftTile>
      <Orb tone="butter" size={s(96)} className="float-slow absolute" style={{ left: s(96), bottom: s(8), animationDelay: "-4s" }} />
      <Orb tone="butter" size={s(34)} className="absolute" style={{ right: s(120), top: s(-4) }} />
    </div>
  );
}
