"use client";

import { useState, useRef, useEffect } from "react";
import { ChevronDown } from "lucide-react";
import type { OperationType } from "@/lib/types";
import { cn } from "@/lib/utils";

const OPTIONS: { value: OperationType; label: string }[] = [
  { value: "auto", label: "Auto Agent" },
  { value: "search", label: "Search Papers" },
  { value: "analyze", label: "Analyze Paper" },
  { value: "compare", label: "Compare Papers" },
  { value: "citations", label: "Citation Network" },
  { value: "research_gaps", label: "Research Gaps" },
];

interface OperationSelectorProps {
  value: OperationType;
  onChange: (value: OperationType) => void;
}

export function OperationSelector({ value, onChange }: OperationSelectorProps) {
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);
  const current = OPTIONS.find((o) => o.value === value) ?? OPTIONS[0];

  useEffect(() => {
    function onClickOutside(e: MouseEvent) {
      if (ref.current && !ref.current.contains(e.target as Node)) setOpen(false);
    }
    document.addEventListener("mousedown", onClickOutside);
    return () => document.removeEventListener("mousedown", onClickOutside);
  }, []);

  return (
    <div ref={ref} className="relative">
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        aria-haspopup="listbox"
        aria-expanded={open}
        className="clay clay-lift flex min-h-[40px] items-center gap-2 rounded-full px-4 text-sm font-semibold"
      >
        {current.label}
        <ChevronDown className={cn("h-4 w-4 transition-transform", open && "rotate-180")} strokeWidth={2.5} aria-hidden="true" />
      </button>

      {open && (
        <ul role="listbox" className="clay absolute bottom-full z-20 mb-2 w-56 rounded-3xl p-2">
          {OPTIONS.map((option) => (
            <li key={option.value}>
              <button
                type="button"
                role="option"
                aria-selected={option.value === value}
                onClick={() => { onChange(option.value); setOpen(false); }}
                className={cn(
                  "block min-h-[44px] w-full rounded-2xl px-4 text-left text-sm font-semibold transition-colors hover:bg-white/80",
                  option.value === value && "bg-blush/40"
                )}
              >
                {option.label}
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
