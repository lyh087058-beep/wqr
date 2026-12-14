export function pickVoice(voices: SpeechSynthesisVoice[], langCode: 'ar' | 'en', iraqi: boolean): SpeechSynthesisVoice | null {
  if (!voices.length) return null;
  const langPrefix = iraqi ? 'ar-IQ' : (langCode === 'en' ? 'en' : 'ar');
  const maleHints = ['male', 'man', 'm1', 'm2', 'm3', 'm4', 'm5', 'm6', 'm7', 'ahmed', 'mohamed', 'ali', 'khaled', 'salem', 'rashed'];
  const femaleHints = ['female', 'woman', 'f1', 'f2', 'f3', 'f4', 'f5', 'hala', 'zariyah', 'laila', 'salma'];

  let best = voices.find(v => {
    const name = v.name.toLowerCase();
    return v.lang.toLowerCase().startsWith(langPrefix.toLowerCase()) && maleHints.some(h => name.includes(h)) && !femaleHints.some(h => name.includes(h));
  });
  if (!best) best = voices.find(v => v.lang.toLowerCase().startsWith(langPrefix.toLowerCase()) && !femaleHints.some(h => v.name.toLowerCase().includes(h)));
  if (!best) best = voices.find(v => v.lang.toLowerCase().startsWith(langPrefix.toLowerCase()));
  if (!best) best = voices.find(v => v.lang.toLowerCase().startsWith(langCode));
  return best || null;
}

export function cleanForSpeech(text: string): string {
  return text
    .replace(/```[\s\S]*?```/g, ' كود ')
    .replace(/`([^`]+)`/g, '$1')
    .replace(/\*\*([^*]+)\*\*/g, '$1')
    .replace(/[*_#>]/g, '')
    .replace(/\n+/g, '. ')
    .replace(/\s+/g, ' ')
    .trim();
}
