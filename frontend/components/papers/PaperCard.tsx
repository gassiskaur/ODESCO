import { ExternalLink, Quote } from "lucide-react";
import type { Paper } from "@/lib/types";

function truncate(text: string | null | undefined, max: number): string {
  if (!text) return "";
  return text.length > max ? `${text.slice(0, max).trim()}…` : text;
}

export function PaperCard({ paper }: { paper: Paper }) {
  const authorNames = paper.authors.slice(0, 3).map((a) => a.name).join(", ");
  const extraAuthors = paper.authors.length > 3 ? " et al." : "";

  return (
    <article className="clay clay-lift rounded-3xl p-4 pt-14 sm:p-5">
      <div className="mb-3 flex flex-wrap items-center gap-2 text-xs font-semibold">
        {paper.publication_year && <span className="rounded-full bg-lilac/60 px-2.5 py-1">{paper.publication_year}</span>}
        {paper.source?.display_name && <span className="max-w-[14rem] truncate rounded-full bg-powder/60 px-2.5 py-1">{paper.source.display_name}</span>}
        {paper.open_access && <span className="rounded-full bg-mint px-2.5 py-1">Open access</span>}
      </div>

      <h3 className="text-base font-bold sm:text-lg leading-snug tracking-tight">{paper.title}</h3>

      {authorNames && (
        <p className="mt-1 text-sm text-ink-soft">{authorNames}{extraAuthors}</p>
      )}

      {paper.abstract && (
        <p className="mt-3 text-sm leading-relaxed">{truncate(paper.abstract, 260)}</p>
      )}

      <div className="mt-4 flex flex-wrap items-center justify-between gap-3">
        <span className="inline-flex items-center gap-1.5 rounded-full bg-butter/70 px-3 py-1 text-xs font-semibold">
          <Quote className="h-3.5 w-3.5" strokeWidth={2.5} aria-hidden="true" />
          {paper.citation_count} citations
        </span>
        {(paper.oa_url || paper.doi) && (
          <a
            href={paper.oa_url || `https://doi.org/${paper.doi}`}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-1.5 text-sm font-semibold underline decoration-blush-deep decoration-2 underline-offset-4 hover:decoration-ink"
          >
            View paper
            <ExternalLink className="h-3.5 w-3.5" strokeWidth={2.5} aria-hidden="true" />
          </a>
        )}
      </div>
    </article>
  );
}
