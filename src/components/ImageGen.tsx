import { useState } from 'react';

const STYLES = [
  { id: 'minecraft-art', label: 'Minecraft Art' },
  { id: 'logo', label: 'Logo' },
  { id: 'character', label: 'Character' },
  { id: 'wallpaper', label: 'Wallpaper' },
  { id: 'pixel-art', label: 'Pixel Art' },
];

export default function ImageGen({ token }: { token: string }) {
  const [prompt, setPrompt] = useState('');
  const [style, setStyle] = useState('minecraft-art');
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [imageUrl, setImageUrl] = useState<string | null>(null);

  const generate = async () => {
    if (!prompt.trim()) return setError('اكتب وصف الصورة أولاً');
    setIsLoading(true); setError(null); setImageUrl(null);
    try {
      const res = await fetch('/api/image', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'x-wqr-token': token },
        body: JSON.stringify({ prompt, style }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'فشل التوليد');
      setImageUrl(data.imageUrl);
    } catch (err: any) { setError(err.message); } finally { setIsLoading(false); }
  };

  const download = () => {
    if (!imageUrl) return;
    const link = document.createElement('a');
    link.href = imageUrl;
    link.download = `wqr-${style}-${Date.now()}.png`;
    link.target = '_blank';
    link.click();
  };

  return (
    <div className="w-full max-w-2xl px-5 py-10 text-center anim-fade-up">
      <h1 className="text-4xl sm:text-5xl font-black tracking-tighter leading-tight mb-1 text-white">
        Generate <span className="title-gradient">Minecraft</span> images.
      </h1>
      <div className="title-underline" aria-hidden="true" />
      <p className="text-wqr-muted text-sm mb-8">اكتب وصف الصورة، والذكاء الاصطناعي ينشئها.</p>

      <div className="flex flex-wrap gap-2 justify-center mb-4">
        {STYLES.map(s => (
          <button key={s.id} onClick={() => setStyle(s.id)}
            className={`px-3 py-2 rounded-lg text-sm font-semibold transition-all duration-200 ${style === s.id ? 'bg-wqr-orange text-black' : 'bg-wqr-surface text-wqr-muted hover:text-white border border-white/10'}`}>
            {s.label}
          </button>
        ))}
      </div>

      <div className="card-glow bg-wqr-surface/80 backdrop-blur rounded-2xl p-2">
        <label htmlFor="img-prompt" className="sr-only">وصف الصورة</label>
        <textarea id="img-prompt" value={prompt} onChange={e => setPrompt(e.target.value)}
          className="w-full h-24 bg-transparent p-4 text-white resize-none focus:outline-none placeholder:text-wqr-muted/70"
          placeholder="مثال: diamond sword glowing, sword in stone, hero character..." />
      </div>

      <button onClick={generate} disabled={isLoading}
        className={`btn-shine mt-4 w-full py-4 rounded-xl bg-wqr-blue text-black font-bold text-lg hover:opacity-90 transition-all duration-200 active:scale-[.98] disabled:opacity-50 ${isLoading ? 'anim-pulse' : ''}`}>
        {isLoading ? 'جاري توليد الصورة...' : 'Generate Image'}
      </button>

      {error && <div role="alert" className="mt-4 p-4 rounded-xl bg-red-500/10 border border-red-500/30 text-red-400 text-sm">{error}</div>}

      {imageUrl && (
        <div className="mt-6 p-4 rounded-2xl bg-wqr-surface/80 backdrop-blur border border-green-500/30 anim-pop card-glow">
          <img src={imageUrl} alt={prompt} className="w-full rounded-xl mb-4" loading="lazy" />
          <button onClick={download}
            className="btn-shine w-full py-3 rounded-xl bg-green-500 text-black font-bold hover:bg-green-400 transition-colors duration-200 active:scale-95">
            ⬇ تحميل الصورة
          </button>
        </div>
      )}
    </div>
  );
}
