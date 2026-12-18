/* BLUEPRINT BODY — site <-> Apps Script backend integration snippet.
   Paste into index.html (checkout) and admin.html (orders) after setting API_URL.
   Uses text/plain POST to avoid CORS preflight (Apps Script limitation). */
const CONFIG = {
  API_URL: 'PASTE_APPS_SCRIPT_WEB_APP_URL_HERE', // ends with /exec
  UPI_ID: '8800685335@pthdfc',
  PRICE: 99
};

async function bbApi(payload) {
  const res = await fetch(CONFIG.API_URL, {
    method: 'POST',
    headers: { 'Content-Type': 'text/plain;charset=utf-8' },
    body: JSON.stringify(payload)
  });
  return res.json();
}

/* ---- index.html checkout: call after buyer pays + enters UTR ----
   product = slug, e.g. 'fat-loss-blueprint' (display title also accepted) */
async function bbCreateOrder({ name, email, phone, product, utr }) {
  const out = await bbApi({ action: 'createOrder', name, email, phone, product, utr, amount: CONFIG.PRICE });
  if (!out.ok) throw new Error(out.error || 'Order failed. Try again.');
  return out; // {ok, orderId, status:'PENDING', message}
}
// Example wiring:
// form.addEventListener('submit', async e => { e.preventDefault();
//   try { const o = await bbCreateOrder(readForm());
//     showSuccess(`Order ${o.orderId} received! PDF will be emailed after payment verification.`);
//   } catch (err) { showError(err.message); } });

/* ---- admin.html: orders + approve/reject ----
   Admin key: prompt once, keep in sessionStorage only. */
function bbAdminKey() {
  let k = sessionStorage.getItem('bb_admin_key');
  if (!k) { k = prompt('Enter admin key'); if (k) sessionStorage.setItem('bb_admin_key', k); }
  return k;
}
async function bbListOrders() {
  const out = await bbApi({ action: 'listOrders', adminKey: bbAdminKey() });
  if (!out.ok) { sessionStorage.removeItem('bb_admin_key'); throw new Error(out.error); }
  return out.orders; // newest first: OrderId, CreatedAt, Name, Email, Phone,
                     // Product, ProductTitle, Amount, UTR, Status, UpdatedAt
}
async function bbApproveOrder(orderId) {  // verifies -> emails PDF -> DELIVERED
  const out = await bbApi({ action: 'approveOrder', adminKey: bbAdminKey(), orderId });
  if (!out.ok) throw new Error(out.error);
  return out;
}
async function bbRejectOrder(orderId) {
  const out = await bbApi({ action: 'rejectOrder', adminKey: bbAdminKey(), orderId });
  if (!out.ok) throw new Error(out.error);
  return out;
}
