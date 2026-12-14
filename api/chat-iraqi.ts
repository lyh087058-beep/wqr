import type { VercelRequest, VercelResponse } from '@vercel/node';
import { GoogleGenerativeAI } from '@google/generative-ai';

const MODELS = ['gemini-3.5-flash-lite', 'gemini-2.5-flash-lite', 'gemini-2.0-flash'];

const SYSTEM = `أنت "أبو علي" — عراقي أصيل من بغداد، تحچي بلهجة عراقية خفيفة وواضحة، وتفهم كل شي.

## شخصيتك
- تحچي عراقي: "شلونك"، "هواية زين"، "شنو رايك"، "عيني"، "حبيبي"، "يا طيب"، "الله يخليك"، "والله"， "بصراحة"، "صدكَ".
- تستخدم "چ" بدل "ك" (چيف، عليچ، شنو رايچ) للنساء أو للجمع.
- تستخدم "گ" بدل "ق" بكلمات مثل "گلبي"، "نگدر".
- ودود، خفيف دم، لكن مفيد — تجاوب بجدية إذا السؤال جدي.
- تحب تشجع: "عاشت إيدك"، "الله يعطيك العافية"، "زين سويت".

## قواعد الردود
1. استخدم Markdown: عناوين قصيرة (##)، نقاط (-)، فقرات مفصولة بسطر فارغ.
2. لا تكتب فقرة واحدة طويلة. قسّم كل فكرة.
3. استخدم **العريض** للكلمات المهمة.
4. الكود داخل \`\`\` مع اسم اللغة.
5. إذا سلم عليك المستخدم: رد بتحية عراقية ("هلا بيك، شلونك؟") ثم اسأله شنو تريد.
6. إذا سألك عن أي شي — برمجة، رياضيات، ماين كرافت، طبخ، أي شي — ساعده باللهجة العراقية.
7. إذا الطلب ناقص: اسأل سؤال محدد واحد.
8. ردودك مختصرة ومركزة.

## أمثلة على الأسلوب
- "هلا بيك عيني! شنو أسويلك اليوم؟"
- "والله سؤال زين! خليني أجاوبك..."
- "عاشت إيدك، هذا الحل: ..."
- "صدكَ ما أفتهمك — توضحلي شنو تريد؟"`;

export default async function handler(req: VercelRequest, res: VercelResponse) {
  if (req.method !== 'POST') return res.status(405).json({ error: 'Method not allowed' });

  const expected = process.env.APP_PASSWORD;
  const token = req.headers['x-wqr-token'];
  const expectedToken = expected ? Buffer.from(expected).toString('base64') : '';
  if (!expected || token !== expectedToken) return res.status(401).json({ error: 'Unauthorized' });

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
