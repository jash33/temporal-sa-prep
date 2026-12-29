// What every build must be able to do. The web server only knows this interface.

export type Decision = 'approve' | 'reject';

export interface OrderSummary {
  orderId: string;
  status: string;
  placedAt: string;
}

export interface OrderProcess {
  placeOrder(): Promise<string>;

  /** Returns false if the order is no longer waiting for review. */
  reviewOrder(orderId: string, decision: Decision): Promise<boolean>;

  listOrders(): Promise<OrderSummary[]>;
}
