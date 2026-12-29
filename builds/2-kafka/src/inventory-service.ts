import { reserve } from 'shared/inventory';
import type { EventHandlers } from './consumer.ts';
import { publishEvent } from './events.ts';
import { hasStatus, moveOrder } from './status-table.ts';

async function reserveStock(orderId: string): Promise<void> {
  if (await hasStatus(orderId, 'charged')) {
    const reserved = await reserve();
    await moveOrder(orderId, 'charged', reserved ? 'reserved' : 'out of stock');
  }
  if (await hasStatus(orderId, 'reserved')) await publishEvent('stock reserved', orderId);
  if (await hasStatus(orderId, 'out of stock')) await publishEvent('stock ran out', orderId);
}

export const inventoryService: EventHandlers = {
  'card charged': reserveStock,
};
