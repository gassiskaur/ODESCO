import { Check } from "lucide-react";
import { cn } from "@/lib/utils";

interface PaperSelectionProps {
  checked: boolean;
  onToggle: () => void;
  label: string;
}

export function PaperSelection({ checked, onToggle, label }: PaperSelectionProps) {
  return (
    <button
      type="button"
      role="checkbox"
      aria-checked={checked}
      aria-label={`Select "${label}" for comparison`}
      onClick={onToggle}
      className={cn(
        "grid h-11 w-11 shrink-0 place-items-center rounded-2xl transition-all",
        checked ? "clay clay-pink" : "field hover:bg-white"
      )}
    >
      {checked && <Check className="h-5 w-5" strokeWidth={3} />}
    </button>
  );
}
