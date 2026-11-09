import type { ProjectStatus } from "./types";

export type DeadlineState = "none" | "overdue" | "today" | "soon" | "ok" | "done";

/** "YYYY-MM-DD" -> local midnight. `new Date("2026-11-15")` would parse as UTC and
 *  shift a day for anyone west of Greenwich, so build the date from its parts. */
export function parseLocalDate(iso: string): Date {
  const [y, m, d] = iso.split("-").map(Number);
  return new Date(y, m - 1, d);
}

/** Whole calendar days from `now`'s date to the deadline (negative = overdue).
 *  Math.round absorbs the 23h/25h days around daylight-saving changes. */
export function daysUntil(iso: string, now: Date = new Date()): number {
  const today = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  return Math.round((parseLocalDate(iso).getTime() - today.getTime()) / 86400000);
}

export function deadlineInfo(
  deadline: string | null,
  status: ProjectStatus = "active",
  now: Date = new Date()
): { state: DeadlineState; label: string } {
  if (status === "completed") return { state: "done", label: "Completed" };
  if (status === "archived") return { state: "done", label: "Archived" };
  if (!deadline) return { state: "none", label: "No deadline" };

  const n = daysUntil(deadline, now);
  if (n < 0) return { state: "overdue", label: `Overdue by ${-n} day${n === -1 ? "" : "s"}` };
  if (n === 0) return { state: "today", label: "Due today" };
  if (n === 1) return { state: "soon", label: "Due tomorrow" };
  if (n <= 3) return { state: "soon", label: `Due in ${n} days` };
  if (n <= 14) return { state: "ok", label: `Due in ${n} days` };
  const label = parseLocalDate(deadline).toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" });
  return { state: "ok", label: `Due ${label}` };
}
