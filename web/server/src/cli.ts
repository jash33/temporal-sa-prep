// Reviews an order from the command line, for any build:
//
//   vp run order <build> approve <order-id>
//   vp run order <build> reject <order-id>
//   vp run order <build> approve-twice <order-id>
import { findProcess } from './builds.ts';

const [build = '', command, orderId = ''] = process.argv.slice(2);
const orderProcess = findProcess(build);

async function run(): Promise<boolean> {
  switch (command) {
    case 'approve':
    case 'reject':
      return orderProcess.reviewOrder(orderId, command);

    case 'approve-twice': {
      const approved = await orderProcess.reviewOrder(orderId, 'approve');
      if (approved) await orderProcess.repeatApproval?.(orderId);
      return approved;
    }

    default:
      throw new Error('Use approve, reject or approve-twice, then an order ID');
  }
}

console.log((await run()) ? `${orderId}: done` : `${orderId} is not waiting for review`);
process.exit(); // Closes any open Kafka and Temporal connections.
