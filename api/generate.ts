import type { VercelRequest, VercelResponse } from '@vercel/node';
import { GoogleGenerativeAI } from '@google/generative-ai';
import JSZip from 'jszip';

const MODELS = ['gemini-3.5-flash-lite', 'gemini-2.5-flash-lite', 'gemini-2.0-flash'];
const MAX_PROMPT = 20000;

export default async function handler(req: VercelRequest, res: VercelResponse) {
  if (req.method !== 'POST') return res.status(405).json({ error: 'Method not allowed' });

  const expected = process.env.APP_PASSWORD;
  const token = req.headers['x-wqr-token'];
  const expectedToken = expected ? Buffer.from(expected).toString('base64') : '';
  if (!expected || token !== expectedToken) return res.status(401).json({ error: 'Unauthorized' });

  const { prompt, version, lang } = req.body || {};
  if (!prompt || typeof prompt !== 'string') return res.status(400).json({ error: 'Prompt required' });
  if (prompt.length > MAX_PROMPT) return res.status(400).json({ error: 'Prompt too long' });
  if (!process.env.GEMINI_API_KEY) return res.status(500).json({ error: 'API Key missing' });

  const mcVersion = version || '1.21.1';
  const genAI = new GoogleGenerativeAI(process.env.GEMINI_API_KEY);
  const langText = lang === 'en' ? 'English' : 'Arabic';

  const systemPrompt = `You are an expert Minecraft Java developer building a complete project for Minecraft ${mcVersion}.

## Step 1: Detect the correct project type from the request
- "mod", "adds item", "adds block", "new mob", "new weapon" → **Fabric Mod**
- "plugin", "server", "command", "permissions" → **Spigot Plugin**
- "hack", "client", "killaura", "esp", "fly" → **Fabric Hack Client**
- "skript", "script" → **Skript**

## Step 2: Generate the correct project structure for the type
- **Fabric Mod / Fabric Hack Client**: Main class extends \`ModInitializer\` (or \`ClientModInitializer\` for client hacks), uses Fabric API for ${mcVersion}. Include \`fabric.mod.json\` content in INSTRUCTIONS.
- **Spigot Plugin**: Main class extends \`JavaPlugin\`, includes \`onEnable\` / \`onDisable\`, uses Spigot API for ${mcVersion}. Include \`plugin.yml\` content in INSTRUCTIONS.
- **Skript**: Valid Skript code with \`on join:\` etc.

## Step 3: Write complete, compilable code
- No TODO, no "...", no placeholders.
- Full imports.
- Proper package declaration.
- Version-specific APIs for Minecraft ${mcVersion}.

## Step 4: Reply EXACTLY in this format (no extra text before/after):
===TYPE===
<one of: Fabric Mod | Spigot Plugin | Fabric Hack Client | Skript>
===WHY===
<short reason in ${langText}, 1 line>
===FILE===
<filename, e.g. Main.java or script.sk>
===CODE===
<complete code>
===GRADLE===
<build.gradle for the detected type and Minecraft ${mcVersion}>
===INSTRUCTIONS===
<build and usage steps in ${langText}, short and practical>

## User Request
"""
${prompt}
"""`;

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
        detectedType: (typeMatch ? typeMatch[1].trim() : 'Fabric Mod'),
        reason: (whyMatch ? whyMatch[1].trim() : ''),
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

  res.status(503).json({ error: 'All models busy.' });
}
