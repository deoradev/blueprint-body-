/**
 * BLUEPRINT BODY — Store Backend (Google Apps Script Web App)
 * Bound to a Google Sheet under blueprintbodyhq@gmail.com.
 * PDFs live in a Drive folder named "Blueprint Body PDFs".
 *
 * Script Properties required (Project Settings > Script Properties):
 *   ADMIN_KEY  — long random secret chosen by owner (never hardcode here)
 * Optional:
 *   OWNER_EMAIL — defaults to blueprintbodyhq@gmail.com
 *   DRIVE_FOLDER — defaults to "Blueprint Body PDFs"
 *
 * Actions (POST JSON, or form field "payload" containing JSON):
 *   {action:"createOrder", name, email, phone, product, utr, amount}
 *   {action:"listOrders", adminKey}
 *   {action:"approveOrder", adminKey, orderId}
 *   {action:"rejectOrder", adminKey, orderId}
 * GET ?action=health -> {ok:true}
 */

var PRODUCTS = {
  '30-day-blueprint-habit-guide': { title: '30-Day Blueprint Habit Guide', file: '30-day-blueprint-habit-guide.pdf', price: 99 },
  'muscle-growth-diet-plan':      { title: 'Muscle Growth Diet Plan',      file: 'muscle-growth-diet-plan.pdf',      price: 99 },
  'fat-loss-blueprint':           { title: 'Fat Loss Blueprint',           file: 'fat-loss-blueprint.pdf',           price: 99 },
  'home-workout-no-equipment':    { title: 'Home Workout — No Equipment',  file: 'home-workout-no-equipment.pdf',    price: 99 },
  'gym-beginner-split':           { title: 'Gym Beginner Split',           file: 'gym-beginner-split.pdf',           price: 99 },
  'protein-nutrition-guide':      { title: 'Protein & Nutrition Guide',    file: 'protein-nutrition-guide.pdf',      price: 99 }
};
// Also accept display titles from the site and map them to slugs.
var TITLE_TO_SLUG = {};
Object.keys(PRODUCTS).forEach(function (slug) { TITLE_TO_SLUG[PRODUCTS[slug].title.toLowerCase()] = slug; });

var HEADERS = ['OrderId', 'CreatedAt', 'Name', 'Email', 'Phone', 'Product', 'ProductTitle', 'Amount', 'UTR', 'Status', 'UpdatedAt', 'Notes'];
var COL = {}; HEADERS.forEach(function (h, i) { COL[h] = i; });

function prop_(key, fallback) {
  var v = PropertiesService.getScriptProperties().getProperty(key);
  return (v === null || v === '') ? fallback : v;
}
function json_(obj) {
  return ContentService.createTextOutput(JSON.stringify(obj))
    .setMimeType(ContentService.MimeType.JSON);
}
function sheet_() {
  var ss = SpreadsheetApp.getActiveSpreadsheet();
  var sh = ss.getSheetByName('Orders') || ss.insertSheet('Orders');
  if (sh.getLastRow() === 0) {
    sh.appendRow(HEADERS);
    sh.setFrozenRows(1);
    sh.getRange(1, 1, 1, HEADERS.length).setFontWeight('bold');
  }
  return sh;
}
function rows_() {
  var sh = sheet_();
  if (sh.getLastRow() < 2) return { sh: sh, data: [] };
  return { sh: sh, data: sh.getRange(2, 1, sh.getLastRow() - 1, HEADERS.length).getValues() };
}
function clean_(v, max) { return String(v == null ? '' : v).trim().slice(0, max || 200); }
function isEmail_(e) { return /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(e); }
function checkAdmin_(key) {
  var expected = prop_('ADMIN_KEY', '');
  return expected.length >= 12 && typeof key === 'string' && key === expected;
}
function productSlug_(raw) {
  var p = clean_(raw, 120);
  if (PRODUCTS[p]) return p;
  return TITLE_TO_SLUG[p.toLowerCase()] || '';
}

function doGet(e) {
  if (e && e.parameter && e.parameter.action === 'health') {
    return json_({ ok: true, service: 'blueprint-body-store', time: new Date().toISOString() });
  }
  return json_({ ok: false, error: 'Use POST.' });
}

