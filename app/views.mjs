export const page = `<!doctype html>
<html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><title>Parts shop</title>
<style>body{font:16px/1.5 system-ui,sans-serif;max-width:40rem;margin:2rem auto;padding:0 1rem;color:#1b1c18;background:#fff}
label{display:block;margin:.5rem 0}input,button{font:inherit;padding:.4rem .7rem}li{margin:.5rem 0}[role=alert]{color:#a40000}</style></head>
<body><main><h1>Parts shop</h1>
<form id="login"><label>Username <input name="username" autocomplete="username" required></label>
<label>Password <input name="password" type="password" autocomplete="current-password" required></label>
<button>Sign in</button></form>
<p id="error" role="alert"></p>
<section id="shop" hidden aria-labelledby="t"><h2 id="t">Products</h2><ul id="products"></ul>
<p>Total: <output id="total">0.00</output> USD</p><button id="order" disabled>Place order</button><p id="status" role="status"></p></section></main>
<script type="module">
const $ = (id) => document.getElementById(id);
let token; const cart = new Map();
const money = (c) => (c / 100).toFixed(2);
async function api(path, body) {
  const r = await fetch(path, { method: body ? 'POST' : 'GET', headers: { 'content-type': 'application/json', authorization: 'Bearer ' + token }, body: body && JSON.stringify(body) });
  const data = await r.json(); if (!r.ok) throw new Error(data.error); return data;
}
const guard = (fn) => async (e) => { e.preventDefault(); $('error').textContent = ''; try { await fn(e); } catch (err) { $('error').textContent = err.message; } };
let products = [];
function refresh() {
  $('total').textContent = money(products.reduce((s, p) => s + p.priceCents * (cart.get(p.sku) ?? 0), 0));
  $('order').disabled = cart.size === 0;
}
$('login').addEventListener('submit', guard(async () => {
  const f = new FormData($('login'));
  ({ token } = await api('/api/login', { username: f.get('username'), password: f.get('password') }));
  products = await api('/api/products');
  for (const p of products) {
    const li = document.createElement('li'); const b = document.createElement('button');
    li.append(p.name + ' (' + money(p.priceCents) + ' USD) ');
    b.textContent = p.stock ? 'Add' : 'Out of stock'; b.disabled = !p.stock;
    b.setAttribute('aria-label', (p.stock ? 'Add ' : 'Out of stock: ') + p.name);
    b.addEventListener('click', () => { cart.set(p.sku, (cart.get(p.sku) ?? 0) + 1); refresh(); });
    li.append(b); $('products').append(li);
  }
  $('login').hidden = true; $('shop').hidden = false;
}));
$('order').addEventListener('click', guard(async () => {
  const o = await api('/api/orders', { items: [...cart].map(([sku, quantity]) => ({ sku, quantity })) });
  cart.clear(); refresh(); $('status').textContent = 'Order confirmed: ' + money(o.totalCents) + ' USD';
}));
</script></body></html>`;
