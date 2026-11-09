import { AlertTriangle } from "lucide-react";
import type { PaperPreview } from "@/lib/types";

export function ResearchGapCard({ previews }: { previews: PaperPreview[] }) {
  return (
    <div className="clay clay-butter mt-4 rounded-3xl p-4">
      <div className="mb-2 flex items-center gap-2 text-xs font-bold uppercase tracking-[0.14em]">
        <AlertTriangle className="h-4 w-4" strokeWidth={2.5} aria-hidden="true" />
        Potentially underexplored &mdash; not a definitive claim
      </div>
      {previews.length > 0 && (
        <ul className="mt-2 flex flex-col gap-1 text-sm">
          {previews.map((p) => <li key={p.openalex_id}>&middot; {p.title}</li>)}
        </ul>
      )}
    </div>
  );
}
