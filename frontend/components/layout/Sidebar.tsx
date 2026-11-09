"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import { ChevronLeft, Plus, Trash2 } from "lucide-react";
import { projectsApi, researchApi } from "@/lib/api-client";
import type { Project, ResearchSession } from "@/lib/types";
import { relativeDay } from "@/lib/format";
import { cn } from "@/lib/utils";
import { Button } from "@/components/common/Button";
import { DeadlineBadge } from "@/components/projects/DeadlineBadge";

export function Sidebar({ projectId, onNavigate }: { projectId: string; onNavigate?: () => void }) {
  const [project, setProject] = useState<Project | null>(null);
  const [threads, setThreads] = useState<ResearchSession[]>([]);
  const [loading, setLoading] = useState(true);
  const router = useRouter();
  const params = useParams();
  const activeId = params?.sessionId as string | undefined;

  useEffect(() => {
    let cancelled = false;
    Promise.all([projectsApi.get(projectId), researchApi.listSessions(projectId)])
      .then(([p, t]) => { if (!cancelled) { setProject(p); setThreads(t); } })
      .catch(() => { if (!cancelled) router.replace("/projects"); })
      .finally(() => { if (!cancelled) setLoading(false); });
    return () => { cancelled = true; };
  }, [projectId, router]);

  async function handleNewThread() {
    const thread = await researchApi.createSession("New thread", projectId);
    setThreads((prev) => [thread, ...prev]);
    onNavigate?.();
    router.push(`/projects/${projectId}/sessions/${thread.id}`);
  }

  async function handleDelete(threadId: string) {
    if (!confirm("Delete this thread and its messages? This cannot be undone.")) return;
    await researchApi.deleteSession(threadId);
    setThreads((prev) => prev.filter((t) => t.id !== threadId));
    if (activeId === threadId) router.push(`/projects/${projectId}`); // lands on another thread or starts a new one
  }

  return (
    <aside className="clay flex h-full w-full flex-col rounded-panel p-4">
      <Link href="/projects" onClick={onNavigate} className="inline-flex min-h-[44px] items-center gap-1 self-start rounded-full pr-4 text-sm font-semibold hover:bg-white/70">
        <ChevronLeft className="h-5 w-5" strokeWidth={2.5} /> All projects
      </Link>

      <div className="clay clay-lilac mt-2 rounded-3xl p-4">
        {project ? (
          <>
            <h2 className="text-xl font-extrabold leading-tight">{project.title}</h2>
            <DeadlineBadge deadline={project.deadline} status={project.status} className="mt-3" />
            {project.research_question && <p className="mt-3 line-clamp-4 text-sm font-medium">{project.research_question}</p>}
          </>
        ) : (
          <p className="text-sm font-medium">Loading project&hellip;</p>
        )}
      </div>

      <Button onClick={handleNewThread} className="mt-4 w-full">
        <Plus className="h-4 w-4" strokeWidth={2.5} /> New thread
      </Button>

      <p className="px-2 pb-2 pt-5 text-xs font-bold uppercase tracking-[0.16em] text-ink-soft">Threads</p>

      <nav className="-mx-1 min-h-0 flex-1 overflow-y-auto px-1 pb-1" aria-label="Project threads">
        {loading && <p className="px-2 text-sm text-ink-soft">Loading&hellip;</p>}
        {!loading && threads.length === 0 && <p className="px-2 text-sm text-ink-soft">No threads yet.</p>}
        <ul className="flex flex-col gap-2">
          {threads.map((t) => {
            const active = activeId === t.id;
            return (
              <li key={t.id} className="group relative">
                <Link href={`/projects/${projectId}/sessions/${t.id}`} onClick={onNavigate} aria-current={active ? "page" : undefined}
                  className={cn("block rounded-2xl px-4 py-3 pr-12 transition-colors", active ? "clay clay-pink" : "hover:bg-white/70")}>
                  <span className="block truncate text-sm font-semibold">{t.title}</span>
                  <span className={cn("block text-xs", active ? "text-ink" : "text-ink-soft")}>{relativeDay(t.updated_at)}</span>
                </Link>
                <button onClick={() => handleDelete(t.id)} aria-label={`Delete thread ${t.title}`}
                  className="absolute right-2 top-1/2 grid h-9 w-9 -translate-y-1/2 place-items-center rounded-full opacity-100 transition hover:bg-white/80 focus-visible:opacity-100 md:opacity-0 md:group-hover:opacity-100">
                  <Trash2 className="h-4 w-4" strokeWidth={2} />
                </button>
              </li>
            );
          })}
        </ul>
      </nav>
    </aside>
  );
}
