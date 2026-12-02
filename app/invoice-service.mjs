// Downstream consumer: orders.created -> invoices.issued (exactly one per order), invalid events -> orders.dlq.
// Idempotency is kept in memory: enough to test the behaviour, a real service would persist it.
import { Kafka } from 'kafkajs';

const kafka = new Kafka({ clientId: 'invoice-service', brokers: [process.env.KAFKA_BROKER ?? 'localhost:9092'] });
const admin = kafka.admin();
await admin.connect();
await admin.createTopics({ waitForLeaders: true, topics: ['orders.created', 'invoices.issued', 'orders.dlq'].map((topic) => ({ topic, numPartitions: 1 })) });
await admin.disconnect();

const producer = kafka.producer();
const consumer = kafka.consumer({ groupId: 'invoice-service' });
const invoiced = new Set();
await Promise.all([producer.connect(), consumer.connect()]);
await consumer.subscribe({ topic: 'orders.created', fromBeginning: true });
consumer.on(consumer.events.GROUP_JOIN, () => console.log('invoice-service ready'));

function parse(raw) {
  try {
    const event = JSON.parse(raw);
    return typeof event?.orderId === 'string' && Number.isInteger(event.totalCents) && event.totalCents > 0 ? event : null;
  } catch {
    return null;
  }
}

await consumer.run({
  eachMessage: async ({ message }) => {
    const raw = message.value?.toString() ?? '';
    const event = parse(raw);
    if (!event) return void (await producer.send({ topic: 'orders.dlq', messages: [{ key: message.key, value: raw }] }));
    if (invoiced.has(event.orderId)) return;
    await producer.send({ topic: 'invoices.issued', messages: [{ key: event.orderId, value: JSON.stringify({ orderId: event.orderId, amountCents: event.totalCents }) }] });
    invoiced.add(event.orderId);
  },
});
