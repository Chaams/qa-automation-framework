import { expect, test } from '../../support/fixtures';

const items = [{ sku: 'BRK-100', quantity: 1 }];

test('[REQ-RBAC] orders require authentication @smoke', async ({ request }) => {
  expect((await request.post('/api/orders', { data: { items } })).status()).toBe(401);
});

test('[REQ-RBAC] a customer cannot read another customer\'s order (IDOR), an admin can', async ({ as }) => {
  const { id } = await (await (await as('alice')).post('/api/orders', { data: { items } })).json();
  expect((await (await as('bob')).get(`/api/orders/${id}`)).status()).toBe(404);
  expect((await (await as('admin')).get(`/api/orders/${id}`)).status()).toBe(200);
});

test('[REQ-RBAC] price and owner sent by the client are ignored (mass assignment)', async ({ as }) => {
  const res = await (await as('alice')).post('/api/orders', { data: { items: [{ ...items[0], priceCents: 1 }], totalCents: 1, customer: 'bob' } });
  expect(await res.json()).toMatchObject({ totalCents: 4990, customer: 'alice' });
});