function doPost(e) {
  try {
    var body = {};
    if (e && e.postData && e.postData.contents) {
      try { body = JSON.parse(e.postData.contents); }
      catch (err) { body = (e.parameter && e.parameter.payload) ? JSON.parse(e.parameter.payload) : {}; }
    } else if (e && e.parameter && e.parameter.payload) {
      body = JSON.parse(e.parameter.payload);
    }
    var action = clean_(body.action, 40);
    if (action === 'createOrder') return json_(createOrder_(body));
    if (action === 'listOrders') {
      if (!checkAdmin_(body.adminKey)) return json_({ ok: false, error: 'Unauthorized.' });
      return json_(listOrders_());
    }
    if (action === 'approveOrder') {
      if (!checkAdmin_(body.adminKey)) return json_({ ok: false, error: 'Unauthorized.' });
      return json_(approveOrder_(clean_(body.orderId, 40)));
    }
    if (action === 'rejectOrder') {
      if (!checkAdmin_(body.adminKey)) return json_({ ok: false, error: 'Unauthorized.' });
      return json_(rejectOrder_(clean_(body.orderId, 40)));
    }
    return json_({ ok: false, error: 'Unknown action.' });
  } catch (err) {
    return json_({ ok: false, error: 'Server error: ' + err.message });
  }
}

function createOrder_(body) {
  var name = clean_(body.name, 80);
  var email = clean_(body.email, 120).toLowerCase();
  var phone = clean_(body.phone, 20).replace(/[^\d+]/g, '');
  var slug = productSlug_(body.product);
  var utr = clean_(body.utr, 30).replace(/\s+/g, '');
  var amount = Number(body.amount);
  if (name.length < 2) return { ok: false, error: 'Enter your full name.' };
  if (!isEmail_(email)) return { ok: false, error: 'Enter a valid email — your PDF is delivered there.' };
  if (phone.replace(/\D/g, '').length < 10) return { ok: false, error: 'Enter a valid mobile number.' };
  if (!slug) return { ok: false, error: 'Unknown product.' };
  if (!/^[A-Za-z0-9]{6,30}$/.test(utr)) return { ok: false, error: 'Enter the UPI UTR / transaction ID.' };
  if (amount !== PRODUCTS[slug].price) return { ok: false, error: 'Amount must be ₹' + PRODUCTS[slug].price + '.' };

  var lock = LockService.getScriptLock();
  lock.waitLock(15000);
  try {
    var r = rows_();
    for (var i = 0; i < r.data.length; i++) {
      if (String(r.data[i][COL.UTR]).toLowerCase() === utr.toLowerCase()) {
        return { ok: false, error: 'This UTR is already used for order ' + r.data[i][COL.OrderId] + '.' };
      }
    }
    var orderId = 'BB-' + Utilities.formatDate(new Date(), 'Asia/Kolkata', 'yyMMdd') + '-' +
      Math.random().toString(36).slice(2, 7).toUpperCase();
    var now = new Date();
    r.sh.appendRow([orderId, now, name, email, phone, slug, PRODUCTS[slug].title, amount, utr, 'PENDING', now, '']);
    notifyOwner_(orderId, name, email, phone, PRODUCTS[slug].title, amount, utr);
    return { ok: true, orderId: orderId, status: 'PENDING',
      message: 'Order received. Payment will be verified and your PDF emailed to ' + email + '.' };
  } finally { lock.releaseLock(); }
}

function notifyOwner_(orderId, name, email, phone, title, amount, utr) {
  try {
    GmailApp.sendEmail(prop_('OWNER_EMAIL', 'blueprintbodyhq@gmail.com'),
      '🧬 New Blueprint Body order ' + orderId + ' — ₹' + amount,
      'New PENDING order\n\nOrder: ' + orderId + '\nProduct: ' + title + '\nBuyer: ' + name +
      '\nEmail: ' + email + '\nPhone: ' + phone + '\nAmount: ₹' + amount + '\nUTR: ' + utr +
      '\n\nVerify the UPI payment, then approve in the admin dashboard to email the PDF.');
  } catch (err) { /* order still saved */ }
}

function listOrders_() {
  var r = rows_();
  var orders = r.data.map(function (row) {
    var o = {};
    HEADERS.forEach(function (h, i) { o[h] = (row[i] instanceof Date) ? row[i].toISOString() : row[i]; });
    return o;
  }).reverse();
  return { ok: true, orders: orders };
}

function findOrder_(orderId) {
  var r = rows_();
  for (var i = 0; i < r.data.length; i++) {
    if (String(r.data[i][COL.OrderId]) === orderId) return { sh: r.sh, rowIndex: i + 2, row: r.data[i] };
  }
  return null;
}

