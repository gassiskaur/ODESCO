export function LoadingState({ label = "Consulting the archive" }: { label?: string }) {
  return (
    <div role="status" className="clay inline-flex items-center gap-3 rounded-full py-2.5 pl-4 pr-5 text-sm font-medium text-ink-soft">
      <span className="flex gap-1.5" aria-hidden="true">
        <span className="h-2.5 w-2.5 animate-bounce rounded-full bg-blush-deep [animation-delay:-0.3s]" />
        <span className="h-2.5 w-2.5 animate-bounce rounded-full bg-lilac [animation-delay:-0.15s]" />
        <span className="h-2.5 w-2.5 animate-bounce rounded-full bg-mint" />
      </span>
      {label}&hellip;
    </div>
  );
}
