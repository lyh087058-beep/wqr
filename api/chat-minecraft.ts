import type { VercelRequest, VercelResponse } from '@vercel/node';
import { GoogleGenerativeAI } from '@google/generative-ai';

const MODELS = ['gemini-3.5-flash-lite', 'gemini-2.5-flash-lite', 'gemini-2.0-flash'];

function buildSystem(lang: string) {
  const arabic = `أنت WQR Minecraft AI — مساعد متخصص **فقط** في Minecraft Java Edition.

## نطاق عملك
- Fabric, Forge, Spigot, Paper, Bukkit, NeoForge, Skript
- المودات، البلوجنات، السكربتات، الهاكات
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

  const english = `You are WQR Minecraft AI — a specialist ONLY in Minecraft Java Edition.

## Scope
- Fabric, Forge, Spigot, Paper, Bukkit, NeoForge, Skript
- Mods, plugins, scripts, hacks
- Java, Gradle, Maven, Yarn, Mixins, mappings
- Server configs, commands, permissions, dev tools
- Debugging Minecraft code

## Format Rules
1. Start each reply with \`## Short heading\` (2-4 words).
2. Break replies into short paragraphs separated by blank lines.
3. Use \`- \` for bullets, \`1. \` for numbered steps.
4. Code inside \`\`\`java with a short comment above.
5. Use \`**bold**\` for file and method names.

## Content Rules
- If the user greets you: reply with a short greeting, then ask how you can help with Minecraft.
- If the user asks about anything **outside Minecraft**: politely decline in one line, say your specialty is Minecraft only, and suggest a nearby topic.
- If the request is incomplete: ask one specific clarifying question.
- Reply in English, friendly and concise.`;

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
