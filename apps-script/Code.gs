// Menunjuk ke sheet asli MEP Work Order Dashboard. Fitur edit (updateWo) menulis ke sheet ini
const SHEET_ID = '10OUAwobK1jmQlqoUtYyh-37y9qf-naQAm3ils0mJWDc';
const TAB = 'WORK ORDERS';

function doGet(e) {
  // Mode API (dipakai versi Vercel): ?fn=getData atau getRoster. Tanpa fn = halaman HTML seperti biasa.
  const fn = e && e.parameter && e.parameter.fn;
  if (fn) {
    let args = [];
    try { args = JSON.parse(e.parameter.args || '[]'); } catch (err) { return json_({ok: false, error: 'args tidak valid'}); }
    return api_(fn, args, ['getData', 'getRoster'], '');
  }
  // Nama file HTML boleh "Index" atau "index" (Apps Script membedakan huruf besar/kecil).
  let page = null;
  for (const name of ['Index', 'index']) {
    try { page = HtmlService.createHtmlOutputFromFile(name); break; } catch (err) { /* coba nama berikutnya */ }
  }
  if (!page) throw new Error('File HTML bernama Index tidak ditemukan di project ini');
  return page.setTitle('Monitoring MEP').addMetaTag('viewport', 'width=device-width, initial-scale=1');
}

// Tulis lewat API (versi Vercel): body JSON {fn, args, pin}. updateWo wajib PIN yang sama dengan Script Property EDIT_PIN.
// Kalau EDIT_PIN belum diisi, updateWo ditolak.
function doPost(e) {
  let b = {};
  try { b = JSON.parse(e.postData.contents || '{}'); } catch (err) { return json_({ok: false, error: 'Body tidak valid'}); }
  return api_(String(b.fn || ''), Array.isArray(b.args) ? b.args : [], ['markWaSent', 'updateWo'], String(b.pin || ''));
}

function json_(o) { return ContentService.createTextOutput(JSON.stringify(o)).setMimeType(ContentService.MimeType.JSON); }

function api_(fn, args, allowed, pin) {
  if (allowed.indexOf(fn) < 0) return json_({ok: false, error: 'Fungsi tidak diizinkan'});
  try {
    if (fn === 'updateWo') {
      const want = PropertiesService.getScriptProperties().getProperty('EDIT_PIN') || '';
      if (!want) return json_({ok: false, error: 'PIN edit belum diatur di Script Properties (EDIT_PIN)'});
      if (pin !== want) return json_({ok: false, error: 'PIN salah'});
    }
    const f = {getData: getData, getRoster: getRoster, markWaSent: markWaSent, updateWo: updateWo}[fn];
    return json_({ok: true, data: f.apply(null, args)});
  } catch (err) {
    return json_({ok: false, error: String(err && err.message || err)});
  }
}

