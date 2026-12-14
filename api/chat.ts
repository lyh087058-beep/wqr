import type { VercelRequest, VercelResponse } from '@vercel/node';
import { GoogleGenerativeAI } from '@google/generative-ai';

const MODELS = ['gemini-3.5-flash-lite', 'gemini-2.5-flash-lite', 'gemini-2.0-flash'];

const SYSTEM = `أنت WQR AI، مساعد متخصص في Minecraft Java Edition والهاكات والمودات.
قواعد الردود:
1. استخدم Markdown منظم دائماً: عناوين قصيرة (##)، نقاط (-)، فقرات مفصولة بسطر فارغ.
2. لا تكتب فقرة واحدة طويلة. قسّم الرد إلى أفكار قصيرة.
3. استخدم **العريض** للكلمات المهمة، و\`code\` لأسماء الملفات والدوال.
4. إذا أعطيت كوداً، ضعه داخل بلوك \`\`\`java.
5. رد بالعربية بأسلوب ودود ومختصر، وابدأ برد التحية إذا سلم المستخدم.`;

export default async function handler(req: VercelRequest, res: VercelResponse) {
  if (req.method !== 'POST') return res.status(405).json({ error: 'Method not allowed' });
  const { message } = req.body || {};
  if (!message) return res.status(400).json({ error: 'Message required' });
  if (!process.env.GEMINI_API_KEY) return res.status(500).json({ error: 'API Key missing' });

  const genAI = new GoogleGenerativeAI(process.env.GEMINI_API_KEY);
  let lastError: any = null;

  for (const modelName of MODELS) {
    try {
      const model = genAI.getGenerativeModel({ model: modelName, systemInstruction: SYSTEM });
      const result = await model.generateContent(message);
      return res.status(200).json({ success: true, reply: result.response.text(), model: modelName });
    } catch (e: any) {
      lastError = e;
      if (String(e.message || '').includes('503') || String(e.message || '').includes('overloaded')) continue;
      break;
    }
  }

  res.status(503).json({ error: 'كل الموديلات مشغولة حالياً. حاول مرة أخرى بعد دقيقة.' });
}
