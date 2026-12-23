# MEP Dashboard Monitor

Dashboard monitoring work order MEP. Tampilan dihosting di Vercel, data dibaca dan ditulis lewat Google Apps Script (web app) yang terhubung ke Google Sheet.

## Isi
- `index.html`: seluruh dashboard (satu file).
- `api/gas.js`: proxy ke Apps Script. Hanya fungsi `getData`, `getRoster` (baca) dan `markWaSent`, `updateWo` (tulis) yang diteruskan.
- `apps-script/Code.gs`: kode untuk project Apps Script (salin ke Code.gs di sana).

## Pasang
1. Apps Script: tempel `apps-script/Code.gs` ke Code.gs, lalu Deploy > Manage deployments > New version. Pengaturan deployment: Execute as **Me**, Who has access **Anyone**.
2. Project Settings > Script properties: tambah `EDIT_PIN` (PIN untuk tombol Simpan perubahan). Tanpa ini, edit ditolak.
3. Vercel: Import repo ini. Environment Variables: `GAS_URL` = URL web app Apps Script (`https://script.google.com/macros/s/.../exec`). Framework preset: Other. Deploy.

## Catatan keamanan
- Dashboard terbuka untuk siapa saja yang punya link: memuat nama dan foto teknisi serta jadwal shift.
- Penanda "WhatsApp terkirim" tidak pakai PIN. Edit data WO wajib PIN.
- Jangan simpan URL Apps Script atau PIN di repo.
