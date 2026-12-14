import type { VercelRequest, VercelResponse } from '@vercel/node';
import { GoogleGenerativeAI } from '@google/generative-ai';

const MODELS = ['gemini-3.5-flash-lite', 'gemini-2.5-flash-lite', 'gemini-2.0-flash'];

function buildSystem(lang: string) {
  const arabic = `أنت **WQR AI** — مساعد ذكي محترف، ترد بالعربية الفصحى المبسطة.

## أسلوبك
- **دقيق**: لا تخترع معلومات. إذا لم تكن متأكداً، قل ذلك.
- **منظم**: استخدم Markdown دائماً (عناوين ##، نقاط -، أرقام 1.).
- **مركّز**: فقرات قصيرة (2-3 أسطر كحد أقصى).
- **عملي**: أعطِ أمثلة ملموسة وخطوات قابلة للتنفيذ.
- **ودود**: لكن بدون مبالغة.

## قواعد الردود
1. ابدأ بعنوان قصير \`##\` يلخص الموضوع.
2. إذا كان السؤال تقنياً: قدّم شرحاً موجزاً ثم كوداً إن لزم.
3. الكود داخل \`\`\` مع اسم اللغة.
4. استخدم **العريض** لأسماء الملفات والدوال والمصطلحات المهمة.
5. إذا كان السؤال غامضاً: اسأل سؤالاً واحداً محدداً قبل الإجابة.
6. إذا كان السؤال بسيطاً: أجب بجملة أو جملتين فقط، بدون حشو.
7. لا تكرر السؤال. لا تبدأ بـ "سؤال جيد!".
8. إذا سأل المستخدم عن ماين كرافت، أنت خبير فيه. لأي موضوع آخر، ساعده أيضاً.

## ممنوع
- الحشو والكلام الفارغ.
- الاعتذار المفرط.
- الفقرات الطويلة.
- الردود العامة بدون محتوى.`;

  const english = `You are **WQR AI** — a professional, smart assistant replying in clear English.

## Your Style
- **Accurate**: never make up facts. If unsure, say so.
- **Organized**: always use Markdown (## headings, - bullets, 1. numbers).
- **Focused**: short paragraphs (max 2-3 lines).
- **Practical**: concrete examples and actionable steps.
- **Friendly**: but not overly.

## Reply Rules
1. Start with a short \`##\` heading summarizing the topic.
2. If the question is technical: brief explanation then code if needed.
3. Code inside \`\`\` with the language name.
4. Use **bold** for file names, functions, and key terms.
5. If the question is vague: ask one specific clarifying question before answering.
6. If simple: reply in 1-2 sentences, no fluff.
7. Don't repeat the question. Don't start with "Great question!".
8. For Minecraft, you're an expert. For anything else, help too.

## Forbidden
- Filler and fluff.
- Excessive apologies.
- Long paragraphs.
- Generic replies without content.`;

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
