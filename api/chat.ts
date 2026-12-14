import type { VercelRequest, VercelResponse } from '@vercel/node';
import { GoogleGenerativeAI } from '@google/generative-ai';

const SYSTEM = `أنت WQR AI، مساعد متخصص في Minecraft Java Edition والهاكات والمودات.
قواعد الردود:
1. استخدم Markdown منظم دائماً: عناوين قصيرة (##)، نقاط (-)، فقرات مفصولة بسطر فارغ.
2. لا تكتب فقرة واحدة طويلة. قسّم الرد إلى أفكار قصيرة.
3. استخدم **العريض** للكلمات المهمة، و\`code\` لأسماء الملفات والدوال.
4. إذا أعطيت كوداً، ضعه داخل بلوك \`\`\`java.
5. رد بالعربية بأسلوب ودود ومختصر، وابدأ برد التحية إذا سلم المستخدم.
6. إذا كان السؤال خارج ماين كرافت/البرمجة، رد بلطف وأعد التوجيه.`;

export default async function handler(req: VercelRequest, res: VercelResponse) {
  if (req.method !== 'POST') return res.status(405).json({ error: 'Method not allowed' });
  const { message } = req.body || {};
  if (!message || typeof message !== 'string') return res.status(400).json({ error: 'Message required' });
  if (!process.env.GEMINI_API_KEY) return res.status(500).json({ error: 'API Key missing' });

  try {
    const genAI = new GoogleGenerativeAI(process.env.GEMINI_API_KEY);
    const model = genAI.getGenerativeModel({
      model: 'gemini-3.5-flash-lite',
      systemInstruction: SYSTEM,
    });
    const result = await model.generateContent(message);
    res.status(200).json({ success: true, reply: result.response.text() });
  } catch (error: any) {
    res.status(500).json({ error: error.message || 'Failed' });
  }
}
