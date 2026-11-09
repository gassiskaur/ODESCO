import ReactMarkdown from "react-markdown";
import remarkGfm from "remark-gfm";

export function Markdown({ children }: { children: string }) {
  return (
    <div className="text-[15px] leading-relaxed">
      <ReactMarkdown
        remarkPlugins={[remarkGfm]}
        components={{
          h1: ({ children }) => <h1 className="mb-2 mt-5 text-2xl font-extrabold first:mt-0">{children}</h1>,
          h2: ({ children }) => <h2 className="mb-2 mt-5 text-xl font-extrabold first:mt-0">{children}</h2>,
          h3: ({ children }) => <h3 className="mb-2 mt-4 text-lg font-bold first:mt-0">{children}</h3>,
          p: ({ children }) => <p className="mb-3 last:mb-0">{children}</p>,
          strong: ({ children }) => <strong className="font-bold">{children}</strong>,
          em: ({ children }) => <em className="italic">{children}</em>,
          ul: ({ children }) => <ul className="mb-3 ml-5 list-disc space-y-1.5 marker:text-blush-deep">{children}</ul>,
          ol: ({ children }) => <ol className="mb-3 ml-5 list-decimal space-y-1.5 marker:font-bold marker:text-blush-deep">{children}</ol>,
          li: ({ children }) => <li className="pl-1">{children}</li>,
          a: ({ href, children }) => (
            <a href={href} target="_blank" rel="noopener noreferrer"
              className="font-semibold underline decoration-blush-deep decoration-2 underline-offset-4 hover:decoration-ink">
              {children}
            </a>
          ),
          hr: () => <hr className="my-5 border-0 border-t-2 border-lilac/60" />,
          code: ({ children }) => <code className="rounded-md bg-lilac/50 px-1.5 py-0.5 text-[13px] font-medium">{children}</code>,
          table: ({ children }) => (
            <div className="clay-inset mb-4 overflow-x-auto rounded-2xl">
              <table className="w-full min-w-[520px] border-collapse text-sm">{children}</table>
            </div>
          ),
          th: ({ children }) => <th className="bg-lilac/60 px-3 py-2.5 text-left text-xs font-bold uppercase tracking-wider">{children}</th>,
          td: ({ children }) => <td className="border-t border-lilac/50 px-3 py-2.5 align-top">{children}</td>,
        }}
      >
        {children}
      </ReactMarkdown>
    </div>
  );
}
