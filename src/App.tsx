import { useState, useRef, useEffect, useCallback } from 'react';
import ParticlesBg from './components/ParticlesBg';
import Markdown from './components/Markdown';
import FileFix from './components/FileFix';
import TiltCard from './components/TiltCard';
import MobCharacters from './components/MobCharacters';
import { LangProvider, useLang } from './i18n';
import { pickVoice, cleanForSpeech } from './tts';

type Page = 'builder' | 'chat' | 'filefix';
type ChatMode = 'general' | 'minecraft' | 'iraqi';

type ChatMessage = { role: 'user' | 'ai'; text: string; id: number };
type Chat = {
  id: string;
  mode: ChatMode;
  title: string;
  createdAt: number;
  messages: ChatMessage[];
};

const STORAGE_KEY = 'wqr_token';
const CHATS_KEY = 'wqr_chats_v1';
const CURRENT_CHAT_KEY = 'wqr_current_chat_id';
const MAX_PROMPT = 10000;
const TTS_ENABLED_KEY = 'wqr_tts_enabled';

const MC_VERSIONS = ['1.21','1.21.1','1.21.2','1.21.3','1.21.4','1.21.5','1.21.6','1.21.7','1.21.8','1.21.9','1.21.10','1.22','23.1','24.1','25.1','25.2','25.3','26.1','26.2','26.3'];

function uid() { return Math.random().toString(36).slice(2, 10); }

function loadChats(): Chat[] {
  try {
    const raw = localStorage.getItem(CHATS_KEY);
    if (raw) return JSON.parse(raw);
  } catch {}
  return [];
}

function saveChats(chats: Chat[]) {
  try { localStorage.setItem(CHATS_KEY, JSON.stringify(chats)); } catch {}
}

function defaultGreeting(mode: ChatMode, t: (k: string) => string): string {
  if (mode === 'minecraft') return t('chat_greeting_minecraft');
  if (mode === 'iraqi') return t('chat_greeting_iraqi');
  return t('chat_greeting_general');
}

function newChatRecord(mode: ChatMode, t: (k: string) => string): Chat {
  return {
    id: uid(),
    mode,
    title: '',
    createdAt: Date.now(),
    messages: [{ role: 'ai', text: defaultGreeting(mode, t), id: 0 }],
  };
}

export default function App() {
  return (
    <LangProvider>
      <AppInner />
    </LangProvider>
  );
}

function AppInner() {
  const { t, toggle } = useLang();
  const [token, setToken] = useState<string | null>(() => localStorage.getItem(STORAGE_KEY));
  const [page, setPage] = useState<Page>('builder');
  const [hasApiKey, setHasApiKey] = useState<boolean | null>(null);

  useEffect(() => {
    if (!token) return;
    fetch('/api/health', { headers: { 'x-wqr-token': token } })
      .then(r => r.json()).then(d => setHasApiKey(d.hasApiKey)).catch(() => setHasApiKey(false));
  }, [token]);

  if (!token) return <Gate onSuccess={t => { localStorage.setItem(STORAGE_KEY, t); setToken(t); }} />;

  const tabs: { id: Page; labelKey: string; active: string }[] = [
    { id: 'builder', labelKey: 'tab_builder', active: 'bg-wqr-orange text-black' },
    { id: 'chat', labelKey: 'tab_chat', active: 'bg-wqr-blue text-black' },
    { id: 'filefix', labelKey: 'tab_filefix', active: 'bg-wqr-orange text-black' },
  ];

  return (
    <div className="min-h-screen flex flex-col relative overflow-hidden">
      <ParticlesBg />
      <MobCharacters />

      <header className="w-full px-4 py-4 flex items-center justify-between border-b border-white/5 backdrop-blur-sm bg-[#0A0E14]/60 sticky top-0 z-20">
        <div className="flex items-center gap-3">
          <div className="anim-logo w-10 h-10 rounded-xl bg-wqr-orange flex items-center justify-center font-black text-black text-xl">W</div>
          <span className="font-bold text-lg tracking-tight text-white">WQR</span>
        </div>
        <div className="flex items-center gap-2 flex-wrap justify-end">
          <div className="flex bg-wqr-surface rounded-xl p-1 border border-white/10 flex-wrap" role="tablist">
            {tabs.map(tab => (
              <button key={tab.id} role="tab" aria-selected={page === tab.id}
                onClick={() => setPage(tab.id)}
                className={`px-3 py-2 rounded-lg text-xs font-bold transition-all duration-200 ${page === tab.id ? tab.active : 'text-wqr-muted hover:text-white'}`}>
                {t(tab.labelKey)}
              </button>
            ))}
          </div>
          <button onClick={toggle} aria-label={t('lang_switch_tip')} title={t('lang_switch_tip')}
            className="px-3 py-2 rounded-lg text-xs font-bold bg-wqr-surface border border-white/10 text-wqr-blue hover:bg-wqr-blue/10 transition-all">
            {t('lang_toggle')}
          </button>
          <div className="flex items-center gap-2">
            <span className={`w-2 h-2 rounded-full ${hasApiKey ? 'bg-green-500' : 'bg-red-500'}`} />
            <span className="text-xs text-wqr-muted hidden sm:inline">{hasApiKey ? t('ready') : t('no_key')}</span>
          </div>
        </div>
      </header>

      <main className="flex-1 flex flex-col items-center relative z-10">
        {page === 'builder' && <BuilderView hasApiKey={hasApiKey} token={token} />}
        {page === 'chat' && <ChatView token={token} />}
        {page === 'filefix' && <FileFix token={token} />}
      </main>
    </div>
  );
}

