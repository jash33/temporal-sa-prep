import { statusTable } from 'shared/status-table';
import { ORDERS_TABLE } from './names.ts';

export const { createOrder, hasStatus, moveOrder, listOrders } = statusTable(ORDERS_TABLE);
