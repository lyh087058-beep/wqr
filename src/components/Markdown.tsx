import ReactMarkdown from 'react-markdown';

export default function Markdown({ text }: { text: string }) {
  return (
    <div className="markdown-body text-sm leading-7">
      <ReactMarkdown
        components={{
          p: ({ children }) => <p className="mb-3 last:mb-0">{children}</p>,
          strong: ({ children }) => <strong className="font-bold text-[#FFB066]">{children}</strong>,
          em: ({ children }) => <em className="italic text-[#4FC3F7]">{children}</em>,
          ul: ({ children }) => <ul className="list-disc pr-5 space-y-1 mb-3">{children}</ul>,
          ol: ({ children }) => <ol className="list-decimal pr-5 space-y-1 mb-3">{children}</ol>,
          li: ({ children }) => <li className="leading-7">{children}</li>,
          code: ({ children }) => (
            <code className="bg-black/50 text-[#4FC3F7] px-1.5 py-0.5 rounded text-[13px] font-mono">
              {children}
            </code>
          ),
          pre: ({ children }) => (
            <pre className="bg-black/60 border border-white/10 rounded-xl p-3 overflow-x-auto mb-3 text-[13px] text-[#4FC3F7] font-mono leading-6">
              {children}
            </pre>
          ),
          h1: ({ children }) => <h1 className="text-lg font-bold mb-2">{children}</h1>,
          h2: ({ children }) => <h2 className="text-base font-bold mb-2">{children}</h2>,
          h3: ({ children }) => <h3 className="text-sm font-bold mb-1">{children}</h3>,
        }}
      >
        {text}
      </ReactMarkdown>
    </div>
  );
}