function Gate({ onSuccess }: { onSuccess: (token: string) => void }) {
  const { t } = useLang();
  const [pw, setPw] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  const submit = async () => {
    if (!pw.trim()) return;
    setLoading(true); setError(null);
    try {
      const r = await fetch('/api/auth', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ password: pw }),
      });
      const j = await r.json();
      if (!r.ok || !j.ok) throw new Error(t('gate_error'));
      onSuccess(j.token);
    } catch (e: any) { setError(e.message); } finally { setLoading(false); }
  };

  return (
    <div className="min-h-screen flex items-center justify-center px-5 relative overflow-hidden">
      <MobCharacters />
      <TiltCard className="w-full max-w-sm relative z-10">
        <div className="glass-3d p-8 rounded-2xl anim-fade-up">
          <div className="flex items-center gap-3 mb-6 justify-center">
            <div className="anim-logo w-10 h-10 rounded-xl bg-wqr-orange flex items-center justify-center font-black text-black text-xl">W</div>
            <span className="font-bold text-lg text-white">WQR</span>
          </div>
          <p className="text-wqr-muted text-sm text-center mb-6">{t('gate_title')}</p>
          <input type="password" value={pw} onChange={e => setPw(e.target.value)} onKeyDown={e => e.key === 'Enter' && submit()}
            className="input-glow w-full bg-wqr-bg border border-white/10 rounded-xl px-4 py-3 text-white focus:outline-none" placeholder={t('gate_placeholder')} autoFocus />
          {error && <p className="text-red-400 text-sm mt-3 text-center">{error}</p>}
          <button onClick={submit} disabled={loading || !pw.trim()}
            className="btn-shine mt-4 w-full py-3 rounded-xl bg-wqr-blue text-black font-bold hover:opacity-90 transition-all active:scale-95 disabled:opacity-50">
            {loading ? t('gate_loading') : t('gate_button')}
          </button>
        </div>
      </TiltCard>
    </div>
  );
}

