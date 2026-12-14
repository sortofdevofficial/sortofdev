export default async function handler(req, res) {
  const target = (process.env.BOT_TELEMETRY_URL || '').trim().replace(/\/+$/, '');
  if (!target) {
    return res.status(503).json({ ok: false, error: 'Set BOT_TELEMETRY_URL in environment variables' });
  }

  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), 4500);
  try {
    const upstream = await fetch(target, { cache: 'no-store', signal: ctrl.signal });
    const data = await upstream.json().catch(() => null);
    if (!upstream.ok || !data?.ok) {
      return res.status(502).json({ ok: false });
    }
    res.setHeader('Cache-Control', 'no-store');
    return res.status(200).json(data);
  } catch {
    return res.status(502).json({ ok: false });
  } finally {
    clearTimeout(timer);
  }
}