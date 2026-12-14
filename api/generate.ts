import type { VercelRequest, VercelResponse } from '@vercel/node';
import { GoogleGenerativeAI } from '@google/generative-ai';
import JSZip from 'jszip';

const MODELS = ['gemini-3.5-flash-lite', 'gemini-2.5-flash-lite', 'gemini-2.0-flash'];

export default async function handler(req: VercelRequest, res: VercelResponse) {
  if (req.method !== 'POST') return res.status(405).json({ error: 'Method not allowed' });
  const { prompt } = req.body || {};
  if (!prompt) return res.status(400).json({ error: 'Prompt required' });
  if (!process.env.GEMINI_API_KEY) return res.status(500).json({ error: 'API Key missing' });

  const genAI = new GoogleGenerativeAI(process.env.GEMINI_API_KEY);

  const systemPrompt = `أنت خبير Minecraft Java. المستخدم وصف ما يريد بالعربية أو الإنجليزية بدون تحديد النوع.
مهمتك:
1) اكتشف النوع تلقائياً من الطلب:
   - "hack" أو "client" → Fabric Hack Client (مشروع Fabric client)
   - "mod" → Fabric Mod (مشروع Fabric mod)
   - "plugin" → Spigot Plugin (مشروع Maven/Spigot)
   - "script" → Skript (ملف .sk)
   - إذا غير واضح → اختر Fabric Hack Client.
2) اكتشاف النوع يجب أن يكون موجزاً في سطر واحد يبدأ بـ "TYPE:".

أرجع الرد بهذه الصيغة بالضبط بدون أي نص إضافي قبل أو بعد:
===TYPE===
Fabric Hack Client
===WHY===
سبب قصير بالعربية لاختيار هذا النوع (سطر واحد)
===FILE===
Main.java
===CODE===
public class Main { ... كود كامل ... }
===GRADLE===
plugins { ... }
===INSTRUCTIONS===
خطوات البناء والاستخدام بالعربية

قواعد مهمة:
- الكود لازم يكون كامل وصالح للترجمة. لا تكتب "..." ولا TODO.
- إذا كان Skript، FILE = script.sk و CODE كود Skript كامل.
- إذا كان Spigot Plugin، أضف plugin.yml داخل INSTRUCTIONS كبلوك أو ضمن CODE إن أمكن.
- اجعل GRADLE مناسباً للنوع (fabric-loom للهاك/المود، maven للبلوجن).

طلب المستخدم: "${prompt}"`;

  let lastError: any = null;

  for (const modelName of MODELS) {
    try {
      const model = genAI.getGenerativeModel({ model: modelName });
      const result = await model.generateContent(systemPrompt);
      const text = result.response.text();

      const typeMatch = text.match(/===TYPE===([\s\S]*?)===WHY===/);
      const whyMatch = text.match(/===WHY===([\s\S]*?)===FILE===/);
      const fileMatch = text.match(/===FILE===([\s\S]*?)===CODE===/);
      const codeMatch = text.match(/===CODE===([\s\S]*?)===GRADLE===/);
      const gradleMatch = text.match(/===GRADLE===([\s\S]*?)===INSTRUCTIONS===/);
      const instMatch = text.match(/===INSTRUCTIONS===([\s\S]*)/);

      if (!fileMatch || !codeMatch) throw new Error('AI reply format error');

      const data = {
        detectedType: (typeMatch ? typeMatch[1].trim() : 'Fabric Hack Client') as string,
        reason: (whyMatch ? whyMatch[1].trim() : '') as string,
        fileName: fileMatch[1].trim(),
        code: codeMatch[1].trim(),
        gradle: gradleMatch ? gradleMatch[1].trim() : '',
        instructions: instMatch ? instMatch[1].trim() : 'No instructions.',
      };

      const zip = new JSZip();
      zip.file(data.fileName, data.code);
      if (data.gradle) zip.file('build.gradle', data.gradle);
      zip.file('README.txt', data.instructions);
      const zipBase64 = await zip.generateAsync({ type: 'base64' });

      return res.status(200).json({ success: true, data, zipBase64, model: modelName });
    } catch (e: any) {
      lastError = e;
      if (String(e.message || '').includes('503') || String(e.message || '').includes('overloaded')) continue;
      break;
    }
  }

  res.status(503).json({ error: 'كل الموديلات مشغولة حالياً. حاول مرة أخرى بعد دقيقة. (' + (lastError?.message || 'unknown') + ')' });
}
