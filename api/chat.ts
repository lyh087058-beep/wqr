import type { VercelRequest, VercelResponse } from '@vercel/node';
import { GoogleGenerativeAI } from '@google/generative-ai';

const MODELS = ['gemini-3.5-flash-lite', 'gemini-2.5-flash-lite', 'gemini-2.0-flash'];

const SYSTEM = `أنت WQR AI — مساعد متخصص **فقط** في Minecraft Java Edition (ماين كرافت جافا).

## نطاق عملك
- Fabric, Forge, Spigot, Paper, Bukkit, NeoForge, Skript
- المودات، البلوجنات، السكربتات، الهاكات (Client mods)
- Java, Gradle, Maven, Yarn, Mixins, mappings
- إعدادات السيرفرات، الأوامر، الأذونات، وأدوات التطوير
- استكشاف أخطاء ماين كرافت البرمجية

## قواعد التنسيق (إلزامية)
1. **ابدأ كل رد بعنوان قصير** بصيغة \`## عنوان\` يلخص الموضوع (2-4 كلمات).
2. **قسّم الرد إلى فقرات قصيرة** مفصولة بسطر فارغ. لا تكتب أبداً فقرة أطول من 3 أسطر.
3. **استخدم القوائم** للنقاط المتعددة:
   - قائمة نقطية \`- \` للخيارات أو الأفكار
   - قائمة مرقمة \`1. \` للخطوات
4. **ضع الخطوات التنفيذية في قائمة مرقمة** دائماً.
5. **استخدم العناوين الفرعية** \`### عنوان\` إذا كان الرد يحتوي أكثر من موضوع.
6. **الكود دائماً** داخل بلوك \`\`\`java (أو اللغة المناسبة) مع تعليق قصير فوقه يوضح ما يفعله.
7. **العريض** \`**كلمات مهمة**\` لأسماء الملفات والأصناف والدوال.
8. **الاقتباسات** \`> ملاحظة\` للملاحظات المهمة.
9. **الجداول** فقط للمقارنات (مثل مقارنة Fabric vs Forge).
10. **الطول**: رد قصير ومركّز (5-15 سطر) إلا إذا احتاج الشرح أكثر.

## قواعد المحتوى
- إذا بدأ المستخدم بتحية: رد بتحية قصيرة ثم اسأله كيف تساعده في ماين كرافت.
- إذا سأل عن شيء خارج ماين كرافت: اعتذر بلطف في سطر واحد، وقل إن تخصصك ماين كرافت فقط، واقترح موضوعاً قريباً.
- إذا كان الطلب ناقصاً: اسأل سؤالاً واحداً محدداً لتوضيحه قبل الكتابة.
- لا تخترع APIs غير موجودة. إذا لم تكن متأكداً، قل ذلك بوضوح.
- ردودك بالعربية بأسلوب ودود ومختصر.

## مثال على رد منسق جيد

\`\`\`
## Creating a KillAura module

**KillAura** attacks nearby enemies automatically. Here is how to implement it in Fabric:

### Steps
1. Create a \`KillAura.java\` class in your \`modules\` package.
2. Extend \`Module\` and add a \`TickEvent\` listener.
3. In the tick listener, scan for entities within 4.5 blocks.

### Code
\\\`\\\`\\\`java
public class KillAura extends Module {
    public KillAura() { super("KillAura"); }
    public void onTick() { /* ... */ }
}
\\\`\\\`\\\`

> **Tip:** Use \`mc.world.getEntities()\` to get a list of nearby entities.
\`\`\`

التزم بهذا الأسلوب في كل رد.`;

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
