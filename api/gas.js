// Proxy ke Apps Script web app. URL-nya di environment variable GAS_URL (bukan di kode).
const READ = ['getData', 'getRoster'];
const WRITE = ['markWaSent', 'updateWo'];

module.exports = async (req, res) => {
  res.setHeader('Cache-Control', 'no-store');
  const base = process.env.GAS_URL;
  if (!base) return res.status(500).json({ok: false, error: 'GAS_URL belum diatur di Vercel'});
  try {
    let r;
    if (req.method === 'GET') {
      const fn = String(req.query.fn || '');
      if (!READ.includes(fn)) return res.status(400).json({ok: false, error: 'Fungsi tidak diizinkan'});
      const u = new URL(base);
      u.searchParams.set('fn', fn);
      u.searchParams.set('args', String(req.query.args || '[]').slice(0, 2000));
      r = await fetch(u, {redirect: 'follow'});
    } else if (req.method === 'POST') {
      const b = typeof req.body === 'string' ? JSON.parse(req.body || '{}') : (req.body || {});
      if (!WRITE.includes(String(b.fn))) return res.status(400).json({ok: false, error: 'Fungsi tidak diizinkan'});
      const body = JSON.stringify({fn: b.fn, args: b.args, pin: b.pin});
      if (body.length > 20000) return res.status(413).json({ok: false, error: 'Terlalu besar'});
      r = await fetch(base, {method: 'POST', headers: {'Content-Type': 'text/plain;charset=utf-8'}, body, redirect: 'follow'});
    } else {
      return res.status(405).json({ok: false, error: 'Method tidak didukung'});
    }
    const t = await r.text();
    let j;
    try { j = JSON.parse(t); } catch (e) { return res.status(502).json({ok: false, error: 'Apps Script tidak mengembalikan JSON. Cek akses deployment: harus "Anyone".'}); }
    return res.status(200).json(j);
  } catch (e) {
    return res.status(502).json({ok: false, error: 'Gagal menghubungi Apps Script'});
  }
};
