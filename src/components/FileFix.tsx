import { useState, useRef } from 'react';
import Markdown from './Markdown';

export default function FileFix({ token }: { token: string }) {
  const [fileName, setFileName] = useState('');
  const [fileContent, setFileContent] = useState('');
  const [question, setQuestion] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [reply, setReply] = useState<string | null>(null);
  const fileRef = useRef<HTMLInputElement>(null);

  const onFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const f = e.target.files?.[0];
    if (!f) return;
    if (f.size > 100_000) { setError('الملف كبير جداً (الحد 100KB)'); return; }
    setFileName(f.name);
    const reader = new FileReader();
    reader.onload = () => setFileContent(String(reader.result || ''));
    reader.readAsText(f);
  };

  const analyze = async () => {
    if (!fileContent) return setError('ارفع ملفاً أولاً');
    setIsLoading(true); setError(null); setReply(null);
    try {
      const res = await fetch('/api/analyze-file', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'x-wqr-token': token },
        body: JSON.stringify({ fileName, fileContent, question }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'فشل التحليل');
      setReply(data.reply);
    } catch (err: any) { setError(err.message); } finally { setIsLoading(false); }
  };

  return (
    <div className="w-full max-w-2xl px-5 py-10 anim-fade-up">
      <h1 className="text-4xl sm:text-5xl font-black tracking-tighter leading-tight mb-1 text-center text-white">
        Fix your <span className="title-gradient">Minecraft</span> files.
      </h1>
      <div className="title-underline" aria-hidden="true" />
      <p className="text-wqr-muted text-sm mb-8 text-center">ارفع ملفاً (Java, build.gradle, log, yml...)، الذكاء الاصطناعي يحلله ويقترح الحل.</p>

      <div className="card-glow bg-wqr-surface/80 backdrop-blur rounded-2xl p-4">
        <input ref={fileRef} type="file" onChange={onFileChange}
          accept=".java,.txt,.log,.yml,.yaml,.json,.gradle,.kts,.xml,.md,.properties"
          className="block w-full text-sm text-wqr-muted file:mr-3 file:py-2 file:px-4 file:rounded-lg file:border-0 file:bg-wqr-orange file:text-black file:font-bold file:cursor-pointer hover:file:opacity-90" />
        {fileName && <p className="text-wqr-blue text-xs mt-2">📎 {fileName} ({Math.round(fileContent.length / 1024)} KB)</p>}
      </div>

      <div className="mt-4 bg-wqr-surface/80 backdrop-blur rounded-2xl p-2 border border-white/10">
        <label htmlFor="q" className="sr-only">سؤالك</label>
        <input id="q" value={question} onChange={e => setQuestion(e.target.value)}
          className="w-full bg-transparent p-3 text-white focus:outline-none placeholder:text-wqr-muted/70"
          placeholder="سؤال اختياري: مثلاً 'ليش هذا الكود يعطي خطأ؟'" />
      </div>

      <button onClick={analyze} disabled={isLoading || !fileContent}
        className={`btn-shine mt-4 w-full py-4 rounded-xl bg-wqr-blue text-black font-bold text-lg hover:opacity-90 transition-all duration-200 active:scale-[.98] disabled:opacity-50 ${isLoading ? 'anim-pulse' : ''}`}>
        {isLoading ? 'جاري التحليل...' : 'Analyze File'}
      </button>

      {error && <div role="alert" className="mt-4 p-4 rounded-xl bg-red-500/10 border border-red-500/30 text-red-400 text-sm">{error}</div>}

      {reply && (
        <div className="mt-6 p-6 rounded-2xl bg-wqr-surface/80 backdrop-blur border border-green-500/30 text-right anim-pop card-glow">
          <h3 className="text-green-400 font-bold text-lg mb-3">🔍 نتيجة التحليل</h3>
          <Markdown text={reply} />
        </div>
      )}
    </div>
  );
}
