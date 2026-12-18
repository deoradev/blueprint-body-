# BLUEPRINT BODY — Store Website

Futuristic scroll-to-reveal store for Blueprint Body PDF blueprints (₹99 each, UPI checkout, admin approval + email delivery).

## What's here
- `index.html` — single-page site: logo-centric 3D hero (rotating/glowing Body B emblem, particle canvas, blueprint grid), "Approved by professionals" trust section, Inside Your Body, PDF Store (6 products), How It Works, About DEVA, FAQ. Scroll-reveal via IntersectionObserver + CSS 3D transforms. Mobile-first.
- `admin.html` — admin dashboard (password gate — password set by owner (stored only as a SHA-256 hash in admin.html)). Lists orders, Approve/Reject, delivery-email draft (mailto with PDF link), JSON/CSV export, JSON import.
- `pdfs/` — 6 real designed PDFs (cover with Body B logo, contents, "Approved by professionals" badge page, meal/workout tables, tracker, disclaimer).
- `assets/` — logo/poster/muscle images (webp for web, jpg for PDF embedding).
- `make_pdfs.py` — regenerates all PDFs (`.venv/bin/python make_pdfs.py`).

## Checkout flow (as built)
1. Buyer taps **Buy PDF** → modal: name, email, phone.
2. Pays **₹99** to UPI ID **8800685335@pthdfc** (deep link `upi://pay?pa=8800685335@pthdfc&pn=Blueprint%20Body&am=99&cu=INR` opens their UPI app; copy button included).
3. Buyer enters UTR/transaction ID and submits → order saved with status **PENDING** (order ID `BB-…`).
4. Admin opens `admin.html`, verifies the ₹99 credit + UTR in the UPI/bank app, taps **Approve & Email PDF** → order marked **DELIVERED**, a ready-to-send delivery email opens addressed to the buyer with the PDF download link. Send it from blueprintbodyhq@gmail.com.

## ⚠️ Honest limitations of this static version
- **Orders are stored in the buyer's browser (localStorage).** That means an order placed on a customer's phone does **not** automatically appear in the admin dashboard on your phone. The admin import/export JSON is a manual bridge, not a real system.
- **Emails do not auto-send.** Approve opens a pre-written draft; you press send.
- **PDFs are directly linkable** once deployed (anyone with the URL can download). Fine for launch, not true DRM.
- Admin password is client-side demo-grade, not real security.

## Exact next step for the real system (recommended before scaling ads)
1. **Backend:** Supabase (free tier) — one `orders` table (id, product, name, email, phone, utr, status, created_at) with row-level security; site inserts orders via Supabase JS client; admin page reads/updates with authenticated login.
2. **Email delivery:** Resend or Brevo (free tier) + a Supabase Edge Function: on status → DELIVERED, send the buyer the PDF (attachment or signed storage link, expiring in 7 days).
3. **PDF protection:** move PDFs to Supabase Storage private bucket; deliver signed URLs only.
4. **Payments (optional upgrade):** Razorpay Payment Links / UPI intent with webhook auto-verification removes manual UTR checking (needs KYC + ~2% fee; manual UPI keeps 100% at ₹99).
Estimated build: half a day once Supabase + Resend accounts exist. Needs Devanshu's accounts/approval — not done here, nothing faked.

## "Approved by professionals" placeholder
Badge + subtext ("Built to professional fitness-coaching standards — evidence-based training & nutrition principles") are live on site and in every PDF. No named professional/degree/certification has been invented.
**TODO(Devanshu):** supply reviewer name + credential to insert (marked `TODO(Devanshu)` in `index.html` trust section; add to PDF badge in `make_pdfs.py` `badge()`).

## Deploy (needs Devanshu's approval — not published)
Static folder, deploy as-is to Netlify / Vercel / Cloudflare Pages (free): drag-and-drop the `website/` folder (exclude `.venv/`). Then point a domain (e.g. blueprintbody.in) when ready. After deploy, delivery links in admin emails resolve automatically to `https://<domain>/pdfs/<product>.pdf`.

## Local preview
```sh
cd ~/workspace/blueprint-body/website && python3 -m http.server 8000
# open http://localhost:8000  ·  admin: /admin.html
```
