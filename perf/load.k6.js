import http from 'k6/http';
import { check, sleep } from 'k6';

const BASE = __ENV.BASE_URL || 'http://localhost:4173';

export const options = {
  stages: [
    { duration: '10s', target: 20 },
    { duration: '20s', target: 50 },
    { duration: '5s', target: 0 },
  ],
  thresholds: {
    'http_req_duration{name:create_order}': ['p(95)<200', 'p(99)<500'],
    http_req_failed: ['rate<0.01'],
    checks: ['rate>0.99'],
  },
};

const headers = { 'content-type': 'application/json' };

export function setup() {
  return http.post(`${BASE}/api/login`, JSON.stringify({ username: 'alice', password: 'demo-alice' }), { headers }).json('token');
}

export default function (token) {
  const res = http.post(`${BASE}/api/orders`, JSON.stringify({ items: [{ sku: 'FLT-200', quantity: 2 }] }), {
    headers: { ...headers, authorization: `Bearer ${token}` },
    tags: { name: 'create_order' },
  });
  check(res, { 'order created': (r) => r.status === 201, 'right total': (r) => r.json('totalCents') === 2500 });
  sleep(0.5);
}
