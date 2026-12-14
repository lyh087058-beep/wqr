import ReactMarkdown from 'react-markdown';
import remarkGfm from 'remark-gfm';
import { useState } from 'react';

function CopyButton({ text }: { text: string }) {
  const [copied, setCopied] = useState(false);
  const onCopy = async () => {
    try {
      await navigator.clipboard.writeText(text);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      // fallback
      const ta = document.createElement('textarea');
      ta.value = text; document.body.appendChild(ta); ta.select();
      document.execCommand('copy'); document.body.removeChild(ta);
      setCopied(true); setTimeout(() => setCopied(false), 2000);
    }
  };
  return (
    <button onClick={onCopy} className={`copy-btn ${copied ? 'copied' : ''}`} aria-label="نسخ الكود">
      {copied ? '✅ تم النسخ' : '📋 نسخ'}
    </button>
  );
}

export default function Markdown({ text }: { text: string }) {
  return (
    <div className="markdown-body">
      <ReactMarkdown
        remarkPlugins={[remarkGfm]}
        components={{
          p: ({ children }) => <p>{children}</p>,
          strong: ({ children }) => <strong>{children}</strong>,
          em: ({ children }) => <em>{children}</em>,
          ul: ({ children }) => <ul>{children}</ul>,
          ol: ({ children }) => <ol>{children}</ol>,
          li: ({ children }) => <li>{children}</li>,
          code: ({ className, children }) => {
            const isBlock = /language-/.test(className || '');
            if (!isBlock) return <code>{children}</code>;
            const lang = (className || '').replace('language-', '').trim() || 'code';
            const codeText = String(children).replace(/\n$/, '');
            return (
              <div className="code-block">
                <div className="code-header">
                  <span>{lang}</span>
                  <CopyButton text={codeText} />
                </div>
                <pre>
                  <code className={className}>{children}</code>
                </pre>
              </div>
            );
          },
          pre: ({ children }) => <>{children}</>,
          h1: ({ children }) => <h1>{children}</h1>,
          h2: ({ children }) => <h2>{children}</h2>,
          h3: ({ children }) => <h3>{children}</h3>,
          blockquote: ({ children }) => (
            <div className="alert-card alert-info">
              <blockquote style={{ border: 'none', background: 'transparent', padding: 0, margin: 0 }}>
                {children}
              </blockquote>
            </div>
          ),
          hr: () => <hr />,
          table: ({ children }) => <table>{children}</table>,
          th: ({ children }) => <th>{children}</th>,
          td: ({ children }) => <td>{children}</td>,
        }}
      >
        {text}
      </ReactMarkdown>
    </div>
  );
}
