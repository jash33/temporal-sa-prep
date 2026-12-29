import type { Decision } from 'shared/order-process';
import type { OrderRow } from 'web-server/page-state';

interface Props {
  orders: OrderRow[];
  onReview: (orderId: string, decision: Decision) => void;
}

export function OrderTable({ orders, onReview }: Props) {
  if (orders.length === 0) return <p>No orders yet. Place one to start.</p>;

  return (
    <table>
      <thead>
        <tr>
          <th>Order</th>
          <th>Placed</th>
          <th>Status</th>
          <th>Charges</th>
          <th>Refunds</th>
          <th>Emails</th>
          <th>Fraud review</th>
        </tr>
      </thead>
      <tbody>
        {orders.map((order) => (
          <tr key={order.orderId}>
            <td>
              {order.link ? (
                <a href={order.link} target="_blank" rel="noreferrer">
                  {order.orderId}
                </a>
              ) : (
                order.orderId
              )}
            </td>
            <td>{new Date(order.placedAt).toLocaleTimeString()}</td>
            <td>{order.status}</td>
            <Count value={order.charges} />
            <Count value={order.refunds} />
            <Count value={order.emails} />
            <td>
              {order.status === 'waiting for review' && (
                <>
                  <button onClick={() => onReview(order.orderId, 'approve')}>Approve</button>
                  <button onClick={() => onReview(order.orderId, 'reject')}>Reject</button>
                </>
              )}
            </td>
          </tr>
        ))}
      </tbody>
    </table>
  );
}

/** More than one charge, refund or email for an order is a bug, so it turns red. */
function Count({ value }: { value: number }) {
  return <td className={value > 1 ? 'duplicate' : ''}>{value}</td>;
}
