"use client";

import { useCollectionPapers } from "@/lib/hooks";
import type { PaperPreview } from "@/lib/types";

interface AnalysisCardProps {
  sessionId: string;
  collectionId?: string | null;
  previews: PaperPreview[];
}

export function AnalysisCard({ sessionId, collectionId, previews }: AnalysisCardProps) {
  const collectionPapers = useCollectionPapers(sessionId, collectionId);
  if (previews.length === 0) return null;

  const wantedIds = new Set(previews.map((p) => p.openalex_id));
  const papers = collectionPapers?.filter((p) => wantedIds.has(p.openalex_id));

  return (
    <div className="clay clay-mint mt-4 rounded-3xl p-4">
      <p className="mb-2 text-xs font-bold uppercase tracking-[0.14em]">
        Source{previews.length > 1 ? "s" : ""} analysed &middot; abstract-level
      </p>
      <ul className="flex flex-col gap-1.5">
        {previews.map((preview) => {
          const full = papers?.find((p) => p.openalex_id === preview.openalex_id);
          return (
            <li key={preview.openalex_id} className="text-sm">
              <span className="font-semibold">{preview.title}</span>
              {full?.publication_year && <span className="ml-2 font-medium">({full.publication_year})</span>}
            </li>
          );
        })}
      </ul>
    </div>
  );
}