/* ===== Speech Recognition ===== */
function useSpeechPressAndHold(onResult: (text: string) => void) {
  const [isListening, setIsListening] = useState(false);
  const [interim, setInterim] = useState('');
  const [supported, setSupported] = useState(true);
  const recRef = useRef<any>(null);
  const cbRef = useRef(onResult);
  const userStoppedRef = useRef(false);
  const restartCountRef = useRef(0);
  cbRef.current = onResult;

  useEffect(() => {
    const SR = (window as any).SpeechRecognition || (window as any).webkitSpeechRecognition;
    if (!SR) { setSupported(false); return; }
    const rec = new SR();
    rec.continuous = true;
    rec.interimResults = true;
    rec.lang = 'ar-IQ';
    rec.maxAlternatives = 1;

    rec.onstart = () => { restartCountRef.current = 0; };

    rec.onresult = (e: any) => {
      let final = '';
      let interimText = '';
      for (let i = e.resultIndex; i < e.results.length; ++i) {
        if (e.results[i].isFinal) final += e.results[i][0].transcript;
        else interimText += e.results[i][0].transcript;
      }
      setInterim(interimText);
      if (final) { cbRef.current(final); setInterim(''); }
    };

    rec.onerror = (e: any) => {
      if (e.error === 'not-allowed' || e.error === 'service-not-allowed') {
        setIsListening(false);
        userStoppedRef.current = true;
      }
    };

    rec.onend = () => {
      if (!userStoppedRef.current && restartCountRef.current < 5) {
        restartCountRef.current++;
        setTimeout(() => { try { rec.start(); } catch {} }, 100);
      } else {
        setIsListening(false);
        setInterim('');
      }
    };

    recRef.current = rec;
    return () => { try { rec.stop(); } catch {} recRef.current = null; };
  }, []);

  const start = useCallback(() => {
    if (!supported || !recRef.current) { alert('المتصفح لا يدعم الإدخال الصوتي.'); return; }
    userStoppedRef.current = false;
    restartCountRef.current = 0;
    try { recRef.current.start(); setIsListening(true); } catch {}
  }, [supported]);

  const stop = useCallback(() => {
    userStoppedRef.current = true;
    try { recRef.current?.stop(); } catch {}
    setIsListening(false);
    setInterim('');
  }, []);

  return { isListening, start, stop, supported, interim };
}

/* ===== TTS ===== */
function useTTS() {
  const [enabled, setEnabled] = useState<boolean>(() => localStorage.getItem(TTS_ENABLED_KEY) !== 'off');
  const [voices, setVoices] = useState<SpeechSynthesisVoice[]>([]);

  useEffect(() => {
    const update = () => {
      const v = window.speechSynthesis?.getVoices?.() || [];
      setVoices(v);
    };
    if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
      update();
      window.speechSynthesis.onvoiceschanged = update;
    }
  }, []);

  const toggle = () => {
    setEnabled(e => {
      const next = !e;
      localStorage.setItem(TTS_ENABLED_KEY, next ? 'on' : 'off');
      if (!next) window.speechSynthesis?.cancel();
      return next;
    });
  };

  const speak = useCallback((text: string, opts: { mode?: ChatMode; lang?: 'ar' | 'en' } = {}) => {
    if (!enabled) return;
    if (typeof window === 'undefined' || !('speechSynthesis' in window)) return;
    const synth = window.speechSynthesis;
    synth.cancel();

    const clean = cleanForSpeech(text);
    if (!clean) return;

    const isIraqi = opts.mode === 'iraqi';
    const langCode = opts.lang === 'en' ? 'en' : 'ar';
    const voice = pickVoice(voices, langCode, isIraqi);

    const utter = new SpeechSynthesisUtterance(clean);
    if (voice) { utter.voice = voice; utter.lang = voice.lang; }
    else { utter.lang = langCode === 'en' ? 'en-US' : 'ar-SA'; }

    if (isIraqi) { utter.pitch = 0.55; utter.rate = 0.9; }
    else if (langCode === 'en') { utter.pitch = 0.85; utter.rate = 1; }
    else { utter.pitch = 0.85; utter.rate = 1; }
    utter.volume = 1;
    synth.speak(utter);
  }, [enabled, voices]);

  const stop = useCallback(() => { window.speechSynthesis?.cancel(); }, []);

  return { enabled, toggle, speak, stop, supported: typeof window !== 'undefined' && 'speechSynthesis' in window };
}

