import type { ResearchMessage } from "@/lib/types";
import { PaperList } from "@/components/papers/PaperList";
import { ComparisonTable } from "@/components/analysis/ComparisonTable";
import { AnalysisCard } from "@/components/analysis/AnalysisCard";
import { ResearchGapCard } from "@/components/analysis/ResearchGapCard";
import { Orb } from "@/components/common/Decor";
import { BRAND } from "@/lib/brand";
import { Markdown } from "./Markdown";

interface AgentMessageProps {
  message: ResearchMessage;
  sessionId: string;
}

type Candidate = { id: string; display_name: string; works_count?: number };

export function AgentMessage({ message, sessionId }: AgentMessageProps) {
  const previews = message.data?.papers ?? [];
  const collectionId = message.data?.collection_id ?? null;
  const candidates = (Array.isArray(message.data?.extra?.candidates) ? message.data!.extra!.candidates : []) as Candidate[];

  return (
    <div className="flex items-start gap-3">
      <Orb tone="lilac" size={36} className="mt-1 hidden shrink-0 sm:block" />
      <div className="clay min-w-0 max-w-full rounded-[28px] rounded-tl-lg px-4 py-4 sm:max-w-[88%] sm:px-5">
        <p className="mb-1 text-[11px] font-bold uppercase tracking-[0.16em] text-ink-soft">{BRAND}</p>
        <Markdown>{message.content}</Markdown>

        {message.message_type === "search_results" && (
          <PaperList sessionId={sessionId} collectionId={collectionId} />
        )}

        {message.message_type === "comparison" && previews.length === 0 && (
          <ComparisonTable sessionId={sessionId} collectionId={collectionId} previews={previews} />
        )}

        {message.message_type === "analysis" && (
          <AnalysisCard sessionId={sessionId} collectionId={collectionId} previews={previews} />
        )}

        {message.message_type === "paper_details" && previews.length > 0 && (
          <AnalysisCard sessionId={sessionId} collectionId={collectionId} previews={previews} />
        )}

        {message.message_type === "research_gaps" && <ResearchGapCard previews={previews} />}

        {message.message_type === "clarification" && (
          <div className="mt-3 rounded-2xl bg-butter/60 px-4 py-3">
            {candidates.length > 0 ? (
              <ul className="flex flex-col gap-1 text-sm">
                {candidates.map((c) => (
                  <li key={c.id}>
                    <span className="font-semibold">{c.display_name}</span>
                    {typeof c.works_count === "number" && <span> ({c.works_count} works)</span>}
                  </li>
                ))}
              </ul>
            ) : (
              <p className="text-sm">
                Reply with the option you meant, or add more detail (e.g. institution or field), and I&apos;ll narrow it down.
              </p>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
