import { deadlineInfo, type DeadlineState } from "@/lib/deadline";
import type { ProjectStatus } from "@/lib/types";
import { cn } from "@/lib/utils";

// The dot is decoration; the label text always carries the meaning.
const DOT: Record<DeadlineState, string> = {
  overdue: "bg-[#D6457F]",
  today: "bg-[#E0A526]",
  soon: "bg-[#E0A526]",
  ok: "bg-[#3DAF87]",
  none: "bg-[#A89FAD]",
  done: "bg-[#5B9BD5]",
};

export function DeadlineBadge({ deadline, status, className }: {
  deadline: string | null; status?: ProjectStatus; className?: string;
}) {
  const { state, label } = deadlineInfo(deadline, status);
  return (
    <span className={cn("inline-flex items-center gap-1.5 whitespace-nowrap rounded-full bg-white/85 px-3 py-1 text-xs font-semibold shadow-clay-sm", className)}>
      <span aria-hidden="true" className={cn("h-2 w-2 rounded-full", DOT[state])} />
      {label}
    </span>
  );
}
