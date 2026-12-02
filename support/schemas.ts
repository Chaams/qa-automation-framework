import { Ajv, type AnySchema } from 'ajv';
import addFormats from 'ajv-formats';

const ajv = new Ajv({ allErrors: true });
(addFormats as unknown as (a: Ajv) => void)(ajv);

const cents = { type: 'integer', minimum: 0 };

export const productsSchema = {
  type: 'array',
  minItems: 1,
  items: {
    type: 'object',
    additionalProperties: false,
    required: ['sku', 'name', 'priceCents', 'stock'],
    properties: { sku: { type: 'string', pattern: '^[A-Z]{3}-\\d{3}$' }, name: { type: 'string' }, priceCents: cents, stock: cents },
  },
};

export const orderSchema = {
  type: 'object',
  additionalProperties: false,
  required: ['id', 'customer', 'items', 'totalCents', 'createdAt'],
  properties: {
    id: { type: 'string', format: 'uuid' },
    customer: { type: 'string' },
    items: { type: 'array', minItems: 1 },
    totalCents: cents,
    createdAt: { type: 'string', format: 'date-time' },
  },
};

/** Returns the list of contract violations (empty when the body matches). */
export function violations(schema: AnySchema, body: unknown): string[] {
  const validate = ajv.compile(schema);
  validate(body);
  return (validate.errors ?? []).map((e) => `${e.instancePath || '/'} ${e.message}`);
}
