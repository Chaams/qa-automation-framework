/** Event flow against a real broker and the real invoice service. See README for the two commands that start them. */
import { randomUUID } from 'node:crypto';
import { expect, test } from '@playwright/test';
import { Kafka, logLevel, type Consumer, type Producer } from 'kafkajs';

const kafka = new Kafka({ brokers: [process.env.KAFKA_BROKER ?? 'localhost:9092'], logLevel: logLevel.ERROR });
let producer: Producer;
let consumer: Consumer;
const seen: { topic: string; key: string; value: string }[] = [];
const on = (topic: string, key: string) => seen.filter((m) => m.topic === topic && m.key === key);

test.describe.configure({ mode: 'serial' });

test.beforeAll(async () => {
  producer = kafka.producer();
  consumer = kafka.consumer({ groupId: `qa-${randomUUID()}` });
  await Promise.all([producer.connect(), consumer.connect()]);
  await consumer.subscribe({ topics: ['invoices.issued', 'orders.dlq'], fromBeginning: true });
  await consumer.run({
    eachMessage: async ({ topic, message }) => void seen.push({ topic, key: String(message.key), value: String(message.value) }),
  });
});
test.afterAll(async () => {
  await Promise.all([producer.disconnect(), consumer.disconnect()]);
});

const send = (key: string, ...values: string[]) => producer.send({ topic: 'orders.created', messages: values.map((value) => ({ key, value })) });

test('[REQ-INVOICE] an order event produces one invoice with the right amount', async () => {
  const id = randomUUID();
  await send(id, JSON.stringify({ orderId: id, totalCents: 4200 }));
  await expect.poll(() => on('invoices.issued', id).length, { timeout: 15_000 }).toBe(1);
  expect(JSON.parse(on('invoices.issued', id)[0].value)).toEqual({ orderId: id, amountCents: 4200 });
});

test('[REQ-INVOICE] a duplicated event does not invoice twice', async () => {
  const id = randomUUID();
  const marker = randomUUID();
  const event = JSON.stringify({ orderId: id, totalCents: 100 });
  await send(id, event, event);
  // single partition: once the marker is invoiced, both duplicates have been processed
  await send(marker, JSON.stringify({ orderId: marker, totalCents: 1 }));
  await expect.poll(() => on('invoices.issued', marker).length, { timeout: 15_000 }).toBe(1);
  expect(on('invoices.issued', id)).toHaveLength(1);
});

test('[REQ-INVOICE] an invalid event goes to the dead-letter topic and does not block the next one', async () => {
  const bad = randomUUID();
  const good = randomUUID();
  await send(bad, '{not json');
  await send(good, JSON.stringify({ orderId: good, totalCents: 500 }));
  await expect.poll(() => on('invoices.issued', good).length, { timeout: 15_000 }).toBe(1);
  await expect.poll(() => on('orders.dlq', bad).length, { timeout: 15_000 }).toBe(1);
  expect(on('invoices.issued', bad)).toHaveLength(0);
});
