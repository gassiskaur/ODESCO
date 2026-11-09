"use client";

import { X, GitCompare } from "lucide-react";
import { useSelection } from "@/lib/selection-context";
import { Button } from "@/components/common/Button";

interface SelectionTrayProps {
  onCompare: (paperIds: string[], paperTitles: string[]) => void;
}

export function SelectionTray({ onCompare }: SelectionTrayProps) {
  const { selected, remove, clear } = useSelection();
  if (selected.length === 0) return null;

  const canCompare = selected.length >= 2;

  function handleCompare() {
    onCompare(selected.map((p) => p.openalex_id), selected.map((p) => p.title));
    clear();
  }

  return (
    <div className="clay clay-lilac flex flex-col gap-3 rounded-[28px] p-4">
      <div className="flex items-center justify-between gap-3">
        <span className="flex items-center gap-2 text-sm font-bold">
          <GitCompare className="h-4 w-4" strokeWidth={2.5} aria-hidden="true" />
          {selected.length} paper{selected.length !== 1 ? "s" : ""} selected
        </span>
        <button onClick={clear} className="text-sm font-semibold underline decoration-2 underline-offset-4">Clear all</button>
      </div>

      <div className="flex flex-wrap gap-2">
        {selected.map((paper) => (
          <span key={paper.openalex_id} className="inline-flex max-w-xs items-center gap-1 rounded-full bg-white/85 py-1 pl-3 pr-1 text-xs font-medium shadow-clay-sm">
            <span className="truncate">{paper.title}</span>
            <button
              onClick={() => remove(paper.openalex_id)}
              aria-label={`Remove "${paper.title}" from selection`}
              className="grid h-6 w-6 shrink-0 place-items-center rounded-full hover:bg-lilac/60"
            >
              <X className="h-3.5 w-3.5" strokeWidth={2.5} />
            </button>
          </span>
        ))}
      </div>

      <div className="flex items-center justify-between gap-3">
        <p className="text-xs font-medium">{canCompare ? "Ready to compare." : "Select at least one more paper to compare."}</p>
        <Button disabled={!canCompare} onClick={handleCompare}>Compare {selected.length} papers</Button>
      </div>
    </div>
  );
}
