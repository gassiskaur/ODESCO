"use client";

import { useCollectionPapers } from "@/lib/hooks";
import type { PaperPreview } from "@/lib/types";
import { LoadingState } from "@/components/common/LoadingState";

interface ComparisonTableProps {
  sessionId: string;
  collectionId?: string | null;
  previews: PaperPreview[];
}

export function ComparisonTable({ sessionId, collectionId, previews }: ComparisonTableProps) {
  const collectionPapers = useCollectionPapers(sessionId, collectionId);

  if (!collectionId) return null;
  if (!collectionPapers) return <LoadingState label="Laying out the comparison" />;

  const wantedIds = new Set(previews.map((p) => p.openalex_id));
  const papers = collectionPapers.filter((p) => wantedIds.has(p.openalex_id));
  if (papers.length === 0) return null;

  const rows: { label: string; values: string[] }[] = [
    { label: "Year", values: papers.map((p) => String(p.publication_year ?? "—")) },
    { label: "Journal", values: papers.map((p) => p.source?.display_name ?? "—") },
    { label: "Citations", values: papers.map((p) => String(p.citation_count)) },
    { label: "Open access", values: papers.map((p) => (p.open_access ? "Yes" : "No")) },
    { label: "Primary topic", values: papers.map((p) => p.primary_topic?.topic ?? p.topics[0]?.display_name ?? "—") },
  ];

  return (
    <div className="clay-inset mt-4 overflow-x-auto rounded-2xl">
      <table className="w-full min-w-[600px] border-collapse text-sm">
        <thead>
          <tr>
            <th className="bg-lilac/60 p-3 text-left text-xs font-bold uppercase tracking-wider">Paper</th>
            {papers.map((p) => (
              <th key={p.openalex_id} className="bg-lilac/60 p-3 text-left text-sm font-bold leading-snug">{p.title}</th>
            ))}
          </tr>
        </thead>
        <tbody>
          {rows.map((row) => (
            <tr key={row.label}>
              <th className="border-t border-lilac/50 p-3 text-left text-xs font-bold uppercase tracking-wider">{row.label}</th>
              {row.values.map((value, i) => (
                <td key={i} className="border-t border-lilac/50 p-3">{value}</td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