function approveOrder_(orderId) {
  var found = findOrder_(orderId);
  if (!found) return { ok: false, error: 'Order not found.' };
  var status = String(found.row[COL.Status]);
  if (status === 'DELIVERED') return { ok: true, orderId: orderId, status: status, message: 'Already delivered.' };
  if (status === 'REJECTED') return { ok: false, error: 'Order was rejected; cannot approve.' };
  var slug = String(found.row[COL.Product]);
  var product = PRODUCTS[slug];
  if (!product) return { ok: false, error: 'Unknown product on order.' };
  var file = driveFile_(product.file);
  if (!file) return { ok: false, error: 'PDF not found in Drive folder: ' + product.file };
  var name = String(found.row[COL.Name]);
  var email = String(found.row[COL.Email]);
  GmailApp.sendEmail(email, 'Your Blueprint is ready 🧬 ' + product.title, plainBody_(name, product.title, orderId), {
    name: 'Blueprint Body',
    replyTo: prop_('OWNER_EMAIL', 'blueprintbodyhq@gmail.com'),
    htmlBody: htmlBody_(name, product.title, orderId),
    attachments: [file.getBlob().setName(product.file)]
  });
  found.sh.getRange(found.rowIndex, COL.Status + 1).setValue('DELIVERED');
  found.sh.getRange(found.rowIndex, COL.UpdatedAt + 1).setValue(new Date());
  return { ok: true, orderId: orderId, status: 'DELIVERED', message: 'PDF emailed to ' + email };
}

function rejectOrder_(orderId) {
  var found = findOrder_(orderId);
  if (!found) return { ok: false, error: 'Order not found.' };
  if (String(found.row[COL.Status]) === 'DELIVERED') return { ok: false, error: 'Already delivered; cannot reject.' };
  found.sh.getRange(found.rowIndex, COL.Status + 1).setValue('REJECTED');
  found.sh.getRange(found.rowIndex, COL.UpdatedAt + 1).setValue(new Date());
  return { ok: true, orderId: orderId, status: 'REJECTED' };
}

function driveFile_(fileName) {
  var folders = DriveApp.getFoldersByName(prop_('DRIVE_FOLDER', 'Blueprint Body PDFs'));
  while (folders.hasNext()) {
    var files = folders.next().getFilesByName(fileName);
    if (files.hasNext()) return files.next();
  }
  return null;
}

function plainBody_(name, title, orderId) {
  return 'Hi ' + name + ',\n\nYour Blueprint Body PDF is attached: ' + title +
    '\nOrder: ' + orderId + '\n\nOne habit. Every day. Open the Blueprint.\n— DEVA, Blueprint Body\n' +
    'Instagram/YouTube: @blueprintbodyhq\n\nGeneral education only, not medical advice.';
}

function htmlBody_(name, title, orderId) {
  // Mirrors backend/email-template.html (kept inline: Apps Script cannot read repo files).
  return '<div style="background:#07080A;padding:32px 16px;font-family:Arial,Helvetica,sans-serif">' +
    '<div style="max-width:560px;margin:0 auto;background:#0d0f12;border:1px solid #1e2a30;border-radius:20px;padding:36px 30px;color:#f5f8f0">' +
    '<div style="color:#C6FF3D;font-weight:900;letter-spacing:3px;font-size:13px">BLUEPRINT <span style="color:#29D3FF">BODY</span></div>' +
    '<h1 style="font-size:30px;line-height:1.15;margin:18px 0 8px">Your Blueprint is ready, ' + escapeHtml_(name) + ' 🧬</h1>' +
    '<p style="color:#aeb8bd;line-height:1.6">Payment verified. Your PDF is <b style="color:#C6FF3D">attached to this email</b>:</p>' +
    '<div style="border:1px solid #C6FF3D;border-radius:14px;padding:18px;margin:18px 0">' +
    '<div style="font-size:20px;font-weight:800">' + escapeHtml_(title) + '</div>' +
    '<div style="color:#29D3FF;font-size:13px;margin-top:6px">Order ' + escapeHtml_(orderId) + ' · ₹99 · ✓ Approved by Professionals</div></div>' +
    '<p style="color:#aeb8bd;line-height:1.6">Save it, follow it daily, and tag <b style="color:#f5f8f0">@blueprintbodyhq</b> with your progress. Day 1 starts today.</p>' +
    '<p style="line-height:1.6"><b>Ek habit. 30 din.</b> Open the Blueprint.<br><span style="color:#aeb8bd">— DEVA, your fitness &amp; science host</span></p>' +
    '<hr style="border:none;border-top:1px solid #1e2a30;margin:24px 0">' +
    '<p style="color:#6b767c;font-size:12px;line-height:1.6">The science inside your body, animated. General education only, not medical advice. ' +
    'Questions? Reply to this email.</p></div></div>';
}
function escapeHtml_(s) {
  return String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
}