const MicIcon = () => (<svg xmlns="http://www.w3.org/2000/svg" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M12 2a3 3 0 0 0-3 3v7a3 3 0 0 0 6 0V5a3 3 0 0 0-3-3Z"/><path d="M19 10v2a7 7 0 0 1-14 0v-2"/><line x1="12" x2="12" y1="19" y2="22"/></svg>);
const MicWaves = () => (<span className="mic-waves" aria-hidden="true"><span></span><span></span><span></span><span></span><span></span></span>);
const MenuIcon = () => (<svg xmlns="http://www.w3.org/2000/svg" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round"><line x1="3" y1="6" x2="21" y2="6"/><line x1="3" y1="12" x2="21" y2="12"/><line x1="3" y1="18" x2="21" y2="18"/></svg>);
const TrashIcon = () => (<svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><polyline points="3 6 5 6 21 6"/><path d="M19 6l-1 14a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2L5 6"/><path d="M10 11v6"/><path d="M14 11v6"/></svg>);

function MicButton({ isListening, start, stop }: { isListening: boolean; start: () => void; stop: () => void }) {
  const activePointerRef = useRef<number | null>(null);

  const onPointerDown = (e: React.PointerEvent) => {
    e.preventDefault();
    if (activePointerRef.current !== null) return;
    activePointerRef.current = e.pointerId;
    (e.target as HTMLElement).setPointerCapture?.(e.pointerId);
    start();
  };

  const releasePointer = (e: React.PointerEvent) => {
    if (activePointerRef.current === null) return;
    if (e.pointerId !== activePointerRef.current) return;
    activePointerRef.current = null;
    stop();
  };

  return (
    <button
      onPointerDown={onPointerDown}
      onPointerUp={releasePointer}
      onPointerCancel={releasePointer}
      onLostPointerCapture={(e) => {
        if (activePointerRef.current !== null && e.pointerId === activePointerRef.current) {
          activePointerRef.current = null;
          stop();
        }
      }}
      onContextMenu={e => e.preventDefault()}
      aria-label={isListening ? 'جاري الاستماع — اترك الإصبع للإيقاف' : 'اضغط واستمر للتحدث'}
      aria-pressed={isListening}
      className={`p-3 rounded-xl transition-all duration-200 select-none touch-none border ${
        isListening
          ? 'bg-red-500 text-white mic-active scale-110 border-red-400'
          : 'bg-wqr-bg text-wqr-muted hover:text-white hover:bg-wqr-surface border-white/5'
      }`}
    >
      {isListening ? <MicWaves /> : <MicIcon />}
    </button>
  );
}

function BuilderView({ hasApiKey, token }: { hasApiKey: boolean | null; token: string }) {
  const { t, lang } = useLang();
  const [prompt, setPrompt] = useState('');
  const [version, setVersion] = useState('1.21.1');
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useState<any>(null);
  const [jarUrl, setJarUrl] = useState<string | null>(null);
  const { isListening, start, stop } = useSpeechPressAndHold(t => setPrompt(p => (p ? p + ' ' + t : t)));

  const charCount = prompt.length;
  const charClass = charCount > MAX_PROMPT * 0.9 ? 'char-counter danger' : charCount > MAX_PROMPT * 0.7 ? 'char-counter warn' : 'char-counter';

  const handleGenerate = async () => {
    if (!prompt.trim()) return setError(t('builder_error_empty'));
    if (charCount > MAX_PROMPT) return setError(t('builder_error_too_long'));
    setIsLoading(true); setError(null); setResult(null); setJarUrl(null);
    try {
      const res = await fetch('/api/generate', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'x-wqr-token': token },
        body: JSON.stringify({ prompt, version, lang }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Failed');
      setResult(data);
    } catch (err: any) { setError(err.message); } finally { setIsLoading(false); }
  };

  const downloadZip = () => {
    if (!result) return;
    const link = document.createElement('a');
    link.href = `data:application/zip;base64,${result.zipBase64}`;
    link.download = `wqr-${result.data.detectedType?.replace(/\s+/g,'-').toLowerCase() || 'project'}-${version}.zip`;
    link.click();
  };

  const handleBuildJar = async () => {
    if (!result) return;
    try {
      const r = await fetch('/api/build-jar', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'x-wqr-token': token },
        body: JSON.stringify({ fileName: result.data.fileName, code: result.data.code, detectedType: result.data.detectedType, version }),
      });
      const j = await r.json();
      if (r.ok) setJarUrl(j.actionsUrl); else alert('Build error: ' + (j.error || 'unknown'));
    } catch (e: any) { alert('Build error: ' + e.message); }
  };

  const isSkript = result?.data?.detectedType === 'Skript';

  return (
    <div className="w-full max-w-2xl px-5 py-10 text-center anim-fade-up">
      <h1 className="text-4xl sm:text-6xl font-black tracking-tighter leading-tight mb-1 text-3d-glow">
        {t('builder_title_1')} <span className="title-gradient">{t('builder_title_2')}</span> {t('builder_title_3')}
      </h1>
      <div className="title-underline" aria-hidden="true" />
      <p className="text-wqr-muted text-sm mb-8">{t('builder_subtitle')}</p>

      <div className="mb-4 flex flex-wrap items-center justify-center gap-2">
        <label htmlFor="mc-version" className="text-wqr-muted text-sm">{t('builder_version_label')}</label>
        <select id="mc-version" value={version} onChange={e => setVersion(e.target.value)}
          className="input-glow bg-wqr-surface border border-white/10 rounded-lg px-3 py-2 text-white text-sm focus:outline-none">
          {MC_VERSIONS.map(v => <option key={v} value={v}>{v}</option>)}
        </select>
        <input value={version} onChange={e => setVersion(e.target.value)}
          className="input-glow bg-wqr-surface border border-white/10 rounded-lg px-3 py-2 text-white text-sm w-28 focus:outline-none"
          placeholder={t('builder_version_placeholder')} />
      </div>

      <div className={`relative bg-wqr-surface/80 backdrop-blur rounded-2xl p-2 border border-white/10 ${isLoading ? 'loading-frame' : ''}`}>
        <textarea value={prompt} onChange={e => setPrompt(e.target.value)}
          maxLength={MAX_PROMPT + 500}
          className="w-full h-40 bg-transparent p-4 text-white resize-none focus:outline-none placeholder:text-wqr-muted/70"
          placeholder={t('builder_prompt_placeholder')} />
        <div className="absolute bottom-3 left-3">
          <span className={charClass}>{charCount.toLocaleString()} / {MAX_PROMPT.toLocaleString()}</span>
        </div>
        <div className="absolute bottom-3 right-3">
          <MicButton isListening={isListening} start={start} stop={stop} />
        </div>
      </div>

      <button onClick={handleGenerate} disabled={isLoading || !hasApiKey || charCount > MAX_PROMPT}
        className="btn-shine mt-4 w-full py-4 rounded-xl bg-wqr-blue text-black font-bold text-lg hover:opacity-90 transition-all duration-200 active:scale-[.98] disabled:opacity-50 disabled:cursor-not-allowed">
        {isLoading ? t('builder_generating') : t('builder_generate')}
      </button>

      {error && <div role="alert" className="mt-4 p-4 rounded-xl bg-red-500/10 border border-red-500/30 text-red-400 text-sm">{error}</div>}

      {result && (
        <div className="mt-6 p-6 rounded-2xl glass-3d border border-green-500/30 text-right anim-fade-up">
          <h3 className="text-green-400 font-bold text-lg mb-2">{t('builder_success')}</h3>
          <div className="mb-4 p-3 rounded-xl bg-wqr-blue/10 border border-wqr-blue/30 text-sm">
            <p className="text-wqr-blue font-bold mb-1">{t('builder_detected')}: {result.data.detectedType || '?'}</p>
            <p className="text-wqr-muted">{t('builder_version')}: {result.data.version || version}</p>
            {result.data.reason && <p className="text-wqr-muted">{t('builder_reason')}: {result.data.reason}</p>}
            <p className="text-white mt-2">{t('builder_confirm')}</p>
          </div>
          <p className="text-wqr-muted text-sm mb-2">{t('builder_file')}: {result.data.fileName}</p>
          <pre className="bg-wqr-bg p-4 rounded-xl text-xs text-green-300 overflow-x-auto mb-4 max-h-40 whitespace-pre-wrap">{result.data.instructions}</pre>
          <button onClick={downloadZip} className="btn-shine w-full py-3 rounded-xl bg-green-500 text-black font-bold hover:bg-green-400 transition-colors duration-200 active:scale-95">{t('builder_download')}</button>
          {!isSkript && (<button onClick={handleBuildJar} className="btn-shine mt-3 w-full py-3 rounded-xl bg-wqr-blue text-black font-bold hover:opacity-90 transition-all duration-200 active:scale-95">{t('builder_build_jar')}</button>)}
          {isSkript && (<p className="mt-3 text-wqr-muted text-xs text-center">{t('builder_skript_note')}</p>)}
          {jarUrl && (<a href={jarUrl} target="_blank" rel="noopener noreferrer" className="mt-3 block text-center text-wqr-blue underline text-sm">{t('builder_jar_link')}</a>)}
        </div>
      )}
    </div>
  );
}

function ChatView({ token }: { token: string }) {
  const { t, lang } = useLang();
  const [mode, setMode] = useState<ChatMode>('general');
  const [chats, setChats] = useState<Chat[]>(() => loadChats());
  const [currentChatId, setCurrentChatId] = useState<string | null>(() => localStorage.getItem(CURRENT_CHAT_KEY));
  const [drawerOpen, setDrawerOpen] = useState(false);

  const currentChat = chats.find(c => c.id === currentChatId) || null;
  const messages = currentChat?.messages || [{ role: 'ai', text: defaultGreeting(mode, t), id: 0 }];

  const isMinecraft = mode === 'minecraft';
  const isIraqi = mode === 'iraqi';
  const endpoint = isMinecraft ? '/api/chat-minecraft' : isIraqi ? '/api/chat-iraqi' : '/api/chat';
  const placeholder = isMinecraft ? t('chat_placeholder_minecraft') : isIraqi ? t('chat_placeholder_iraqi') : t('chat_placeholder_general');

  const [input, setInput] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const [sessionId, setSessionId] = useState(() => Math.random().toString(36).substring(2, 9));
  const endRef = useRef<HTMLDivElement>(null);
  const { isListening, start, stop, interim } = useSpeechPressAndHold(t => setInput(p => (p ? p + ' ' + t : t)));
  const nextId = useRef(1);
  const tts = useTTS();

  useEffect(() => { saveChats(chats); }, [chats]);

  useEffect(() => {
    if (currentChatId) localStorage.setItem(CURRENT_CHAT_KEY, currentChatId);
    else localStorage.removeItem(CURRENT_CHAT_KEY);
  }, [currentChatId]);

  useEffect(() => { endRef.current?.scrollIntoView({ behavior: 'smooth' }); }, [messages, isLoading]);

  useEffect(() => {
    if (messages.length) nextId.current = Math.max(...messages.map(m => m.id)) + 1;
  }, [currentChatId]);

  const createNewChat = (m: ChatMode) => {
    tts.stop();
    const chat = newChatRecord(m, t);
    setChats(prev => [chat, ...prev]);
    setCurrentChatId(chat.id);
    setSessionId(Math.random().toString(36).substring(2, 9));
    setDrawerOpen(false);
    setMode(m);
  };

  const switchMode = (m: ChatMode) => {
    tts.stop();
    setMode(m);
    if (!currentChat || currentChat.messages.length <= 1) {
      // إذا المحادثة الحالية فارغة (رسالة افتتاحية فقط) — نغير فقط
      if (currentChat) {
        setChats(prev => prev.map(c => c.id === currentChat.id
          ? { ...c, mode: m, messages: [{ role: 'ai', text: defaultGreeting(m, t), id: 0 }] }
          : c));
      }
    } else {
      // فيه رسائل — نبدأ محادثة جديدة
      createNewChat(m);
    }
  };

  const sendMessage = async () => {
    if (!input.trim() || isLoading) return;
    tts.stop();
    const userMsg = input.trim();
    setInput('');

    let chatId = currentChatId;
    let workingChats = chats;
    if (!chatId || !chats.find(c => c.id === chatId)) {
      const chat = newChatRecord(mode, t);
      chat.title = userMsg.slice(0, 40);
      workingChats = [chat, ...chats];
      chatId = chat.id;
      setChats(workingChats);
      setCurrentChatId(chatId);
      setSessionId(Math.random().toString(36).substring(2, 9));
    }

    // إضافة رسالة المستخدم
    setChats(prev => prev.map(c => {
      if (c.id !== chatId) return c;
      const updated = { ...c, messages: [...c.messages, { role: 'user' as const, text: userMsg, id: nextId.current++ }] };
      if (!c.title) updated.title = userMsg.slice(0, 40);
      return updated;
    }));

    setIsLoading(true);
    try {
      const res = await fetch(endpoint, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'x-wqr-token': token },
        body: JSON.stringify({ message: userMsg, sessionId, lang }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Failed');
      setChats(prev => prev.map(c => c.id === chatId
        ? { ...c, messages: [...c.messages, { role: 'ai' as const, text: data.reply, id: nextId.current++ }] }
        : c));
      tts.speak(data.reply, { mode, lang });
    } catch (err: any) {
      setChats(prev => prev.map(c => c.id === chatId
        ? { ...c, messages: [...c.messages, { role: 'ai' as const, text: `${t('chat_error')}: ${err.message}`, id: nextId.current++ }] }
        : c));
    } finally { setIsLoading(false); }
  };

  const openChat = (id: string) => {
    tts.stop();
    const chat = chats.find(c => c.id === id);
    if (chat) {
      setCurrentChatId(id);
      setMode(chat.mode);
      setSessionId(Math.random().toString(36).substring(2, 9));
      setDrawerOpen(false);
    }
  };

  const deleteChat = (id: string) => {
    setChats(prev => prev.filter(c => c.id !== id));
    if (currentChatId === id) {
      setCurrentChatId(null);
    }
  };

  const deleteAll = () => {
    if (!confirm('حذف جميع المحادثات؟')) return;
    setChats([]);
    setCurrentChatId(null);
    setDrawerOpen(false);
  };

  const modeTabs: { id: ChatMode; label: string; active: string }[] = [
    { id: 'general', label: 'AI', active: 'bg-wqr-blue text-black' },
    { id: 'minecraft', label: 'MC', active: 'bg-wqr-orange text-black' },
    { id: 'iraqi', label: 'عراقي', active: 'bg-red-600 text-white' },
  ];

  return (
    <div className="w-full max-w-3xl flex-1 flex flex-col p-4 anim-fade-up relative">
      {/* Drawer */}
      {drawerOpen && (
        <div className="fixed inset-0 z-40 flex" onClick={() => setDrawerOpen(false)}>
          <div className="absolute inset-0 bg-black/60 backdrop-blur-sm" />
          <aside
            className="relative w-72 max-w-[85vw] h-full bg-wqr-surface border-l border-white/10 overflow-y-auto anim-in-right ml-auto"
            onClick={e => e.stopPropagation()}
          >
            <div className="p-4 border-b border-white/10 flex items-center justify-between">
              <h3 className="font-bold text-white">المحادثات</h3>
              <button onClick={() => setDrawerOpen(false)} aria-label="إغلاق" className="text-wqr-muted hover:text-white text-xl">✕</button>
            </div>
            <div className="p-3">
              <button
                onClick={() => createNewChat(mode)}
                className="btn-shine w-full py-3 rounded-xl bg-wqr-blue text-black font-bold text-sm hover:opacity-90 transition-all"
              >
                + محادثة جديدة
              </button>
              {chats.length > 0 && (
                <button
                  onClick={deleteAll}
                  className="mt-2 w-full py-2 rounded-lg border border-red-500/30 text-red-400 text-xs font-bold hover:bg-red-500/10 transition-all"
                >
                  🗑️ حذف الكل
                </button>
              )}
            </div>
            <div className="p-2 space-y-1">
              {chats.length === 0 && (
                <p className="text-wqr-muted text-xs text-center py-6">لا توجد محادثات محفوظة.</p>
              )}
              {chats.map(c => (
                <div key={c.id} className={`flex items-center gap-2 p-2 rounded-lg ${currentChatId === c.id ? 'bg-wqr-blue/15 border border-wqr-blue/30' : 'hover:bg-white/5'}`}>
                  <button
                    onClick={() => openChat(c.id)}
                    className="flex-1 text-right min-w-0"
                  >
                    <div className="text-white text-xs font-bold truncate">{c.title || 'محادثة بدون عنوان'}</div>
                    <div className="text-wqr-muted text-[10px]">{new Date(c.createdAt).toLocaleString()}</div>
                  </button>
                  <button
                    onClick={() => deleteChat(c.id)}
                    aria-label="حذف"
                    className="p-1.5 rounded text-wqr-muted hover:text-red-400 hover:bg-red-500/10 transition-all"
                  >
                    <TrashIcon />
                  </button>
                </div>
              ))}
            </div>
          </aside>
        </div>
      )}

      {/* Top bar */}
      <div className="flex justify-between mb-2 gap-2 flex-wrap">
        <div className="flex gap-2 items-center">
          <button
            onClick={() => setDrawerOpen(true)}
            aria-label="المحادثات"
            className="p-2 rounded-lg bg-wqr-surface border border-white/10 text-wqr-blue hover:bg-wqr-blue/10 transition-all"
          >
            <MenuIcon />
          </button>
          <div className="flex bg-wqr-surface rounded-xl p-1 border border-white/10 gap-1">
            {modeTabs.map(m => (
              <button key={m.id} onClick={() => switchMode(m.id)}
                className={`px-3 py-2 rounded-lg text-xs font-bold transition-all ${mode === m.id ? m.active : 'text-wqr-muted hover:text-white'}`}>
                {m.label}
              </button>
            ))}
          </div>
        </div>
        <div className="flex gap-2">
          <button onClick={tts.toggle} title="الصوت" aria-label="تشغيل/إيقاف الصوت"
            className={`px-3 py-2 rounded-lg text-xs font-bold transition-all border ${tts.enabled ? 'bg-wqr-blue/20 text-wqr-blue border-wqr-blue/30' : 'bg-wqr-surface text-wqr-muted border-white/10'}`}>
            {tts.enabled ? '🔊' : '🔇'}
          </button>
        </div>
      </div>

      {/* Messages */}
      <div className="flex-1 overflow-y-auto mb-4 space-y-3" aria-live="polite">
        {messages.map((m) => (
          <div key={m.id} className={`flex ${m.role === 'user' ? 'justify-end' : 'justify-start'}`}>
            <div className={`max-w-[88%] p-4 rounded-2xl ${
              m.role === 'user'
                ? 'bg-wqr-orange text-black rounded-br-sm anim-in-right'
                : 'glass-3d text-white rounded-bl-sm anim-in-left'
            }`}>
              {m.role === 'user' ? <span className="text-sm leading-7 whitespace-pre-wrap">{m.text}</span> : <Markdown text={m.text} />}
            </div>
          </div>
        ))}
        {isLoading && (
          <div className="flex justify-start">
            <div className="glass-3d p-4 rounded-2xl rounded-bl-sm anim-in-left">
              <span className="flex gap-2 items-center h-6" aria-label={t('chat_thinking')}>
                <span className="typing-orb w-2.5 h-2.5 bg-wqr-blue rounded-full inline-block" />
                <span className="typing-orb w-2.5 h-2.5 bg-wqr-orange rounded-full inline-block" />
                <span className="typing-orb w-2.5 h-2.5 bg-wqr-blue rounded-full inline-block" />
              </span>
            </div>
          </div>
        )}
        <div ref={endRef} />
      </div>

      {interim && (
        <div className="mb-2 px-3 py-2 rounded-lg bg-wqr-blue/10 border border-wqr-blue/20 text-wqr-blue text-xs italic">
          🎤 {interim}
        </div>
      )}

      <div className="flex gap-2 glass-3d p-2 rounded-2xl">
        <MicButton isListening={isListening} start={start} stop={stop} />
        <input value={input} onChange={e => setInput(e.target.value)}
          onKeyDown={e => { if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); sendMessage(); } }}
          className="input-glow flex-1 bg-transparent px-4 text-white focus:outline-none placeholder:text-wqr-muted/70 rounded-xl"
          placeholder={placeholder} />
        <button onClick={sendMessage} disabled={isLoading || !input.trim()}
          className="btn-shine px-6 py-3 rounded-xl bg-wqr-blue text-black font-bold hover:opacity-90 transition-all duration-200 active:scale-95 disabled:opacity-50">
          {isLoading ? '...' : t('chat_send')}
        </button>
      </div>
    </div>
  );
}
