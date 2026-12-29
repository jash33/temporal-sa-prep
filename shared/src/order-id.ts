import { randomBytes } from 'node:crypto';

export const newOrderId = () => `order-${randomBytes(3).toString('hex')}`;
