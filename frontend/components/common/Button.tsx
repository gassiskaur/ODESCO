"use client";

import { cva, type VariantProps } from "class-variance-authority";
import { cn } from "@/lib/utils";

// Text is ALWAYS charcoal on pastel fills (6.8:1 on pink); never white-on-pink (1.9:1).
const buttonVariants = cva(
  "inline-flex items-center justify-center gap-2 rounded-full px-6 min-h-[44px] text-sm font-semibold transition-all duration-200 ease-out active:translate-y-px disabled:cursor-not-allowed disabled:opacity-45 disabled:hover:translate-y-0",
  {
    variants: {
      variant: {
        primary: "clay clay-pink clay-lift text-ink",
        secondary: "clay clay-lift text-ink",
        dark: "bg-ink text-surface shadow-clay-sm hover:bg-[#463E4A]",
        ghost: "text-ink hover:bg-white/70",
        link: "min-h-0 rounded-none px-0 underline decoration-blush-deep decoration-2 underline-offset-4 hover:decoration-ink",
      },
    },
    defaultVariants: { variant: "primary" },
  }
);

export interface ButtonProps
  extends React.ButtonHTMLAttributes<HTMLButtonElement>,
    VariantProps<typeof buttonVariants> {
  ref?: React.Ref<HTMLButtonElement>;
}

export function Button({ className, variant, ref, ...props }: ButtonProps) {
  return <button ref={ref} className={cn(buttonVariants({ variant }), className)} {...props} />;
}
