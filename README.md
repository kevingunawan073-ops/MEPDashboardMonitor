# MEP Dashboard (Vercel)

Dashboard monitoring MEP. Data dibaca langsung dari Google Sheets API (baca saja), tanpa Apps Script.

## Setup
1. Google Cloud Console: buat project, aktifkan **Google Sheets API**, buat **API key**, batasi key ke Sheets API.
2. Di Google Sheet: Share → General access → **Anyone with the link: Viewer**.
3. Vercel: import repo ini, isi Environment Variables:
   - `SHEETS_API_KEY` = API key
   - `SHEET_ID` = id spreadsheet (bagian antara `/d/` dan `/edit` di URL)
4. Deploy.

## Catatan
- Edit data dan tanda "WA terkirim" tidak aktif (read-only).
- Jadwal teknisi memakai snapshot tertanam (sheet jadwal tidak dibaca).
- Siapa pun yang punya link dashboard bisa melihat data dan foto teknisi.
