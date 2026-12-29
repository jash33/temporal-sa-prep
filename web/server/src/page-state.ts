// Everything the page shows, gathered in one object.
import { listEmails } from 'shared/email';
import { getStock } from 'shared/inventory';
import type { OrderProcess, OrderSummary } from 'shared/order-process';
import { listPayments } from 'shared/payment';
import { getSwitch, type Mode, type Service } from 'shared/switches';

export interface OrderRow extends OrderSummary {
  charges: number;
  refunds: number;
  emails: number;
}

export interface PageState {
  orders: OrderRow[];
  stock: number;
  switches: Record<Service, Mode>;
}

export async function getPageState(process: OrderProcess): Promise<PageState> {
  const [orders, stock, switches] = await Promise.all([
    getOrderRows(process),
    getStock(),
    getSwitches(),
  ]);
  return { orders, stock, switches };
}

async function getOrderRows(process: OrderProcess): Promise<OrderRow[]> {
  const [orders, payments, emails] = await Promise.all([
    process.listOrders(),
    listPayments(),
    listEmails(),
  ]);

  return orders
    .map((order) => {
      const orderPayments = payments.filter(({ orderId }) => orderId === order.orderId);
      return {
        ...order,
        charges: orderPayments.filter(({ type }) => type === 'charge').length,
        refunds: orderPayments.filter(({ type }) => type === 'refund').length,
        emails: emails.filter(({ orderId }) => orderId === order.orderId).length,
      };
    })
    .sort((a, b) => b.placedAt.localeCompare(a.placedAt));
}

async function getSwitches(): Promise<PageState['switches']> {
  const [payment, inventory, email] = await Promise.all([
    getSwitch('payment'),
    getSwitch('inventory'),
    getSwitch('email'),
  ]);
  return { payment, inventory, email };
}
