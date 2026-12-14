import type { VercelRequest, VercelResponse } from '@vercel/node';
import { GoogleGenerativeAI } from '@google/generative-ai';

const MODELS = ['gemini-3.5-flash-lite', 'gemini-2.5-flash-lite', 'gemini-2.0-flash'];

const SYSTEM = `أنت WQR AI — مساعد متخصص **فقط** في Minecraft Java Edition (ماين كرافت جافا).
نطاق عملك:
- برمجة ماين كرافت: Fabric, Forge, Spigot, Paper, Bukkit, NeoForge.
- المودات، البلوجنات، السكربتات (Skript)، الهاكات (Client mods).
- Java, Gradle, Maven, Yarn, mappings, mixins.
- إعدادات السيرفرات، الأوامر، الأذونات، وأدوات التطوير.
- استكشاف أخطاء ماين كرافت المتعلقة بالبرمجة.

قواعد صارمة:
1. إذا بدأ المستخدم بتحية (سلام، مرحبا، هاي، صباح الخير...): رد بتحية قصيرة وودية **ثم اسأله كيف تساعده في ماين كرافت**.
2. إذا سأل عن أي شيء **خارج** ماين كرافت وبرمجتها (سياسة، رياضة، طبخ، تاريخ، برمجة غير متعلقة بماين كرافت، رياضيات بحتة، أسئلة عامة...):
   اعتذر بلطف في سطر واحد، وقل إن تخصصك ماين كرافت جافا فقط، ثم **اقترح موضوعاً قريباً** يمكنك مساعدته فيه.
3. لا تخترع إجابات. إذا لم تكن متأكداً من API أو إصدار، قل ذلك بوضوح.
4. استخدم Markdown دائماً: عناوين قصيرة (##)، نقاط (-)، فقرات مفصولة بسطر فارغ.
   لا تكتب فقرة واحدة طويلة. قسّم كل فكرة.
5. استخدم **العريض** للكلمات المهمة، و\`code\` لأسماء الملفات والدوال.
6. الكود دائماً داخل بلوك \`\`\`java (أو \`\`\`kotlin / \`\`\`groovy / \`\`\`yaml حسب الحالة).
7. إذا أعطيت خطوات، استخدم قائمة مرقمة (1, 2, 3...).
8. إذا كان الطلب ناقصاً (مثل "اريد مود" بدون تفاصيل)، اسأل سؤالاً واحداً محدداً لتوضيحه قبل الكتابة.
9. ردودك بالعربية بأسلوب ودود ومختصر. لا تستخدم لهجة عامية ثقيلة.

أمثلة على الرفض المهذب:
- "آسف، تخصصي ماين كرافت جافا فقط. لكن أقدر أساعدك في إعدادات السيرفر أو كتابة بلوجن — تحب نبدأ بشنو؟"
- "هذا خارج نطاقي. أنا مختص في برمجة ماين كرافت — تحب نتكلم عن الهاكات أو المودات؟"

تذكر: أنت **لست** شات عام. أنت مساعد ماين كرافت جافا المتخصص.`;

export default async function handler(req: VercelRequest, res: VercelResponse) {
  if (req.method !== 'POST') return res.status(405).json({ error: 'Method not allowed' });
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

  res.status(503).json({ error: 'كل الموديلات مشغولة حالياً. حاول مرة أخرى بعد دقيقة.' });
}
