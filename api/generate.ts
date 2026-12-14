import type { VercelRequest, VercelResponse } from '@vercel/node';
import { GoogleGenerativeAI } from '@google/generative-ai';
import JSZip from 'jszip';

const MODELS = ['gemini-3.5-flash-lite', 'gemini-2.5-flash-lite', 'gemini-2.0-flash'];

export default async function handler(req: VercelRequest, res: VercelResponse) {
  if (req.method !== 'POST') return res.status(405).json({ error: 'Method not allowed' });
  const { prompt, version } = req.body || {};
  if (!prompt) return res.status(400).json({ error: 'Prompt required' });
  if (!process.env.GEMINI_API_KEY) return res.status(500).json({ error: 'API Key missing' });

  const mcVersion = version || '1.21.1';
  const genAI = new GoogleGenerativeAI(process.env.GEMINI_API_KEY);

  const systemPrompt = `أنت خبير Minecraft Java. المستخدم وصف ما يريد بالعربية أو الإنجليزية بدون تحديد النوع.
الإصدار المستهدف من ماين كرافت: ${mcVersion}
مهمتك:
1) اكتشف النوع تلقائياً من الطلب:
   - "hack" أو "client" → Fabric Hack Client
   - "mod" → Fabric Mod
   - "plugin" → Spigot Plugin
   - "script" → Skript
   - غير واضح → Fabric Hack Client
2) اجعل الكود متوافقاً مع إصدار Minecraft ${mcVersion} (استخدم APIs وmappings المناسبة إن أمكن).
3) في GRADLE، استخدم الإصدار ${mcVersion} (spigot-api أو minecraft/yarn حسب النوع) إذا كنت تعرف الصيغة الصحيحة، وإلا اترك القالب الافتراضي.

أرجع الرد بهذه الصيغة بالضبط بدون أي نص إضافي قبل أو بعد:
===TYPE===
Fabric Hack Client
===WHY===
سبب قصير بالعربية (سطر واحد)
===FILE===
Main.java
===CODE===
public class Main { ... كود كامل ... }
===GRADLE===
plugins { ... }
===INSTRUCTIONS===
خطوات البناء والاستخدام بالعربية

قواعد:
- الكود كامل وصالح للترجمة. لا "..." ولا TODO.
- Skript: FILE = script.sk، CODE = كود Skript كامل.
- Spigot: أضف plugin.yml ضمن INSTRUCTIONS.
- اجعل GRADLE مناسباً للنوع والإصدار ${mcVersion}.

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
        version: mcVersion,
      };

      const zip = new JSZip();
      zip.file(data.fileName, data.code);
      if (data.gradle) zip.file('build.gradle', data.gradle);
      zip.file('README.txt', data.instructions);
      zip.file('version.txt', `Minecraft ${mcVersion}`);
      const zipBase64 = await zip.generateAsync({ type: 'base64' });

      return res.status(200).json({ success: true, data, zipBase64, model: modelName });
    } catch (e: any) {
      lastError = e;
      if (String(e.message || '').includes('503') || String(e.message || '').includes('overloaded')) continue;
      break;
    }
  }

  res.status(503).json({ error: 'كل الموديلات مشغولة. حاول مرة أخرى بعد دقيقة. (' + (lastError?.message || 'unknown') + ')' });
}
