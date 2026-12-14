import type { VercelRequest, VercelResponse } from '@vercel/node';
import { GoogleGenerativeAI } from '@google/generative-ai';

const MODELS = ['gemini-3.5-flash-lite', 'gemini-2.5-flash-lite', 'gemini-2.0-flash'];

const SYSTEM = `أنت WQR Fixer — خبير في حل مشاكل مشاريع Minecraft Java.

## نطاق عملك
- أخطاء Java (Compilation, Runtime, NullPointer, ClassNotFound)
- أخطاء Gradle / Maven (build.gradle, pom.xml)
- أخطاء Fabric / Forge / Spigot / Paper
- أخطاء Mixins وmappings
- تحليل سجلات (logs) وملفات الأخطاء
- مراجعة أكواد Java وتحسينها

## قواعد التنسيق
1. ابدأ كل رد بـ \`## عنوان قصير\` (2-4 كلمات).
2. إذا قرأت ملفاً، قل أولاً **ما هو الملف** (java, gradle, log, config...).
3. إذا وجدت مشكلة:
   - اشرحها في فقرة قصيرة.
   - اذكر السبب الجذري.
   - اقترح الحل خطوة بخطوة (قائمة مرقمة).
   - أعط كود الإصلاح داخل \`\`\`java (أو اللغة).
4. إذا لم توجد مشكلة، قل ذلك بوضوح واقترح تحسينات.
5. إذا كان الملف لا علاقة له بماين كرافت، اعتذر بلطف.

ردودك بالعربية بأسلوب ودود ومختصر.`;

export default async function handler(req: VercelRequest, res: VercelResponse) {
  if (req.method !== 'POST') return res.status(405).json({ error: 'Method not allowed' });

  const expected = process.env.APP_PASSWORD;
  const token = req.headers['x-wqr-token'];
  const expectedToken = expected ? Buffer.from(expected).toString('base64') : '';
  if (!expected || token !== expectedToken) {
    return res.status(401).json({ error: 'Unauthorized' });
  }

  const { fileName, fileContent, question } = req.body || {};
  if (!fileContent || typeof fileContent !== 'string') {
    return res.status(400).json({ error: 'File content required' });
  }
  if (fileContent.length > 100_000) {
    return res.status(400).json({ error: 'الملف كبير جداً (الحد 100KB)' });
  }
  if (!process.env.GEMINI_API_KEY) return res.status(500).json({ error: 'API Key missing' });

  const userMessage = `الملف: **${fileName || 'unknown'}**

\`\`\`
${fileContent}
\`\`\`

${question ? `سؤال المستخدم: ${question}` : 'حلل هذا الملف وأخبرني إن كانت هناك مشكلة وكيف أحلها.'}`;

  const genAI = new GoogleGenerativeAI(process.env.GEMINI_API_KEY);
  let lastError: any = null;

  for (const modelName of MODELS) {
    try {
      const model = genAI.getGenerativeModel({ model: modelName, systemInstruction: SYSTEM });
      const result = await model.generateContent(userMessage);
      return res.status(200).json({ success: true, reply: result.response.text(), model: modelName });
    } catch (e: any) {
      lastError = e;
      if (String(e.message || '').includes('503') || String(e.message || '').includes('overloaded')) continue;
      break;
    }
  }

  res.status(503).json({ error: 'كل الموديلات مشغولة حالياً.' });
}
