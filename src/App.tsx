import { useState, useRef, useEffect } from 'react';

type HackType = 'Fabric Hack Client' | 'Spigot Plugin' | 'Fabric Mod';
type Page = 'builder' | 'chat';

export default function App() {
  const [page, setPage] = useState<Page>('builder');
  const [hasApiKey, setHasApiKey] = useState<boolean | null>(null);

  useEffect(() => {
    fetch('/api/health').then(r => r.json()).then(d => setHasApiKey(d.hasApiKey)).catch(() => setHasApiKey(false));
  }, []);

  return (
    <div className="min-h-screen flex flex-col">
      <header className="w-full px-6 py-5 flex items-center justify-between border-b border-white/5">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl bg-wqr-orange flex items-center justify-center font-black text-black text-xl shadow-[0_0_20px_rgba(255,122,0,0.5)]">W</div>
          <span className="font-bold text-lg tracking-tight text-white">WQR</span>
        </div>
        
        <div className="flex items-center gap-4">
          <div className="flex bg-wqr-surface rounded-xl p-1 border border-white/10">
            <button onClick={() => setPage('builder')} className={`px-4 py-2 rounded-lg text-sm font-bold transition-all ${page === 'builder' ? 'bg-wqr-orange text-black' : 'text-wqr-muted hover:text-white'}`}>Builder</button>
            <button onClick={() => setPage('chat')} className={`px-4 py-2 rounded-lg text-sm font-bold transition-all ${page === 'chat' ? 'bg-wqr-blue text-black' : 'text-wqr-muted hover:text-white'}`}>AI Chat</button>
          </div>
          <div className="flex items-center gap-2">
            <span className={`w-2 h-2 rounded-full ${hasApiKey ? 'bg-green-500' : 'bg-red-500'}`} />
            <span className="text-xs text-wqr-muted hidden sm:inline">{hasApiKey ? 'Ready' : 'No Key'}</span>
          </div>
        </div>
      </header>

      <main className="flex-1 flex flex-col items-center">
        {page === 'builder' ? <BuilderView hasApiKey={hasApiKey} /> : <ChatView />}
      </main>
    </div>
  );
}

// ================= مكون البناء (Builder) =================
function BuilderView({ hasApiKey }: { hasApiKey: boolean | null }) {
  const [prompt, setPrompt] = useState('');
  const [hackType, setHackType] = useState<HackType>('Fabric Hack Client');
  const [isListening, setIsListening] = useState(false);
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useState<any>(null);
  const recognitionRef = useRef<any>(null);

  useEffect(() => {
    const SpeechRecognition = (window as any).SpeechRecognition || (window as any).webkitSpeechRecognition;
    if (SpeechRecognition) {
      recognitionRef.current = new SpeechRecognition();
      recognitionRef.current.continuous = true;
      recognitionRef.current.interimResults = true;
      recognitionRef.current.lang = 'ar-IQ';
      recognitionRef.current.onresult = (event: any) => {
        let finalTranscript = '';
        for (let i = event.resultIndex; i < event.results.length; ++i) {
          if (event.results[i].isFinal) finalTranscript += event.results[i][0].transcript;
        }
        if (finalTranscript) setPrompt(prev => prev + ' ' + finalTranscript);
      };
      recognitionRef.current.onerror = () => setIsListening(false);
      recognitionRef.current.onend = () => setIsListening(false);
    }
  }, []);

  const toggleListening = () => {
    if (!recognitionRef.current) return alert("المتصفح لا يدعم الصوت. استخدم Chrome.");
    if (isListening) { recognitionRef.current.stop(); setIsListening(false); }
    else { recognitionRef.current.start(); setIsListening(true); }
  };

  const handleGenerate = async () => {
    if (!prompt.trim()) return setError("اكتب وصفاً أولاً");
    setIsLoading(true); setError(null); setResult(null);
    try {
      const res = await fetch('/api/generate', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ prompt, type: hackType }) });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'فشل التوليد');
      setResult(data);
    } catch (err: any) { setError(err.message); } finally { setIsLoading(false); }
  };

  const downloadZip = () => {
    if (!result) return;
    const link = document.createElement('a');
    link.href = `data:application/zip;base64,${result.zipBase64}`;
    link.download = 'wqr-project.zip'; link.click();
  };

  return (
    <div className="w-full max-w-2xl px-6 py-12 text-center">
      <h1 className="text-4xl sm:text-6xl font-black tracking-tighter leading-tight mb-8 text-white">
        Build your <span className="bg-gradient-to-r from-wqr-orange to-wqr-blue bg-clip-text text-transparent">Minecraft</span> hack.
      </h1>
      <div className="flex gap-2 mb-4 justify-center flex-wrap">
        {(['Fabric Hack Client', 'Spigot Plugin', 'Fabric Mod'] as HackType[]).map(t => (
          <button key={t} onClick={() => setHackType(t)} className={`px-4 py-2 rounded-lg text-sm font-semibold transition-all ${hackType === t ? 'bg-wqr-orange text-black' : 'bg-wqr-surface text-wqr-muted hover:text-white border border-white/10'}`}>{t}</button>
        ))}
      </div>
      <div className="relative bg-wqr-surface border border-white/10 rounded-2xl p-2">
        <textarea value={prompt} onChange={e => setPrompt(e.target.value)} className="w-full h-32 bg-transparent p-4 text-white resize-none focus:outline-none" placeholder="اكتب وصف الهاك هنا... (مثلاً: KillAura with 4.5 range and ESP)" />
        <div className="absolute bottom-3 right-3">
          <button onClick={toggleListening} className={`p-3 rounded-xl transition-all ${isListening ? 'bg-red-500 text-white animate-pulse' : 'bg-wqr-bg text-wqr-muted hover:text-white'}`}>
            <svg xmlns="http://www.w3.org/2000/svg" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M12 2a3 3 0 0 0-3 3v7a3 3 0 0 0 6 0V5a3 3 0 0 0-3-3Z"/><path d="M19 10v2a7 7 0 0 1-14 0v-2"/><line x1="12" x2="12" y1="19" y2="22"/></svg>
          </button>
        </div>
      </div>
      <button onClick={handleGenerate} disabled={isLoading || !hasApiKey} className="mt-4 w-full py-4 rounded-xl bg-wqr-blue text-black font-bold text-lg hover:opacity-90 transition-all disabled:opacity-50 disabled:cursor-not-allowed">
        {isLoading ? 'جاري بناء الكود...' : 'Generate & Download ZIP'}
      </button>
      {error && <div className="mt-4 p-4 rounded-xl bg-red-500/10 border border-red-500/30 text-red-400 text-sm">{error}</div>}
      {result && (
        <div className="mt-6 p-6 rounded-2xl bg-wqr-surface border border-green-500/30 text-left">
          <h3 className="text-green-400 font-bold text-lg mb-2">✅ تم التوليد بنجاح!</h3>
          <p className="text-wqr-muted text-sm mb-4">الملف: {result.data.fileName}</p>
          <pre className="bg-wqr-bg p-4 rounded-xl text-xs text-green-300 overflow-x-auto mb-4 max-h-40 whitespace-pre-wrap">{result.data.instructions}</pre>
          <button onClick={downloadZip} className="w-full py-3 rounded-xl bg-green-500 text-black font-bold hover:bg-green-400 transition-colors">⬇ تحميل ZIP</button>
        </div>
      )}
    </div>
  );
}

