"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { LogOut, Plus } from "lucide-react";
import { AuthGuard } from "@/components/common/AuthGuard";
import { Button } from "@/components/common/Button";
import { LoadingState } from "@/components/common/LoadingState";
import { HeroCluster, LogoMark } from "@/components/common/Decor";
import { ProjectCard } from "@/components/projects/ProjectCard";
import { ProjectFormModal } from "@/components/projects/ProjectFormModal";
import { projectsApi } from "@/lib/api-client";
import { useAuth } from "@/lib/auth-context";
import { BRAND } from "@/lib/brand";
import { daysUntil } from "@/lib/deadline";
import type { Project, ProjectInput, ProjectStatus } from "@/lib/types";
import { cn } from "@/lib/utils";

type Tab = ProjectStatus;
type ModalState = { mode: "create" } | { mode: "edit"; project: Project } | null;

/** Soonest deadline first, undated last, then most recently touched. */
function byUrgency(a: Project, b: Project) {
  if (a.deadline && b.deadline && a.deadline !== b.deadline) return a.deadline < b.deadline ? -1 : 1;
  if (a.deadline && !b.deadline) return -1;
  if (!a.deadline && b.deadline) return 1;
  return (b.last_activity ?? "").localeCompare(a.last_activity ?? "");
}

