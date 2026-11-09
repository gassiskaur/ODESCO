import type { ResearchMessage } from "@/lib/types";

export function UserMessage({ message }: { message: ResearchMessage }) {
  return (
    <div className="flex justify-end">
      <div className="clay clay-pink max-w-[90%] rounded-[28px] rounded-br-lg px-5 py-3 sm:max-w-[70%]">
        <p className="mb-0.5 text-[11px] font-bold uppercase tracking-[0.16em]">You</p>
        <p className="whitespace-pre-wrap text-[15px] leading-relaxed">{message.content}</p>
      </div>
    </div>
  );
}