// ================= مكون الدردشة (Chat) =================
function ChatView() {
  const [messages, setMessages] = useState<{ role: 'user' | 'ai'; text: string }[]>([
    { role: 'ai', text: 'أهلاً بك! أنا WQR AI، مساعدك في ماين كرافت. كيف أساعدك اليوم؟' }
  ]);
  const [input, setInput] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const [sessionId] = useState(() => Math.random().toString(36).substring(7));
  const endRef = useRef<HTMLDivElement>(null);

  useEffect(() => { endRef.current?.scrollIntoView({ behavior: 'smooth' }); }, [messages]);

  const sendMessage = async () => {
    if (!input.trim() || isLoading) return;
    const userMsg = input.trim();
    setInput('');
    setMessages(prev => [...prev, { role: 'user', text: userMsg }]);
    setIsLoading(true);

    try {
      const res = await fetch('/api/chat', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ message: userMsg, sessionId }) });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error);
      setMessages(prev => [...prev, { role: 'ai', text: data.reply }]);
    } catch (err: any) {
      setMessages(prev => [...prev, { role: 'ai', text: `⚠️ خطأ: ${err.message}` }]);
    } finally { setIsLoading(false); }
  };

  return (
    <div className="w-full max-w-3xl flex-1 flex flex-col p-4">
      <div className="flex-1 overflow-y-auto mb-4 space-y-4">
        {messages.map((m, i) => (
          <div key={i} className={`flex ${m.role === 'user' ? 'justify-end' : 'justify-start'}`}>
            <div className={`max-w-[85%] p-4 rounded-2xl text-sm leading-relaxed ${m.role === 'user' ? 'bg-wqr-orange text-black rounded-br-sm' : 'bg-wqr-surface text-white border border-white/5 rounded-bl-sm'}`}>
              {m.text}
            </div>
          </div>
        ))}
        {isLoading && (
          <div className="flex justify-start">
            <div className="bg-wqr-surface p-4 rounded-2xl rounded-bl-sm border border-white/5">
              <span className="flex gap-1">
                <span className="w-2 h-2 bg-wqr-muted rounded-full animate-bounce"></span>
                <span className="w-2 h-2 bg-wqr-muted rounded-full animate-bounce" style={{ animationDelay: '0.2s' }}></span>
                <span className="w-2 h-2 bg-wqr-muted rounded-full animate-bounce" style={{ animationDelay: '0.4s' }}></span>
              </span>
            </div>
          </div>
        )}
        <div ref={endRef} />
      </div>
      <div className="flex gap-2 bg-wqr-surface p-2 rounded-2xl border border-white/10">
        <input
          value={input} onChange={e => setInput(e.target.value)}
          onKeyDown={e => e.key === 'Enter' && sendMessage()}
          className="flex-1 bg-transparent px-4 text-white focus:outline-none"
          placeholder="اسألني أي شيء عن ماين كرافت..."
        />
        <button onClick={sendMessage} disabled={isLoading || !input.trim()} className="px-6 py-3 rounded-xl bg-wqr-blue text-black font-bold hover:opacity-90 disabled:opacity-50 transition-all">إرسال</button>
      </div>
    </div>
  );
}
// Force fresh rebuild Mon Dec 14 18:06:34 +03 2026
// rebuild Mon Dec 14 18:19:36 +03 2026
