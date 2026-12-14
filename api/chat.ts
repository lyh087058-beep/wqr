import type { VercelRequest, VercelResponse } from '@vercel/node';
import { GoogleGenerativeAI } from '@google/generative-ai';

export default async function handler(req: VercelRequest, res: VercelResponse) {
  if (req.method !== 'POST') return res.status(405).json({ error: 'Method not allowed' });
  const { message, sessionId } = req.body;
  if (!message) return res.status(400).json({ error: 'Message required' });
  if (!process.env.GEMINI_API_KEY) return res.status(500).json({ error: 'API Key missing' });

  try {
    const genAI = new GoogleGenerativeAI(process.env.GEMINI_API_KEY);
    const model = genAI.getGenerativeModel({ 
      model: "gemini-3.5-flash-lite", 
      systemInstruction: "أنت مساعد ذكي متخصص في ماين كرافت جافا والهاكات. ردودك مفيدة بالعربية." 
    });
    
    // ملاحظة: Vercel لا يحتفظ بالذاكرة بين الطلبات، لذا لن نتذكر السياق هنا
    // سنرسل التاريخ كاملاً من الواجهة إذا أردت لاحقاً
    const result = await model.generateContent(message);
    res.status(200).json({ success: true, reply: result.response.text() });
  } catch (error: any) {
    res.status(500).json({ error: error.message });
  }
}
