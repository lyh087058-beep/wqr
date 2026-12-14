import type { VercelRequest, VercelResponse } from '@vercel/node';
import { GoogleGenerativeAI } from '@google/generative-ai';
import JSZip from 'jszip';

const MODELS = ['gemini-3.5-flash-lite', 'gemini-2.5-flash-lite', 'gemini-2.0-flash'];

export default async function handler(req: VercelRequest, res: VercelResponse) {
  if (req.method !== 'POST') return res.status(405).json({ error: 'Method not allowed' });
  const { prompt, type } = req.body || {};
  if (!prompt) return res.status(400).json({ error: 'Prompt required' });
  if (!process.env.GEMINI_API_KEY) return res.status(500).json({ error: 'API Key missing' });

  const genAI = new GoogleGenerativeAI(process.env.GEMINI_API_KEY);
  const systemPrompt = `You are an expert Minecraft Java developer. The user wants: "${prompt}" as a ${type}.
You MUST reply using EXACTLY this format with these delimiters, no extra text before or after:
===FILE===
Main.java
===CODE===
public class Main { ... (full java code here) ... }
===GRADLE===
plugins { id 'fabric-loom' version '1.6-SNAPSHOT' ... }
===INSTRUCTIONS===
خطوات البناء والاستخدام بالعربية`;

  let lastError: any = null;

  for (const modelName of MODELS) {
    try {
      const model = genAI.getGenerativeModel({ model: modelName });
      const result = await model.generateContent(systemPrompt);
      const text = result.response.text();

      const fileMatch = text.match(/===FILE===([\s\S]*?)===CODE===/);
      const codeMatch = text.match(/===CODE===([\s\S]*?)===GRADLE===/);
      const gradleMatch = text.match(/===GRADLE===([\s\S]*?)===INSTRUCTIONS===/);
      const instMatch = text.match(/===INSTRUCTIONS===([\s\S]*)/);

      if (!fileMatch || !codeMatch) throw new Error('AI reply format error');

      const data = {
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
      // إذا كان الخطأ 503، جرّب الموديل التالي
      if (String(e.message || '').includes('503') || String(e.message || '').includes('overloaded')) {
        continue;
      }
      // غير ذلك، أوقف فوراً
      break;
    }
  }

  res.status(503).json({
    error: 'كل الموديلات مشغولة حالياً. حاول مرة أخرى بعد دقيقة. (' + (lastError?.message || 'unknown') + ')',
  });
}
