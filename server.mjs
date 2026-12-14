import express from 'express';
import cors from 'cors';
import dotenv from 'dotenv';
import { GoogleGenerativeAI } from '@google/generative-ai';
import JSZip from 'jszip';

dotenv.config();
const app = express();
app.use(cors());
app.use(express.json());

const genAI = new GoogleGenerativeAI(process.env.GEMINI_API_KEY || '');
const chatSessions = {};

app.get('/api/health', (req, res) => {
  res.json({ hasApiKey: !!process.env.GEMINI_API_KEY && process.env.GEMINI_API_KEY !== 'ضع_مفتاحك_هنا' });
});

app.post('/api/generate', async (req, res) => {
  const { prompt, type } = req.body;
  if (!prompt) return res.status(400).json({ error: 'Prompt required' });
  if (!process.env.GEMINI_API_KEY) return res.status(500).json({ error: 'API Key missing' });

  try {
    const model = genAI.getGenerativeModel({ model: "gemini-3.5-flash-lite" });
    
    // سر التغيير: نطلب من الذكاء الاصطناعي استخدام فواصل بسيطة بدل JSON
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

    const result = await model.generateContent(systemPrompt);
    const text = result.response.text();

    // تقسيم الرد بناءً على الفواصل
    const fileMatch = text.match(/===FILE===([\s\S]*?)===CODE===/);
    const codeMatch = text.match(/===CODE===([\s\S]*?)===GRADLE===/);
    const gradleMatch = text.match(/===GRADLE===([\s\S]*?)===INSTRUCTIONS===/);
    const instMatch = text.match(/===INSTRUCTIONS===([\s\S]*)/);

    if (!fileMatch || !codeMatch) {
      throw new Error("AI did not reply in the expected format. Try again with a simpler prompt.");
    }

    const data = {
      fileName: fileMatch[1].trim(),
      code: codeMatch[1].trim(),
      gradle: gradleMatch ? gradleMatch[1].trim() : '',
      instructions: instMatch ? instMatch[1].trim() : 'No instructions.'
    };

    const zip = new JSZip();
    zip.file(data.fileName, data.code);
    if (data.gradle) zip.file('build.gradle', data.gradle);
    zip.file('README.txt', data.instructions);
    const zipBase64 = await zip.generateAsync({ type: 'base64' });

    res.json({ success: true, data, zipBase64 });
  } catch (error) {
    console.error(error);
    res.status(500).json({ error: error.message || 'Failed to generate code.' });
  }
});

// مسار الدردشة
app.post('/api/chat', async (req, res) => {
  const { message, sessionId } = req.body;
  if (!message) return res.status(400).json({ error: 'Message required' });
  if (!process.env.GEMINI_API_KEY) return res.status(500).json({ error: 'API Key missing' });

  try {
    const model = genAI.getGenerativeModel({ model: "gemini-3.5-flash-lite", systemInstruction: "أنت مساعد ذكي متخصص في ماين كرافت جافا والهاكات. ردودك مفيدة بالعربية." });
    if (!chatSessions[sessionId]) chatSessions[sessionId] = model.startChat({ history: [] });
    const result = await chatSessions[sessionId].sendMessage(message);
    res.json({ success: true, reply: result.response.text() });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
});

app.listen(3001, () => console.log(`Backend running on http://localhost:3001`));
