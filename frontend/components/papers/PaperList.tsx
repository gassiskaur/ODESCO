"use client";

import { useEffect, useState } from "react";
import { researchApi } from "@/lib/api-client";
import { useSelection } from "@/lib/selection-context";
import type { Paper, PaperPreview } from "@/lib/types";
import { PaperCard } from "./PaperCard";
import { PaperSelection } from "./PaperSelection";
import { LoadingState } from "@/components/common/LoadingState";
import { cn } from "@/lib/utils";

interface PaperListProps {
  sessionId: string;
  collectionId?: string | null;
}

export function PaperList({ sessionId, collectionId }: PaperListProps) {
  const [papers, setPapers] = useState<Paper[] | null>(null);
  const [expanded, setExpanded] = useState(false);
  const { isSelected, toggle } = useSelection();

  useEffect(() => {
    let cancelled = false;
    async function load() {
      if (!collectionId) return;
      const collection = await researchApi.getCollection(sessionId, collectionId);
      if (!cancelled) setPapers(collection.papers);
    }
    load();
    return () => { cancelled = true; };
  }, [sessionId, collectionId]);

  if (!collectionId) return null;
  if (!papers) return <div className="mt-3"><LoadingState label="Pulling the results" /></div>;

  const visible = expanded ? papers : papers.slice(0, 5);

  return (
    <div className="mt-4">
      <p className="mb-3 text-xs font-bold uppercase tracking-[0.14em] text-ink-soft">
        {papers.length} papers found &middot; tick any to add to the comparison tray
      </p>

      <div className="flex flex-col gap-4">
        {visible.map((paper) => {
          const preview: PaperPreview = { openalex_id: paper.openalex_id, title: paper.title };
          const checked = isSelected(paper.openalex_id);
          return (
            <div key={paper.openalex_id} className="relative flex items-start gap-3">
              <div className="absolute right-3 top-3 z-10 sm:static">
                <PaperSelection checked={checked} onToggle={() => toggle(preview)} label={paper.title} />
              </div>
              <div className={cn("min-w-0 flex-1 rounded-3xl transition-all", checked && "ring-[3px] ring-blush-deep ring-offset-4 ring-offset-surface")}>
                <PaperCard paper={paper} />
              </div>
            </div>
          );
        })}
      </div>

      {papers.length > 5 && (
        <button
          onClick={() => setExpanded((v) => !v)}
          className="mt-4 text-sm font-semibold underline decoration-blush-deep decoration-2 underline-offset-4 hover:decoration-ink"
        >
          {expanded ? "Show fewer" : `View all ${papers.length} papers`}
        </button>
      )}
    </div>
  );
}
