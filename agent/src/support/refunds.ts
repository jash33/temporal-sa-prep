// Fake payment service. Each refund adds a line to agent/data/refunds.log.
import { append, read } from './files.ts';

const LOG = 'refunds.log';

/** The same request ID never pays out twice, however many times it's sent. */
export async function sendRefund(orderId: string, requestId: string): Promise<void> {
  const refunds = (await read(LOG)) ?? '';
  if (refunds.includes(requestId)) {
    console.log(`Refund ${requestId} was already sent, so it was not sent again`);
    return;
  }
  await append(LOG, `${orderId} $40 ${requestId}`);
  console.log(`Refund sent for ${orderId}`);
}
