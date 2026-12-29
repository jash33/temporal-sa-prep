# Stage 1: Manual process with SQS and Lambda

## Run it

1. Install everything from the repo root:

   ```
   vp install
   ```

2. Copy `.env.example` to `.env`, then set your AWS profile and region in `.env`.

3. Sign in to AWS the way you normally do, then deploy:

   ```
   vp run infra#deploy SqsLambda
   ```

   You should see two stacks finish: `sa-prep-shared` and `sa-prep-sqs-lambda`.

4. Start the page, and leave it running:

   ```
   vp run dev
   ```

   Open http://localhost:3000.

5. Click **Restock to 10**, then **Place order**. The order shows `waiting for review`.

6. Click **Approve**. Over a few seconds the status goes to `approved`, `charged`, `reserved`, then `completed`. You should end with 1 charge, 0 refunds and 1 email.

7. Place another order and click **Reject**. It stops at `rejected`, with no charge.

## Break it

A failed step is tried again after about 30 seconds. After three tries, SQS gives up on it.

1. **Slow payment.** Set Payment to **Go slow**. Place an order and approve it. It stays at `approved` because the Lambda gives up after 10 seconds. Set Payment back to **Works normally** and wait. The next try completes the order with 1 charge.

2. **Crash after the charge.** Set Payment to **Die halfway (once)**. Place an order and approve it. The card is charged, then the process dies before it can save that fact. About 30 seconds later the order completes, with **2 charges**.

3. **The same message twice.** Place an order, but approve it from a second terminal instead:

   ```
   vp run sqs-lambda#order approve-twice <order-id>
   ```

   Two Lambdas usually run at the same moment, and both see `approved`. Look for 2 charges and 2 emails. If you only see 1 of each, one Lambda finished first, so try again.

4. **Sold out.** Click **Sell out**. Place an order and approve it. It ends at `refunded`, with 1 charge and 1 refund. Click **Restock to 10** when you're done.

5. **Restart while an order waits.** Place an order. Stop `vp run dev` with Ctrl+C, start it again, then approve the order. It completes, because its status was saved in a table.

6. **Nobody reviews the order.** Place an order and leave it alone for 5 minutes. It changes to `timed out`.

7. **Approve at the last second.** Place an order, wait, and click **Approve** as close to the 5-minute mark as you can. It either completes or times out, never both.

8. **Find out why an order is stuck.** Set Email to **Fail**. Place an order, approve it, and wait 2 minutes. It stays at `reserved`: the customer has paid and has no email. Now try to answer "where is this order, and why is it stuck?"
   - The page only shows the last status that was saved.
   - In the AWS console, open **SQS** and find `sa-prep-sqs-lambda-steps-dead-letters`. The stuck message is there, but not the reason.
   - Open **CloudWatch**, then the log group `/aws/lambda/sa-prep-sqs-lambda-worker`, and search for the order ID. Read the error next to each try.

9. **Fix the stuck order.** Set Email to **Works normally**. On the dead-letter queue's page in the console, choose **Start DLQ redrive**, then **DLQ redrive**. The order completes.

## Look at the code

Start in `builds/1-sqs-lambda/src`.

1. `orders.ts`: placing and approving an order. Each one does two things, saving a status and sending a message. Read the comments about what happens if it crashes between them.

2. `steps.ts`: the order process. Notice that no single function shows the whole process. You have to follow it from one `sendStep` to the next.

3. `steps.ts` again, at `chargeCard`: find the line where the crash in step 2 of "Break it" happened. Checking the status first doesn't prevent the double charge.

4. `status-table.ts`: look at `moveOrder`. The `ConditionExpression` is what stops an order from being both approved and timed out.

5. `queue.ts`: the 5-minute timeout is a delayed message. SQS can't delay one for more than 15 minutes.

6. `worker.ts`: the whole Lambda. It has no retry code, so look for where the retries come from in the next file.

7. `infra/lib/sqs-lambda-stack.ts`: find `visibilityTimeout` and `maxReceiveCount`. The retry rules live here, away from the code they affect.

8. `shared/src/switches.ts`: how the fake services misbehave. Every stage uses these same services.

## Make a note of

Write your answers in `builds/1-sqs-lambda/NOTES.md`.

- How much of this code is about orders, and how much is about recovering from failure?
- How long did it take to find out why the order was stuck? What would that be like with 10,000 orders?
- What would you have to change to give reviewers 24 hours instead of 5 minutes?
- What would you have to change to add a new step between payment and stock, while orders are in progress?
- How would you stop the double charge? Would a workflow engine fix it, or does the payment service have to help?
- If a customer showed you this design, what would you ask them first?

## Tear it down

Do this when you've finished with Stage 1. It deletes the tables and everything in them:

```
vp run infra#destroy --all
```
