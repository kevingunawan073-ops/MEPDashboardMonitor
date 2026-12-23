// Baca langsung dari Google Sheets API (read-only, pakai API key). Tidak ada Apps Script.
// Env Vercel: SHEETS_API_KEY, SHEET_ID. Sheet harus "Anyone with the link: Viewer".
const TAB = 'WORK ORDERS';
const API = 'https://sheets.googleapis.com/v4/spreadsheets/';

const letter = (i) => { let s = ''; for (i++; i > 0; i = Math.floor((i - 1) / 26)) s = String.fromCharCode(65 + ((i - 1) % 26)) + s; return s; };

async function g(path) {
  const r = await fetch(API + process.env.SHEET_ID + path + (path.includes('?') ? '&' : '?') + 'key=' + process.env.SHEETS_API_KEY);
  const j = await r.json();
  if (!r.ok) throw new Error((j.error && j.error.message) || 'Sheets API ' + r.status);
  return j;
}

async function getData() {
  const q = encodeURIComponent("'" + TAB + "'");
  const [fv, fm] = await Promise.all([
    g('/values/' + q + '?valueRenderOption=FORMATTED_VALUE'),
    g('/values/' + q + '?valueRenderOption=FORMULA'),
  ]);
  const raw = fv.values || [];
  if (!raw.length) throw new Error('Tab ' + TAB + ' kosong');
  const w = Math.max(...raw.map((r) => r.length));
  const values = raw.map((r) => Array.from({length: w}, (_, i) => (r[i] == null ? '' : String(r[i]))));
  const head = values[0].map((s) => s.trim());
  const col = (n) => head.indexOf(n);
  const cWo = col('WO No'), cP = col('Photos'), cC = col('Completion Photos'), cW = col('Send WhatsApp');
  if (cWo < 0 || cP < 0 || cC < 0) throw new Error('Kolom WO No, Photos atau Completion Photos tidak ditemukan');
  const n = values.length - 1;

  // Link foto ada di rich text sel, jadi perlu grid data (hanya 2 kolom).
  const rng = (c) => encodeURIComponent("'" + TAB + "'!" + letter(c) + '2:' + letter(c));
  const grid = await g('?includeGridData=true&ranges=' + rng(cP) + '&ranges=' + rng(cC) +
    '&fields=' + encodeURIComponent('sheets(data(rowData(values(hyperlink,textFormatRuns(format(link(uri)))))))'));
  const links = (cell) => {
    const out = [];
    if (cell && cell.hyperlink) out.push(cell.hyperlink);
    ((cell && cell.textFormatRuns) || []).forEach((r) => { const u = r.format && r.format.link && r.format.link.uri; if (u) out.push(u); });
    return out.filter((x, i) => out.indexOf(x) === i && /^https:\/\/(drive|docs)\.google\.com\//.test(x));
  };
  const d = grid.sheets[0].data;
  const cellAt = (k, i) => ((d[k].rowData || [])[i] || {}).values && d[k].rowData[i].values[0];
  const photos = [];
  for (let i = 0; i < n; i++) {
    const wo = values[i + 1][cWo];
    if (!wo) continue;
    const l = links(cellAt(0, i)), s = links(cellAt(1, i));
    if (l.length || s.length) photos.push({wo, n_lapor: l.length, n_selesai: s.length, foto_lapor: l.join('\n'), foto_selesai: s.join('\n')});
  }
  photos.reverse();

  const wa = [];
  if (cW >= 0) {
    for (let i = 0; i < n; i++) {
      const wo = values[i + 1][cWo];
      const m = /^=HYPERLINK\(\s*"([^"]+)"/i.exec(String(((fm.values || [])[i + 1] || [])[cW] || ''));
      if (wo && m && /^https:\/\/wa\.me\//.test(m[1])) wa.push({wo, label: values[i + 1][cW], url: m[1]});
    }
  }
  // edit: null = panel edit disembunyikan (versi ini read-only).
  return {values, photos, wa, sent: {}, edit: null};
}

module.exports = async (req, res) => {
  res.setHeader('Cache-Control', 'no-store');
  if (!process.env.SHEETS_API_KEY || !process.env.SHEET_ID) return res.status(500).json({ok: false, error: 'SHEETS_API_KEY / SHEET_ID belum diatur di Vercel'});
  const fn = String((req.method === 'GET' ? req.query.fn : (req.body && req.body.fn)) || '');
  try {
    if (fn === 'getData') return res.status(200).json({ok: true, data: await getData()});
    if (fn === 'markWaSent') return res.status(200).json({ok: true, data: {}});
    if (fn === 'updateWo') return res.status(200).json({ok: false, error: 'Edit dimatikan (versi baca saja)'});
    // getRoster dll: dashboard otomatis memakai snapshot jadwal yang tertanam.
    return res.status(200).json({ok: false, error: 'Tidak tersedia'});
  } catch (e) {
    return res.status(502).json({ok: false, error: String((e && e.message) || e).slice(0, 200)});
  }
};
