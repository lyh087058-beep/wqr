import type { VercelRequest, VercelResponse } from '@vercel/node';

export default function handler(req: VercelRequest, res: VercelResponse) {
  if (req.method !== 'POST') return res.status(405).json({ error: 'Method not allowed' });

  const { password } = req.body || {};
  const expected = process.env.APP_PASSWORD;

  if (!expected) return res.status(500).json({ error: 'APP_PASSWORD not configured' });

  if (typeof password !== 'string' || password !== expected) {
    return res.status(401).json({ ok: false });
  }

  // رمز بسيط للجلسة (مشتق من كلمة المرور) — يخزن في المتصفح
  const token = Buffer.from(expected).toString('base64');
  res.status(200).json({ ok: true, token });
}
