# Blueprint Body Store Backend — Setup (Google Apps Script + Sheet + Drive)

Free forever at this scale. Orders land in a Google Sheet under
**blueprintbodyhq@gmail.com**, you approve in the admin dashboard, and the PDF
is emailed to the buyer automatically as an attachment from Drive.

Total setup: ~15 minutes. Easiest on iPad Safari/Chrome with "Desktop site",
or Muse can drive the browser while you approve sign-ins/OTPs.

## 1. Create the Sheet
1. Sign in to Google as **blueprintbodyhq@gmail.com**.
2. Google Drive → New → Google Sheets → name it **Blueprint Body Orders**.
3. Leave it empty — the script creates the `Orders` tab + headers itself.

## 2. Upload the PDFs to Drive
1. In Drive, create folder **Blueprint Body PDFs** (exact name).
2. Upload the 6 PDFs from `website/pdfs/` — keep filenames EXACTLY:
   - `30-day-blueprint-habit-guide.pdf`
   - `muscle-growth-diet-plan.pdf`
   - `fat-loss-blueprint.pdf`
   - `home-workout-no-equipment.pdf`
   - `gym-beginner-split.pdf`
   - `protein-nutrition-guide.pdf`
3. Do NOT share the folder publicly — PDFs are sent as email attachments only.

## 3. Paste the script
1. Open the Sheet → Extensions → Apps Script.
2. Delete the default code, paste all of `backend/Code.gs`, Save.
3. Project Settings (gear) → Script Properties → Add:
   - `ADMIN_KEY` = a long random secret YOU choose (min 12 chars; this is the
     key the admin dashboard sends — different from the dashboard password;
     store it in your password manager, never in code/chat).
   - Optional: `OWNER_EMAIL` (default blueprintbodyhq@gmail.com).

## 4. Deploy the Web App
1. Deploy → New deployment → type **Web app**.
2. Execute as: **Me**. Who has access: **Anyone**.
   (Buyers must POST orders without a Google login. Admin actions are still
   protected by `ADMIN_KEY` inside the script.)
3. Deploy → Authorize access (allow Sheets/Drive/Gmail) → copy the
   **Web app URL** (ends in `/exec`).
4. Quick test: open `<URL>?action=health` → should show `{"ok":true,...}`.

## 5. Connect the website
1. Paste the Web app URL into `CONFIG.API_URL` in `backend/site-integration.js`
   and merge that snippet into `index.html` checkout + `admin.html`
   (Muse does this step — just hand over the URL).
2. Redeploy the site (Netlify/Vercel/Cloudflare Pages) once approved.

## 6. Test the full flow
1. On the site, buy a PDF with your own email, pay ₹99 to
   8800685335@pthdfc (or use a test UTR — then reject the order).
2. Check: row appears in Sheet as PENDING + owner notification email arrives.
3. Open admin dashboard → enter admin key → **Approve** →
   buyer email arrives with PDF attached, Sheet status = DELIVERED.
4. Try the same UTR again → should be rejected as duplicate.

## Daily operations
- New order → email notification → verify UPI credit in your bank/UPI app
  (match UTR + ₹99) → Approve in dashboard → PDF auto-emailed. Done.
- Reject = payment not received/fake UTR. Buyer gets nothing.
- Gmail sending limit ~100/day (consumer) — plenty to start; upgrade later.

## Updating the script later
Edit code → Deploy → Manage deployments → Edit → Version: New version →
Deploy. The `/exec` URL stays the same.

## Security notes
- `ADMIN_KEY` lives only in Script Properties + your admin browser session.
- Anyone can *create* an order (by design) but cannot list/approve without key.
- Validation: email/phone/UTR format, amount locked to ₹99, duplicate UTR blocked.
- Keep the Drive folder private; buyers receive attachments, not links.
