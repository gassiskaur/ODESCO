"use client";

import Link from "next/link";
import { Check, Pencil, RotateCcw, Trash2 } from "lucide-react";
import type { Project } from "@/lib/types";
import { relativeDay } from "@/lib/format";
import { cn } from "@/lib/utils";
import { DeadlineBadge } from "./DeadlineBadge";

const TONES = ["clay-pink", "clay-lilac", "clay-mint", "clay-powder", "clay-butter"];

/** Stable per project (hash of id), so a card keeps its colour when the list re-sorts. */
function toneFor(id: string) {
  let h = 0;
  for (const c of id) h = (h * 31 + c.charCodeAt(0)) >>> 0;
  return TONES[h % TONES.length];
}

interface ProjectCardProps {
  project: Project;
  onEdit: (p: Project) => void;
  onToggleComplete: (p: Project) => void;
  onDelete: (p: Project) => void;
}

export function ProjectCard({ project, onEdit, onToggleComplete, onDelete }: ProjectCardProps) {
  const completed = project.status === "completed";
  const iconBtn = "relative z-10 grid h-9 w-9 place-items-center rounded-full bg-white/70 transition hover:bg-white";

  return (
    <article className={cn("clay clay-lift group relative flex min-h-[220px] flex-col rounded-card p-6", toneFor(project.id), completed && "opacity-80")}>
      {/* Stretched link makes the whole card clickable without nesting buttons inside an <a> */}
      <Link href={`/projects/${project.id}`} aria-label={`Open project ${project.title}`} className="absolute inset-0 z-0 rounded-card" />

      <div className="relative flex items-start justify-between gap-3">
        <DeadlineBadge deadline={project.deadline} status={project.status} />
        <div className="flex gap-1.5">
          <button onClick={() => onToggleComplete(project)} aria-label={completed ? "Reopen project" : "Mark project complete"} className={iconBtn}>
            {completed ? <RotateCcw className="h-4 w-4" strokeWidth={2.2} /> : <Check className="h-4 w-4" strokeWidth={2.5} />}
          </button>
          <button onClick={() => onEdit(project)} aria-label="Edit project" className={iconBtn}>
            <Pencil className="h-4 w-4" strokeWidth={2.2} />
          </button>
          <button onClick={() => onDelete(project)} aria-label="Delete project" className={iconBtn}>
            <Trash2 className="h-4 w-4" strokeWidth={2.2} />
          </button>
        </div>
      </div>

      <h3 className="relative mt-5 text-2xl font-extrabold leading-tight">{project.title}</h3>
      {project.research_question ? (
        <p className="relative mt-2 line-clamp-3 text-sm font-medium">{project.research_question}</p>
      ) : (
        <p className="relative mt-2 text-sm font-medium">{project.is_unsorted ? "Threads from before projects existed." : "No research question yet."}</p>
      )}

      <p className="relative mt-auto pt-5 text-xs font-semibold">
        {project.session_count} thread{project.session_count === 1 ? "" : "s"}
        {project.last_activity && <> &middot; updated {relativeDay(project.last_activity).toLowerCase()}</>}
      </p>
    </article>
  );
}