function getData() {
  const sh = SpreadsheetApp.openById(SHEET_ID).getSheetByName(TAB);
  if (!sh) throw new Error('Tab ' + TAB + ' tidak ditemukan');
  const lastRow = sh.getLastRow(), lastCol = sh.getLastColumn();
  const values = sh.getRange(1, 1, lastRow, lastCol).getDisplayValues();
  const head = values[0].map((s) => String(s).trim());
  const col = (name) => head.indexOf(name) + 1;
  const cWo = col('WO No'), cP = col('Photos'), cC = col('Completion Photos');
  if (!cWo || !cP || !cC) throw new Error('Kolom WO No, Photos atau Completion Photos tidak ditemukan');
  const n = lastRow - 1;
  const rich = (c) => (n > 0 ? sh.getRange(2, c, n, 1).getRichTextValues() : []);
  const links = (cell) => {
    const out = [];
    const u = cell.getLinkUrl();
    if (u) out.push(u);
    cell.getRuns().forEach((r) => { const x = r.getLinkUrl(); if (x) out.push(x); });
    return out.filter((x, i) => out.indexOf(x) === i && /^https:\/\/(drive|docs)\.google\.com\//.test(x));
  };
  const P = rich(cP), C = rich(cC), photos = [];
  for (let i = 0; i < n; i++) {
    const wo = values[i + 1][cWo - 1];
    if (!wo) continue;
    const l = links(P[i][0]), s = links(C[i][0]);
    if (l.length || s.length) photos.push({wo: wo, n_lapor: l.length, n_selesai: s.length, foto_lapor: l.join('\n'), foto_selesai: s.join('\n')});
  }
  photos.reverse();
  // Link tombol "Send WhatsApp" (rumus HYPERLINK di kolom Send WhatsApp). Hanya dibaca, tidak ada pesan yang dikirim.
  const cW = col('Send WhatsApp'), wa = [];
  if (cW && n > 0) {
    const F = sh.getRange(2, cW, n, 1).getFormulas();
    for (let i = 0; i < n; i++) {
      const wo = values[i + 1][cWo - 1];
      const m = /^=HYPERLINK\(\s*"([^"]+)"/i.exec(String(F[i][0] || ''));
      if (wo && m && /^https:\/\/wa\.me\//.test(m[1])) wa.push({wo: wo, label: values[i + 1][cW - 1], url: m[1]});
    }
  }
  let sent = {};
  try { sent = JSON.parse(PropertiesService.getScriptProperties().getProperty('WA_SENT') || '{}'); } catch (e) { sent = {}; }
  const uniq = (name) => { const k = head.indexOf(name); const o = []; values.slice(1).forEach((r) => { const v = String(r[k] || '').trim(); if (v && o.indexOf(v) < 0) o.push(v); }); return o.sort(); };
  return {values: values, photos: photos, wa: wa, sent: sent, edit: {techs: uniq('Technician'), reasons: uniq('Reason On Hold')}};
}

// Menandai WO sudah dikirim WhatsApp. Disimpan di Script Properties milik project ini, bukan di Google Sheet.
function markWaSent(wo, undo) {
  if (!/^WO-[A-Za-z0-9-]{1,30}$/.test(String(wo))) throw new Error('Nomor WO tidak valid');
  const props = PropertiesService.getScriptProperties();
  let m = {};
  try { m = JSON.parse(props.getProperty('WA_SENT') || '{}'); } catch (e) { m = {}; }
  if (undo) delete m[wo]; else m[wo] = new Date().toISOString();
  props.setProperty('WA_SENT', JSON.stringify(m));
  return m;
}

// UJI COBA: ubah Technician, Reason On Hold, Resolution Notes, Material Cost (IDR) satu WO. Kolom lain (Status, SLA, hitungan otomatis) tidak disentuh.
// Teknisi dan alasan hold hanya menerima nilai yang sudah ada di sheet. Teks yang diawali = + - @ diberi apostrof supaya tidak dibaca sebagai rumus.
function updateWo(wo, patch) {
  if (!/^WO-[A-Za-z0-9-]{1,30}$/.test(String(wo))) throw new Error('Nomor WO tidak valid');
  if (!patch || typeof patch !== 'object') throw new Error('Data tidak valid');
  const lock = LockService.getScriptLock();
  lock.waitLock(10000);
  try {
    const sh = SpreadsheetApp.openById(SHEET_ID).getSheetByName(TAB);
    const values = sh.getDataRange().getDisplayValues();
    const head = values[0].map((s) => String(s).trim());
    const ix = (n) => head.indexOf(n);
    const cWo = ix('WO No');
    const i = values.findIndex((r, k) => k > 0 && r[cWo] === wo);
    if (i < 0) throw new Error('WO tidak ditemukan');
    const known = (c, v) => values.slice(1).some((r) => String(r[c]).trim() === v);
    const plan = [];
    if ('tech' in patch) {
      const c = ix('Technician'), v = String(patch.tech).trim();
      if (c < 0) throw new Error('Kolom Technician tidak ditemukan');
      if (v !== '' && !known(c, v)) throw new Error('Teknisi tidak dikenal');
      plan.push([c, v]);
    }
    if ('reason' in patch) {
      const c = ix('Reason On Hold'), v = String(patch.reason).trim();
      if (c < 0) throw new Error('Kolom Reason On Hold tidak ditemukan');
      if (v !== '' && !known(c, v)) throw new Error('Alasan hold tidak dikenal');
      plan.push([c, v]);
    }
    if ('notes' in patch) {
      const c = ix('Resolution Notes'); let v = String(patch.notes).trim();
      if (c < 0) throw new Error('Kolom Resolution Notes tidak ditemukan');
      if (v.length > 1000) throw new Error('Catatan maksimal 1000 karakter');
      if (/^[=+\-@]/.test(v)) v = "'" + v;
      plan.push([c, v]);
    }
    if ('cost' in patch) {
      const c = ix('Material Cost (IDR)'), t = String(patch.cost).trim();
      if (c < 0) throw new Error('Kolom Material Cost (IDR) tidak ditemukan');
      if (t !== '' && !/^\d{1,12}(\.\d+)?$/.test(t)) throw new Error('Biaya harus angka 0 atau lebih');
      plan.push([c, t === '' ? '' : Number(t)]);
    }
    const asg = ix('Assigned At'), cTe = ix('Technician');
    const changed = [];
    plan.forEach(([c, v]) => {
      if (String(v) !== String(values[i][c]).trim() && !(typeof v === 'number' && Number(values[i][c].replace(/[^0-9.]/g, '')) === v)) {
        sh.getRange(i + 1, c + 1).setValue(v);
        changed.push(head[c]);
        if (c === cTe && asg >= 0) sh.getRange(i + 1, asg + 1).setValue(Utilities.formatDate(new Date(), Session.getScriptTimeZone(), 'dd-MMM-yyyy HH:mm'));
      }
    });
    return {wo: wo, changed: changed};
  } finally { lock.releaseLock(); }
}

// Jadwal teknisi: baca satu tab bulan dari sheet "2026 Working Schedule". Hanya membaca.
const ROSTER_ID = '1mxmb-hqnx_N0FCD8zsQTXK43oaToGLs0AmcVjoDhccY';
const ROSTER_MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];

function getRoster(month) {
  if (ROSTER_MONTHS.indexOf(month) < 0) throw new Error('Bulan tidak valid');
  const sh = SpreadsheetApp.openById(ROSTER_ID).getSheetByName(month);
  if (!sh) throw new Error('Tab ' + month + ' tidak ditemukan');
  const rows = Math.min(sh.getLastRow(), 60), cols = Math.min(sh.getLastColumn(), 40);
  return {month: month, values: sh.getRange(1, 1, rows, cols).getDisplayValues()};
}
