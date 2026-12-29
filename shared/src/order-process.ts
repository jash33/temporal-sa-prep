// What every build must be able to do. The web server only knows this interface.

export type Decision = 'approve' | 'reject';

export interface OrderSummary {
  orderId: string;
  status: string;
  placedAt: string;
  /** A page that shows the order's full history, if the build has one. */
  link?: string;
}

export interface OrderProcess {
  placeOrder(): Promise<string>;

  /** Returns false if the order is no longer waiting for review. */
  reviewOrder(orderId: string, decision: Decision): Promise<boolean>;

  listOrders(): Promise<OrderSummary[]>;

  /** Sends the message that approves an order a second time, to test duplicates. */
  repeatApproval?(orderId: string): Promise<void>;
}
