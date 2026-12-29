// Reviews an order from the command line:
//
//   vp run sqs-lambda#order approve <order-id>
//   vp run sqs-lambda#order reject <order-id>
//   vp run sqs-lambda#order approve-twice <order-id>
import { sqsLambda } from './orders.ts';
import { sendStep } from './queue.ts';

const [command, orderId] = process.argv.slice(2);

async function run(command: string | undefined, orderId: string): Promise<boolean> {
  switch (command) {
    case 'approve':
    case 'reject':
      return sqsLambda.reviewOrder(orderId, command);

    // Plays the part of SQS delivering the same message twice.
    case 'approve-twice': {
      const approved = await sqsLambda.reviewOrder(orderId, 'approve');
      if (approved) await sendStep('chargeCard', orderId);
      return approved;
    }

    default:
      throw new Error('Use approve, reject or approve-twice, then an order ID');
  }
}

const reviewed = await run(command, orderId ?? '');
console.log(reviewed ? `${orderId}: done` : `${orderId} is not waiting for review`);
