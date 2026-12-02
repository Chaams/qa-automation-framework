// System under test: a deliberately small shop (HTML + REST API), no framework.
// State lives in memory, so every run starts clean. Demo accounts only.
import { createServer } from 'node:http';
import { randomUUID } from 'node:crypto';
import { pathToFileURL } from 'node:url';
import { page } from './views.mjs';

const USERS = {
  alice: { password: 'demo-alice', role: 'customer' },
  bob: { password: 'demo-bob', role: 'customer' },
  admin: { password: 'demo-admin', role: 'admin' },
  locked: { password: 'demo-locked', role: 'customer', locked: true },
};
const PRODUCTS = [
  { sku: 'BRK-100', name: 'Brake pads', priceCents: 4990, stock: 1_000_000 },
  { sku: 'FLT-200', name: 'Oil filter', priceCents: 1250, stock: 1_000_000 },
  { sku: 'BAT-300', name: 'Battery 70Ah', priceCents: 11900, stock: 0 },
];

async function readJson(req) {
  let raw = '';
  for await (const chunk of req) {
    raw += chunk;
    if (raw.length > 100_000) throw new Error('body too large');
  }
  return JSON.parse(raw || '{}');
}

function validateItems(items) {
  if (!Array.isArray(items) || items.length === 0) return 'items must be a non-empty array';
  const seen = new Set();
  for (const item of items) {
    const product = PRODUCTS.find((p) => p.sku === item?.sku);
    if (!product) return 'unknown sku';
    if (seen.has(item.sku)) return 'duplicate sku';
    seen.add(item.sku);
    if (!Number.isInteger(item.quantity) || item.quantity < 1 || item.quantity > 99) return 'quantity must be an integer between 1 and 99';
    if (product.stock < item.quantity) return 'out of stock';
  }
  return null;
}

export function createApp({ publish = async () => {} } = {}) {
  const sessions = new Map();
  const orders = new Map();

  return createServer(async (req, res) => {
    const json = (status, body) => {
      res.writeHead(status, { 'content-type': 'application/json', 'x-content-type-options': 'nosniff' });
      res.end(JSON.stringify(body));
    };
    try {
      const { pathname } = new URL(req.url, 'http://localhost');
      const route = `${req.method} ${pathname}`;

      if (route === 'GET /health') return json(200, { status: 'ok' });
      if (route === 'GET /') {
        res.writeHead(200, { 'content-type': 'text/html; charset=utf-8' });
        return res.end(page);
      }
      if (route === 'GET /api/products') return json(200, PRODUCTS);

      if (route === 'POST /api/login') {
        const { username, password } = await readJson(req);
        const user = Object.hasOwn(USERS, username) ? USERS[username] : undefined;
        if (!user || user.password !== password) return json(401, { error: 'Invalid credentials' });
        if (user.locked) return json(403, { error: 'Account locked' });
        const token = randomUUID();
        sessions.set(token, { username, role: user.role });
        return json(200, { token, username, role: user.role });
      }

      if (pathname.startsWith('/api/orders')) {
        const session = sessions.get((req.headers.authorization ?? '').replace(/^Bearer /, ''));
        if (!session) return json(401, { error: 'Authentication required' });

        if (route === 'POST /api/orders') {
          const { items } = await readJson(req);
          const problem = validateItems(items);
          if (problem) return json(422, { error: problem });
          const order = {
            id: randomUUID(),
            customer: session.username,
            items: items.map(({ sku, quantity }) => ({ sku, quantity })),
            // the price always comes from the catalogue, never from the client
            totalCents: items.reduce((sum, i) => sum + i.quantity * PRODUCTS.find((p) => p.sku === i.sku).priceCents, 0),
            createdAt: new Date().toISOString(),
          };
          await publish(order);
          orders.set(order.id, order);
          return json(201, order);
        }
        if (req.method === 'GET') {
          const order = orders.get(pathname.slice('/api/orders/'.length));
          // same answer for "missing" and "not yours": do not reveal that the order exists
          if (!order || (session.role !== 'admin' && order.customer !== session.username)) return json(404, { error: 'Order not found' });
          return json(200, order);
        }
      }
      return json(404, { error: 'Not found' });
    } catch (error) {
      if (error instanceof SyntaxError) return json(400, { error: 'Invalid JSON' });
      console.error(error);
      return json(500, { error: 'Internal error' });
    }
  });
}

if (import.meta.url === pathToFileURL(process.argv[1]).href) {
  let publish;
  if (process.env.KAFKA_BROKER) {
    const { Kafka } = await import('kafkajs');
    const producer = new Kafka({ clientId: 'shop', brokers: [process.env.KAFKA_BROKER] }).producer();
    await producer.connect();
    publish = (order) =>
      producer.send({ topic: 'orders.created', messages: [{ key: order.id, value: JSON.stringify({ orderId: order.id, totalCents: order.totalCents }) }] });
  }
  const port = Number(process.env.PORT ?? 4173);
  createApp({ publish }).listen(port, () => console.log(`shop listening on http://localhost:${port}`));
}