function ProjectsView() {
  const router = useRouter();
  const { user, logout } = useAuth();
  const [projects, setProjects] = useState<Project[] | null>(null);
  const [tab, setTab] = useState<Tab>("active");
  const [modal, setModal] = useState<ModalState>(null);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    try { setProjects(await projectsApi.list()); }
    catch (err) { setError(err instanceof Error ? err.message : "Could not load projects."); }
  }, []);
  useEffect(() => { load(); }, [load]);

  const visible = useMemo(() => (projects ?? []).filter((p) => p.status === tab).sort(byUrgency), [projects, tab]);

  const stats = useMemo(() => {
    const active = (projects ?? []).filter((p) => p.status === "active");
    const dated = active.filter((p) => p.deadline);
    return {
      active: active.length,
      dueThisWeek: dated.filter((p) => { const n = daysUntil(p.deadline!); return n >= 0 && n <= 7; }).length,
      overdue: dated.filter((p) => daysUntil(p.deadline!) < 0).length,
    };
  }, [projects]);

  async function handleCreate(input: ProjectInput) {
    const created = await projectsApi.create(input);
    router.push(`/projects/${created.id}`); // straight into the workspace
  }

  async function handleEdit(id: string, input: ProjectInput) {
    const updated = await projectsApi.update(id, input);
    setProjects((prev) => (prev ?? []).map((p) => (p.id === id ? updated : p)));
    setModal(null);
  }

  async function handleToggleComplete(p: Project) {
    const updated = await projectsApi.update(p.id, { status: p.status === "completed" ? "active" : "completed" });
    setProjects((prev) => (prev ?? []).map((x) => (x.id === p.id ? updated : x)));
  }

  async function handleDelete(p: Project) {
    const n = p.session_count;
    if (!confirm(`Delete "${p.title}"${n ? ` and its ${n} thread${n === 1 ? "" : "s"}` : ""}? This cannot be undone.`)) return;
    await projectsApi.remove(p.id);
    setProjects((prev) => (prev ?? []).filter((x) => x.id !== p.id));
  }

  const tabs: { id: Tab; label: string }[] = [
    { id: "active", label: "Active" }, { id: "completed", label: "Completed" }, { id: "archived", label: "Archived" },
  ];
  const everything = projects ?? [];
  const noProjectsAtAll = projects !== null && everything.length === 0;

  return (
    <div className="mx-auto flex min-h-dvh max-w-6xl flex-col gap-4 p-3 sm:p-5">
      <header className="flex items-center justify-between gap-3 px-2 py-1">
        <div className="flex items-center gap-3">
          <LogoMark size={40} />
          <span className="text-2xl font-extrabold tracking-tight">{BRAND}</span>
        </div>
        {user && (
          <div className="flex items-center gap-2">
            <span className="clay hidden items-center gap-2 rounded-full py-1.5 pl-1.5 pr-4 text-sm font-medium sm:flex">
              <span className="grid h-8 w-8 place-items-center rounded-full bg-blush font-bold">{(user.name || user.email).charAt(0).toUpperCase()}</span>
              <span className="max-w-[14rem] truncate">{user.email}</span>
            </span>
            <button onClick={logout} aria-label="Log out" className="clay clay-lift grid h-11 w-11 place-items-center rounded-full">
              <LogOut className="h-5 w-5" strokeWidth={2} />
            </button>
          </div>
        )}
      </header>

      <main className="clay clay-canvas flex-1 rounded-panel p-5 sm:p-8">
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div>
            <h1 className="text-4xl font-extrabold sm:text-5xl">Your projects</h1>
            <p className="mt-2 text-base text-ink-soft">Each project keeps its research question, deadline and conversations together.</p>
          </div>
          <Button onClick={() => setModal({ mode: "create" })}>
            <Plus className="h-4 w-4" strokeWidth={2.5} /> New project
          </Button>
        </div>

        {projects && !noProjectsAtAll && (
          <dl className="mt-8 grid grid-cols-3 gap-3 sm:gap-4">
            {[
              { label: "Active", value: stats.active, tone: "clay-powder" },
              { label: "Due this week", value: stats.dueThisWeek, tone: "clay-butter" },
              { label: "Overdue", value: stats.overdue, tone: "clay-pink" },
            ].map((s) => (
              <div key={s.label} className={cn("clay rounded-card p-4 sm:p-5", s.tone)}>
                <dd className="text-3xl font-extrabold sm:text-4xl">{s.value}</dd>
                <dt className="mt-1 text-xs font-semibold sm:text-sm">{s.label}</dt>
              </div>
            ))}
          </dl>
        )}

        {projects && !noProjectsAtAll && (
          <div role="tablist" aria-label="Project status" className="mt-8 flex gap-2">
            {tabs.map((t) => {
              const count = everything.filter((p) => p.status === t.id).length;
              return (
                <button key={t.id} role="tab" aria-selected={tab === t.id} onClick={() => setTab(t.id)}
                  className={cn("min-h-[40px] rounded-full px-4 text-sm font-semibold transition-all", tab === t.id ? "clay clay-pink" : "hover:bg-white/70")}>
                  {t.label} <span className="ml-1 opacity-70">{count}</span>
                </button>
              );
            })}
          </div>
        )}

        {error && <p role="alert" className="mt-6 rounded-2xl bg-blush/30 px-4 py-3 text-sm font-medium">{error}</p>}
        {projects === null && !error && <div className="mt-10"><LoadingState label="Loading your projects" /></div>}

        {noProjectsAtAll && (
          <div className="mx-auto flex max-w-md flex-col items-center py-12 text-center">
            <HeroCluster scale={0.6} />
            <h2 className="mt-8 text-3xl font-extrabold">Start your first project</h2>
            <p className="mt-3 text-base text-ink-soft">Give it a research question and a deadline. Then ask the agent to search, compare and map the literature.</p>
            <Button className="mt-6" onClick={() => setModal({ mode: "create" })}><Plus className="h-4 w-4" strokeWidth={2.5} /> New project</Button>
          </div>
        )}

        {projects && !noProjectsAtAll && visible.length === 0 && (
          <p className="mt-10 text-center text-base text-ink-soft">No {tab} projects.</p>
        )}

        {visible.length > 0 && (
          <div className="mt-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {visible.map((p) => (
              <ProjectCard key={p.id} project={p} onEdit={(x) => setModal({ mode: "edit", project: x })}
                onToggleComplete={handleToggleComplete} onDelete={handleDelete} />
            ))}
          </div>
        )}
      </main>

      <ProjectFormModal
        open={modal !== null}
        project={modal?.mode === "edit" ? modal.project : null}
        onClose={() => setModal(null)}
        onSubmit={(input) => (modal?.mode === "edit" ? handleEdit(modal.project.id, input) : handleCreate(input))}
      />
    </div>
  );
}

export default function ProjectsPage() {
  return (
    <AuthGuard>
      <ProjectsView />
    </AuthGuard>
  );
}
