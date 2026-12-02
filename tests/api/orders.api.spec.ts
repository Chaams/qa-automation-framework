import { expect, test } from '../../support/fixtures';
import { orderSchema, productsSchema, violations } from '../../support/schemas';

test('[REQ-STOCK] GET /api/products respects its JSON schema @smoke', async ({ request }) => {
  const res = await request.get('/api/products');
  expect(res.status()).toBe(200);
  expect(violations(productsSchema, await res.json())).toEqual([]);
});

test('[REQ-CHECKOUT] POST /api/orders respects its JSON schema and computes the total @smoke', async ({ as }) => {
  const alice = await as('alice');
  const res = await alice.post('/api/orders', { data: { items: [{ sku: 'FLT-200', quantity: 3 }] } });
  expect(res.status()).toBe(201);
  const order = await res.json();
  expect(violations(orderSchema, order)).toEqual([]);
  expect(order.totalCents).toBe(3750);
  expect(await (await alice.get(`/api/orders/${order.id}`)).json()).toEqual(order);
});

const invalid: [string, unknown][] = [
  ['empty cart', []],
  ['unknown sku', [{ sku: 'XXX-999', quantity: 1 }]],
  ['zero quantity', [{ sku: 'FLT-200', quantity: 0 }]],
  ['negative quantity', [{ sku: 'FLT-200', quantity: -1 }]],
  ['above the limit', [{ sku: 'FLT-200', quantity: 100 }]],
  ['decimal quantity', [{ sku: 'FLT-200', quantity: 1.5 }]],
  ['duplicate line', [{ sku: 'FLT-200', quantity: 1 }, { sku: 'FLT-200', quantity: 1 }]],
  ['out of stock', [{ sku: 'BAT-300', quantity: 1 }]],
];
for (const [name, items] of invalid) {
  test(`[REQ-CHECKOUT] order rejected: ${name}`, async ({ as }) => {
    expect((await (await as('alice')).post('/api/orders', { data: { items } })).status()).toBe(422);
  });
}

test('[REQ-CHECKOUT] malformed JSON gives 400, not 500', async ({ as }) => {
  const res = await (await as('alice')).post('/api/orders', { headers: { 'content-type': 'application/json' }, data: Buffer.from('{oops') });
  expect(res.status()).toBe(400);
});
