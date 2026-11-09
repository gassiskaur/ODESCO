"use client";

import { useState, type KeyboardEvent } from "react";
import { ArrowUp, Mic, Square, Loader2 } from "lucide-react";
import type { OperationType } from "@/lib/types";
import { useVoiceRecorder } from "@/lib/use-voice-recorder";
import { OperationSelector } from "./OperationSelector";
import { cn } from "@/lib/utils";

interface MessageInputProps {
  onSend: (message: string, operation: OperationType) => void;
  disabled?: boolean;
}

export function MessageInput({ onSend, disabled }: MessageInputProps) {
  const [text, setText] = useState("");
  const [operation, setOperation] = useState<OperationType>("auto");

  const { state: voiceState, error: voiceError, toggle: toggleVoice } = useVoiceRecorder((transcribed) => {
    setText((prev) => (prev.trim() ? `${prev.trim()} ${transcribed}` : transcribed));
  });

  function submit() {
    const trimmed = text.trim();
    if (!trimmed || disabled) return;
    onSend(trimmed, operation);
    setText("");
  }

  function handleKeyDown(e: KeyboardEvent<HTMLTextAreaElement>) {
    if (e.key === "Enter" && !e.shiftKey) {
      e.preventDefault();
      submit();
    }
  }

  const isRecording = voiceState === "recording";
  const isTranscribing = voiceState === "transcribing";

  return (
    <div className="clay rounded-[32px] p-3 sm:p-4">
      <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
        <OperationSelector value={operation} onChange={setOperation} />
        {voiceError && <span role="alert" className="rounded-full bg-blush/30 px-3 py-1 text-xs font-semibold">{voiceError}</span>}
      </div>

      <div className="field flex items-end gap-2 rounded-[28px] p-2">
        <button
          type="button"
          onClick={toggleVoice}
          disabled={disabled || isTranscribing}
          aria-label={isRecording ? "Stop recording" : "Start voice input"}
          className={cn(
            "clay clay-lift grid h-11 w-11 shrink-0 place-items-center rounded-full disabled:opacity-45",
            isRecording && "clay-pink animate-pulse"
          )}
        >
          {isTranscribing ? <Loader2 className="h-5 w-5 animate-spin" strokeWidth={2} />
            : isRecording ? <Square className="h-4 w-4" strokeWidth={2} fill="currentColor" />
            : <Mic className="h-5 w-5" strokeWidth={2} />}
        </button>

        <textarea
          value={text}
          onChange={(e) => setText(e.target.value)}
          onKeyDown={handleKeyDown}
          rows={1}
          placeholder={isRecording ? "Listening…" : "Ask your agent…"}
          aria-label="Message"
          disabled={disabled}
          className="max-h-40 min-h-[44px] flex-1 resize-none bg-transparent px-2 py-3 text-[15px] outline-none placeholder:text-ink-soft"
        />

        <button
          onClick={submit}
          disabled={disabled || !text.trim()}
          aria-label="Send message"
          className="clay clay-pink clay-lift grid h-11 w-11 shrink-0 place-items-center rounded-full disabled:opacity-45"
        >
          <ArrowUp className="h-5 w-5" strokeWidth={2.5} />
        </button>
      </div>
    </div>
  );
}
