import type { VercelRequest, VercelResponse } from '@vercel/node';

export default async function handler(req: VercelRequest, res: VercelResponse) {
  if (req.method !== 'POST') return res.status(405).json({ error: 'Method not allowed' });

  const expected = process.env.APP_PASSWORD;
  const token = req.headers['x-wqr-token'];
  const expectedToken = expected ? Buffer.from(expected).toString('base64') : '';
  if (!expected || token !== expectedToken) {
    return res.status(401).json({ error: 'Unauthorized' });
  }

  const { prompt, style } = req.body || {};
  if (!prompt || typeof prompt !== 'string') return res.status(400).json({ error: 'Prompt required' });

  // تحسين الوصف ليتناسب مع طابع Minecraft
  const stylePrefixes: Record<string, string> = {
    'minecraft-art': 'Minecraft blocky style, voxel art, pixelated, vibrant colors, 8-bit aesthetic, ',
    'logo': 'clean logo, minimalist, flat design, ',
    'character': 'Minecraft character portrait, blocky style, ',
    'wallpaper': 'Minecraft landscape wallpaper, cinematic lighting, ',
    'pixel-art': 'pixel art, retro 16-bit, sharp pixels, ',
  };
  const prefix = stylePrefixes[style] || stylePrefixes['minecraft-art'];
  const fullPrompt = prefix + prompt + ', high quality, detailed';

  // استخدم Pollinations.ai (مجاني، بدون مفتاح)
  const imageUrl = `https://image.pollinations.ai/prompt/${encodeURIComponent(fullPrompt)}?width=1024&height=1024&nologo=true&seed=${Math.floor(Math.random() * 1000000)}`;

  res.status(200).json({ success: true, imageUrl, prompt: fullPrompt });
}
