"use client";

import { useState, type FormEvent } from "react";
import type { Project, ProjectInput, ProjectStatus } from "@/lib/types";
import { Modal } from "@/components/common/Modal";
import { Button } from "@/components/common/Button";

interface ProjectFormModalProps {
  open: boolean;
  project?: Project | null; // present = edit mode
  onClose: () => void;
  onSubmit: (input: ProjectInput) => Promise<void>;
}

const labelCls = "mb-2 block text-sm font-semibold";
const fieldCls = "field w-full text-[15px] outline-none placeholder:text-ink-soft";

export function ProjectFormModal({ open, project, onClose, onSubmit }: ProjectFormModalProps) {
  // Re-mount the form body per open/target so its state resets without effects.
  return (
    <Modal open={open} onClose={onClose} title={project ? "Edit project" : "New project"}>
      <ProjectForm key={project?.id ?? "new"} project={project} onClose={onClose} onSubmit={onSubmit} />
    </Modal>
  );
}

function ProjectForm({ project, onClose, onSubmit }: Omit<ProjectFormModalProps, "open">) {
  const [title, setTitle] = useState(project?.title ?? "");
  const [question, setQuestion] = useState(project?.research_question ?? "");
  const [deadline, setDeadline] = useState(project?.deadline ?? "");
  const [status, setStatus] = useState<ProjectStatus>(project?.status ?? "active");
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    if (!title.trim()) { setError("Give your project a title."); return; }
    setSaving(true);
    setError(null);
    try {
      await onSubmit({
        title: title.trim(),
        research_question: question.trim(),
        deadline: deadline || null,
        ...(project ? { status } : {}),
      });
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not save the project.");
      setSaving(false);
    }
  }

  return (
    <form onSubmit={handleSubmit} className="flex flex-col gap-5">
      <label className="block">
        <span className={labelCls}>Title</span>
        <input value={title} onChange={(e) => setTitle(e.target.value)} maxLength={120} autoFocus placeholder="e.g. PFAS remediation methods"
          className={`${fieldCls} min-h-[52px] rounded-full px-5`} />
      </label>

      <label className="block">
        <span className={labelCls}>Research question <span className="font-medium text-ink-soft">(the agent uses this as context)</span></span>
        <textarea value={question} onChange={(e) => setQuestion(e.target.value)} maxLength={1000} rows={3}
          placeholder="What are you trying to find out?" className={`${fieldCls} resize-none rounded-3xl px-5 py-3`} />
      </label>

      <div className="grid gap-5 sm:grid-cols-2">
        <label className="block">
          <span className={labelCls}>Deadline</span>
          <input type="date" value={deadline} onChange={(e) => setDeadline(e.target.value)} className={`${fieldCls} min-h-[52px] rounded-full px-5`} />
        </label>
        {project && (
          <label className="block">
            <span className={labelCls}>Status</span>
            <select value={status} onChange={(e) => setStatus(e.target.value as ProjectStatus)} className={`${fieldCls} min-h-[52px] rounded-full px-5`}>
              <option value="active">Active</option>
              <option value="completed">Completed</option>
              <option value="archived">Archived</option>
            </select>
          </label>
        )}
      </div>

      {error && <p role="alert" className="rounded-2xl bg-blush/30 px-4 py-3 text-sm font-medium">{error}</p>}

      <div className="flex justify-end gap-3">
        <Button type="button" variant="ghost" onClick={onClose}>Cancel</Button>
        <Button type="submit" disabled={saving}>{saving ? "Saving…" : project ? "Save changes" : "Create project"}</Button>
      </div>
    </form>
  );
}
