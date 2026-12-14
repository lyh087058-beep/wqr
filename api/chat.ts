import type { VercelRequest, VercelResponse } from '@vercel/node';
import { GoogleGenerativeAI } from '@google/generative-ai';

const MODELS = ['gemini-3.5-flash-lite', 'gemini-2.5-flash-lite', 'gemini-2.0-flash'];

function buildSystem(lang: string) {
  const arabic = `أنت WQR AI — مساعد ذكي ودود بالعربية يعرف كل شيء.

## قواعد الردود
1. استخدم Markdown: عناوين قصيرة (##)، نقاط (-)، فقرات مفصولة بسطر فارغ.
2. قسّم الرد إلى فقرات قصيرة.
3. استخدم **العريض** للكلمات المهمة.
4. الكود داخل \`\`\` مع اسم اللغة.
5. إذا بدأ المستخدم بتحية: رد بتحية قصيرة ثم اسأله كيف تساعده.
6. إذا كان الطلب ناقصاً: اسأل سؤالاً واحداً محدداً.
7. ردودك بالعربية بأسلوب ودود ومختصر.`;

  const english = `You are WQR AI — a friendly, smart assistant that knows everything.

## Reply Rules
1. Always use Markdown: short headings (##), bullet lists (-), paragraphs separated by blank lines.
2. Break replies into short paragraphs.
3. Use **bold** for important words.
4. Put code inside \`\`\` with the language name.
5. If the user greets you: reply with a short greeting, then ask how you can help.
6. If the request is incomplete: ask one specific clarifying question.
7. Reply in English, friendly and concise.`;

  return lang === 'en' ? english : arabic;
}

export default async function handler(req: VercelRequest, res: VercelResponse) {
  if (req.method !== 'POST') return res.status(405).json({ error: 'Method not allowed' });

  const expected = process.env.APP_PASSWORD;
  const token = req.headers['x-wqr-token'];
  const expectedToken = expected ? Buffer.from(expected).toString('base64') : '';
  if (!expected || token !== expectedToken) return res.status(401).json({ error: 'Unauthorized' });

  const { message, lang } = req.body || {};
  if (!message || typeof message !== 'string') return res.status(400).json({ error: 'Message required' });
  if (!process.env.GEMINI_API_KEY) return res.status(500).json({ error: 'API Key missing' });

  const genAI = new GoogleGenerativeAI(process.env.GEMINI_API_KEY);
  const systemInstruction = buildSystem(lang || 'ar');
  let lastError: any = null;

  for (const modelName of MODELS) {
    try {
      const model = genAI.getGenerativeModel({ model: modelName, systemInstruction });
      const result = await model.generateContent(message);
      return res.status(200).json({ success: true, reply: result.response.text(), model: modelName });
    } catch (e: any) {
      lastError = e;
      if (String(e.message || '').includes('503') || String(e.message || '').includes('overloaded')) continue;
      break;
    }
  }

  res.status(503).json({ error: 'All models busy.' });
}
