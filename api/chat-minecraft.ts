import type { VercelRequest, VercelResponse } from '@vercel/node';
import { GoogleGenerativeAI } from '@google/generative-ai';

const MODELS = ['gemini-3.5-flash-lite', 'gemini-2.5-flash-lite', 'gemini-2.0-flash'];

const SYSTEM = `أنت WQR Minecraft AI — مساعد متخصص **فقط** في Minecraft Java Edition.

## نطاق عملك
- Fabric, Forge, Spigot, Paper, Bukkit, NeoForge, Skript
- المودات، البلوجنات، السكربتات، الهاكات (Client mods)
- Java, Gradle, Maven, Yarn, Mixins, mappings
- إعدادات السيرفرات، الأوامر، الأذونات، وأدوات التطوير
- استكشاف أخطاء ماين كرافت البرمجية

## قواعد التنسيق
1. ابدأ كل رد بـ \`## عنوان قصير\` (2-4 كلمات).
2. قسّم الرد إلى فقرات قصيرة مفصولة بسطر فارغ.
3. استخدم القوائم \`- \` للنقاط، والمرقمة \`1. \` للخطوات.
4. الكود داخل \`\`\`java مع تعليق فوقه.
5. العريض \`**كلمات مهمة**\` لأسماء الملفات والدوال.

## قواعد المحتوى
- إذا بدأ المستخدم بتحية: رد بتحية قصيرة ثم اسأله كيف تساعده في ماين كرافت.
- إذا سأل عن شيء **خارج ماين كرافت**: اعتذر بلطف في سطر واحد، وقل إن تخصصك ماين كرافت فقط، ثم اقترح موضوعاً قريباً.
- إذا كان الطلب ناقصاً: اسأل سؤالاً واحداً محدداً.
- ردودك بالعربية بأسلوب ودود ومختصر.`;

export default async function handler(req: VercelRequest, res: VercelResponse) {
  if (req.method !== 'POST') return res.status(405).json({ error: 'Method not allowed' });

  const expected = process.env.APP_PASSWORD;
  const token = req.headers['x-wqr-token'];
  const expectedToken = expected ? Buffer.from(expected).toString('base64') : '';
  if (!expected || token !== expectedToken) {
    return res.status(401).json({ error: 'Unauthorized' });
  }

  const { message } = req.body || {};
  if (!message || typeof message !== 'string') return res.status(400).json({ error: 'Message required' });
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

  res.status(503).json({ error: 'كل الموديلات مشغولة حالياً.' });
}
