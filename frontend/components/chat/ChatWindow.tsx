"use client";

import { useEffect, useRef, useState } from "react";
import { researchApi } from "@/lib/api-client";
import { SelectionProvider } from "@/lib/selection-context";
import type { OperationType, ResearchMessage } from "@/lib/types";
import { Message } from "./Message";
import { MessageInput } from "./MessageInput";
import { SelectionTray } from "./SelectionTray";
import { LoadingState } from "@/components/common/LoadingState";
import { HeroCluster } from "@/components/common/Decor";

function tempId() {
  return `temp_${Math.random().toString(36).slice(2)}`;
}

export function ChatWindow({ sessionId }: { sessionId: string }) {
  const [messages, setMessages] = useState<ResearchMessage[]>([]);
  const [loadingHistory, setLoadingHistory] = useState(true);
  const [sending, setSending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const bottomRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    let cancelled = false;
    setLoadingHistory(true);
    researchApi
      .getMessages(sessionId)
      .then((data) => { if (!cancelled) setMessages(data); })
      .finally(() => { if (!cancelled) setLoadingHistory(false); });
    return () => { cancelled = true; };
  }, [sessionId]);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages, sending]);

  async function handleSend(text: string, operation: OperationType, selectedPapers?: string[]) {
    setError(null);
    const optimisticUser: ResearchMessage = {
      id: tempId(), session_id: sessionId, role: "user", message_type: "text",
      content: text, operation, data: null, created_at: new Date().toISOString(),
    };
    setMessages((prev) => [...prev, optimisticUser]);
    setSending(true);
    try {
      const agentMessage = await researchApi.postMessage(sessionId, text, operation, selectedPapers);
      setMessages((prev) => [...prev, agentMessage]);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Something went wrong sending that.");
    } finally {
      setSending(false);
    }
  }

  function handleCompare(paperIds: string[], paperTitles: string[]) {
    handleSend(`Compare the following papers based on their findings: ${paperTitles.join("; ")}`, "compare", paperIds);
  }

  return (
    <SelectionProvider>
      <div className="flex h-full flex-col">
        <div className="flex-1 overflow-y-auto px-3 pb-4 pt-2 [mask-image:linear-gradient(to_bottom,transparent,black_20px)] sm:px-8">
          {loadingHistory && <LoadingState label="Opening the archive" />}

          {!loadingHistory && messages.length === 0 && (
            <div className="mx-auto flex max-w-xl flex-col items-center py-8 text-center sm:py-14">
              <HeroCluster scale={0.55} />
              <h2 className="mt-6 text-3xl font-extrabold sm:text-4xl">What are you researching today?</h2>
              <p className="mt-3 text-base text-ink-soft">
                Ask about a topic, an author, an institution or a journal. The agent searches OpenAlex
                and keeps the whole conversation in context.
              </p>
            </div>
          )}

          <div className="mx-auto flex max-w-3xl flex-col gap-5">
            {messages.map((message) => (
              <Message key={message.id} message={message} sessionId={sessionId} />
            ))}
            {sending && <LoadingState label="Consulting OpenAlex" />}
            {error && (
              <p role="alert" className="rounded-2xl bg-blush/30 px-4 py-3 text-sm font-medium">{error}</p>
            )}
          </div>
          <div ref={bottomRef} />
        </div>

        <div className="px-3 pb-3 sm:px-6 sm:pb-5">
          <div className="mx-auto flex w-full max-w-3xl flex-col gap-3">
            <SelectionTray onCompare={handleCompare} />
            <MessageInput onSend={handleSend} disabled={sending} />
          </div>
        </div>
      </div>
    </SelectionProvider>
  );
}
