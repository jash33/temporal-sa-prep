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

1. **Slow payment.** Set Payment to **Go slow**. Place an order and approve it. It stays at `approved`, because each request times out after 10 seconds. Set Payment back to **Works normally** and wait. The next try completes the order with 1 charge.

2. **Crash after the charge.** Set Payment to **Die halfway (once)**. Place an order and approve it. The card is charged, then the process dies before it can save that fact. About 30 seconds later the order completes, with **2 charges**.

3. **The same message twice.** Place an order, but approve it from a second terminal instead:

   ```
   vp run order sqs-lambda approve-twice <order-id>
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

4. `shared/src/status-table.ts`: look at `moveOrder`. The `ConditionExpression` is what stops an order from being both approved and timed out.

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

This deletes Stage 1's queue, Lambda and orders. It leaves the shared tables, because Stage 2 uses them:

```
vp run infra#destroy SqsLambda
```

---

# Stage 2: Manual process with Kafka

## Run it

1. Start Docker Desktop, then start Kafka:

   ```
   docker compose up -d kafka
   ```

2. Deploy the status table. It's the only new thing on AWS:

   ```
   vp run infra#deploy Kafka
   ```

3. Start the services, and leave them running. Wait for `Services ready`:

   ```
   vp run kafka-events#services
   ```

4. In a second terminal, start the page with `vp run dev`. Open http://localhost:3000 and choose **Stage 2: Kafka**.

5. Click **Restock to 10**, place an order and approve it. It ends at `completed`, with 1 charge and 1 email, just like Stage 1.

6. Look at the services' terminal. Each line shows which service picked up which event.

## Break it

A failed event is tried again after 5 seconds. After three tries, our own code moves it to a dead-letter topic.

1. **Slow payment.** Set Payment to **Go slow**. Place an order and approve it. When you see it fail in the terminal, set Payment back to **Works normally**. It completes with 1 charge.

2. **Crash after the charge.** Set Payment to **Die halfway (once)**. Place an order and approve it. This time all the services stop, because they share a process. Start them again. Kafka can take 30 seconds to notice that the old ones are gone. The order then completes, with **2 charges**, the same as Stage 1.

3. **The same message twice.** Place an order, then approve it with:

   ```
   vp run order kafka approve-twice <order-id>
   ```

   This time you get 1 charge. Both events have the same key, so Kafka hands them out one after the other. The second one finds the work already done.

4. **Sold out.** Click **Sell out**, place an order and approve it. It ends at `refunded`. Click **Restock to 10** when you're done.

5. **Restart while an order waits.** Place an order. Stop the services, start them again, then approve it. It completes.

6. **Nobody reviews the order.** Place an order and leave it. It times out after 5 to 6 minutes, not exactly 5, because the job only looks once a minute.

7. **Approve at the last second.** Place an order, wait, and approve it as close to 5 minutes as you can. It either completes or times out, never both.

8. **One bad order holds up others.** Set Payment to **Fail**. Place five orders and approve them all quickly. Watch the terminal: orders in the same partition wait for the one in front to use up its three tries. Set Payment back to **Works normally** when you've seen it.

9. **Find out why an order is stuck.** Set Email to **Fail**. Place an order, approve it, and wait until the terminal says `gave up`. The page only shows `reserved`. The reason is only in the terminal, so imagine finding it across three services' logs.

10. **Fix the stuck orders.** Set Email to **Works normally**, then run the script we had to write for this:

    ```
    vp run kafka-events#redrive
    ```

    The stuck orders move on, including any from step 8. Press Ctrl+C when they have.

## Look at the code

Start in `builds/2-kafka/src`.

1. `events.ts`: events say what happened. In Stage 1, messages said what to do next.

2. `payment-service.ts`, `inventory-service.ts` and `email-service.ts`: try to work out the whole order process from these. No file describes it.

3. `payment-service.ts`: compare `chargeCard` with the one in Stage 1's `steps.ts`. The status checks are the same.

4. `consumer.ts`: retries and dead letters, by hand. SQS gave us both.

5. `timeout-job.ts`: the scheduled job. It reads every order, every minute, to find a few old ones.

6. `redrive.ts`: a script that exists only because Kafka has no button for this.

7. `shared/src/kafka.ts`: look at `publish`. The key is the order ID, which is what keeps an order's events in sequence.

## Make a note of

Write your answers in `builds/2-kafka/NOTES.md`.

- What did Kafka do better than SQS? What did it do worse?
- What was Kafka never going to do for you, that you had to write?
- If a new team wanted to react to "card charged", how easy would that be? How would it be in Stage 1?
- Who would know if the scheduled job stopped running?
- Which parts of this would you keep, and which would you replace with a workflow engine?
- What would you ask a customer who says "we already use Kafka for that"?

## Tear it down

```
vp run infra#destroy Kafka
```

Stop the services with Ctrl+C. Leave the Kafka container running if you're going on to Stage 4.

---

# Stage 3: Replace it with Step Functions

This stage is short on purpose: only the successful path and the fraud review.

## Run it

1. Deploy it:

   ```
   vp run infra#deploy StepFunctions
   ```

2. Start the page with `vp run dev` and choose **Stage 3: Step Functions**.

3. Click **Restock to 10** and place an order. In the AWS console, open **Step Functions**, then `sa-prep-orders`, then your order. The diagram shows it paused at `WaitForReview`.

4. Approve the order on the page and watch the diagram move. It ends at `completed`.

5. Place an order and leave it for 5 minutes. It changes to `timed out`.

## Look at the code

1. `infra/lib/step-functions-stack.ts`: look at `defineOrderProcess`. For the first time, the whole process is in one place. Notice that it's in the infrastructure code, away from the rest of the application.

2. The same file, at `waitForReview`: the wait and the 5-minute limit are settings. There's no scheduled job and no delayed message.

3. The same file, at `task`: retries are one line.

4. `builds/3-step-functions/src/worker.ts`: small functions with no status checks. The state machine keeps track of where each order is.

5. `builds/3-step-functions/src/orders.ts`: look at `reviewOrder`. We have to store a token for every waiting order, and send it back.

6. What's gone since Stages 1 and 2: the status table, the status checks, and the code that decides what comes next.

## Make a note of

Write your answers in `builds/3-step-functions/NOTES.md`.

- What did this fix that hurt in Stages 1 and 2?
- How would you run or test this process on your laptop?
- How would you add a loop, or a rule with several conditions? Would you rather write it here or in TypeScript?
- What would a customer have to change to move this to another cloud?
- When would you tell a customer that Step Functions is good enough?

## Tear it down

```
vp run infra#destroy StepFunctions
```

---

# Stage 4: Replace it with Temporal

## Run it

1. Start Kafka and the Temporal dev server:

   ```
   docker compose up -d
   ```

   Open http://localhost:8233. This is Temporal's own page, where you can see every Workflow.

2. The fake services still keep their data on AWS. If you've destroyed the shared tables, bring them back:

   ```
   vp run infra#deploy Shared
   ```

3. Start the worker, and leave it running:

   ```
   vp run temporal-orders#worker
   ```

4. In a second terminal, start the bridge to Kafka, and leave it running:

   ```
   vp run temporal-orders#kafka-bridge
   ```

5. In a third terminal, start the page with `vp run dev`. Choose **Stage 4: Temporal**.

6. Click **Restock to 10** and place an order. Click the order's ID to open it in Temporal.

7. Approve the order. It ends at `completed`. In Temporal, look through the history: every step is there, with what went in and what came out.

## Break it

A failed step is tried again until it works. There's no dead-letter queue.

1. **Slow payment.** Set Payment to **Go slow**. Place an order and approve it. Open it in Temporal and find the pending Activity, with its error and number of tries. Set Payment back to **Works normally**. It completes with 1 charge.

2. **Crash after the charge.** Set Payment to **Die halfway (once)**. Place an order and approve it. The worker stops. Start it again and wait about 20 seconds. The order completes, with **2 charges**. Temporal knows the step never reported back, so it runs it again. It can't know that the card was already charged. Only the payment service can.

3. **The same message twice.** Place an order, then run:

   ```
   vp run order temporal approve-twice <order-id>
   ```

   You get 1 charge.

4. **Sold out.** Click **Sell out**, place an order and approve it. It ends at `refunded`. Click **Restock to 10** when you're done.

5. **Approve while the worker is off.** Place an order, wait for it to appear, then stop the worker. Approve the order. Nothing happens, but nothing is lost. Start the worker again and the order carries on.

6. **Nobody reviews the order.** Place an order, then stop the worker for a few minutes. Start it again before the 5 minutes are up. It still times out at 5 minutes, because Temporal keeps the timer, not the worker.

7. **Approve at the last second.** Place an order, wait, and approve it as close to 5 minutes as you can. It either completes or times out, never both.

8. **Kafka is unreachable.** Place an order and wait for it to appear. Stop the bridge, then approve the order. It stops at `reserved` after the email is sent. Start the bridge, and the last step finishes.

9. **Find out why an order is stuck, then fix it.** Set Email to **Fail**. Place an order and approve it. Open it in Temporal. The step, the error and the number of tries are all on one page. Set Email to **Works normally**. The order fixes itself, with nothing to redrive.

## Look at the code

Start in `builds/4-temporal/src`.

1. `workflow.ts`: read `orderProcess` from top to bottom. This is everything that was spread across `steps.ts`, three Kafka services, a scheduled job and a state machine.

2. The same file, at `condition`: the wait and the timeout. To give reviewers 24 hours, you'd change one number.

3. The same file, at `if (!reserved)`: the refund is an ordinary `if`.

4. The same file, at `proxyActivities`: the retry rules, next to the code they affect.

5. `activities.ts`: the same fake services as every other build, with nothing added.

6. `worker.ts`: it holds no state, so you can stop it at any time.

7. `kafka-bridge.ts`: Kafka hasn't gone. It still brings orders in and announces finished ones. It just doesn't run the process anymore. `KAFKA_TASK_QUEUE` is what sends the last step back to your laptop.

8. What's gone since Stages 1 and 2: the status table, the status checks, the timeout job, the dead letters and the redrive script.

9. What's new: rules for Workflow code. `workflow.ts` can't read the clock, call an API or use random numbers in the usual way, because Temporal may run it again to rebuild its state. That's why those things live in Activities.

## Make a note of

Write your answers in `builds/4-temporal/NOTES.md`.

- Which files from Stages 1 and 2 have no equivalent here?
- What did you gain compared with Step Functions? What did you give up?
- What new thing would a customer have to run, or pay for?
- Suppose you add a new step while orders are in progress. What could go wrong? Look up "versioning" in the Temporal docs.
- The double charge still happened. How would you explain that honestly to a customer, and what would you suggest?
- For which of your past projects would this have been too much?

## Fix the double charge (optional)

1. Give `charge` in `shared/src/payment.ts` a stable ID for the payment, such as `charge-<order-id>`, and use it as `paymentId`. Saving the same payment twice then leaves one record.
2. Run "Crash after the charge" again. You should see 1 charge.
3. Think about which other stages that also fixed.

## Move the worker to AWS (optional)

This costs money while it's running, so tear it down afterwards.

1. In Temporal Cloud, create a new namespace that uses API keys, and create a key.

2. In `.env`, fill in the three `TEMPORAL_` settings.

3. In the AWS console, open **Secrets Manager**, in the same region as `.env`. Store the API key as a plaintext secret called `sa-prep/temporal-api-key`.

4. Deploy the worker. This builds a Docker image, so Docker must be running:

   ```
   vp run infra#deploy TemporalWorker
   ```

5. Stop the worker on your laptop. Restart the bridge and the page, so they use Temporal Cloud too.

6. Place an order and approve it. The steps now run on ECS, except the last one, which runs on your laptop because only it can reach Kafka.

7. Look at `infra/lib/temporal-worker-stack.ts`. The worker has no open ports. It only connects out, which is often a customer's first security question.

## Tear it down

This deletes everything on AWS from every stage, except the API key secret, which you delete in the console:

```
vp run infra#destroy --all
```

To go back to the dev server, remove the `TEMPORAL_` settings from `.env`. Stop the containers when you've finished with Stage 5.

---

# Stage 5: A durable AI agent

A support agent handles one request: "My hoodie never arrived. Please refund me." You'll run the same agent three ways. The model decides which tools to use, so your runs may not match these steps exactly.

## Run it

1. Add `OPENAI_API_KEY` to `.env`. Each run makes a few small calls to OpenAI, which cost money.

2. Run the plain loop. Type `y` when it asks for approval:

   ```
   node --env-file=.env agent/src/plain-loop.ts
   ```

   It looks up the order, tracks the package, refunds it, then replies to the customer.

3. Run the loop that saves its progress, the same way:

   ```
   node --env-file=.env agent/src/saved-loop.ts
   ```

4. For the Temporal version, start the dev server and the worker:

   ```
   docker compose up -d temporal
   node --env-file=.env agent/src/temporal/worker.ts
   ```

5. In a second terminal, start the agent:

   ```
   node --env-file=.env agent/src/temporal/client.ts start
   ```

   Open the link it prints. Watch the model calls and tools appear in the history.

6. When it's waiting for approval, approve it from a third terminal:

   ```
   node --env-file=.env agent/src/temporal/client.ts approve
   ```

## Break it

Each refund adds a line to `agent/data/refunds.log`. Delete that file before each step here.

1. **Crash the plain loop after the refund.** Run it and approve the refund. As soon as you see `Refund sent`, press Ctrl+C. Run it again and approve again. It starts from the beginning, pays for every model call again, and `refunds.log` has **2 refunds**.

2. **Crash the saved loop after the refund.** Do the same with `saved-loop.ts`. The second run carries on from where it stopped and there's 1 refund. But you had to notice the crash and run it again, and the manager was asked twice.

3. **Crash Temporal after the refund.** Start the agent and approve it. As soon as the worker says `Refund sent`, press Ctrl+C in the worker's terminal. Start the worker again and wait about 20 seconds. The agent finishes by itself, there's 1 refund, and nobody is asked twice.

4. **Close everything while it waits for approval.** Start the agent and wait until it needs approval. Stop both the worker and the `start` command. Take a break. Start the worker, then approve. It finishes.

5. **Try that with the other two.** Stop `plain-loop.ts` at the approval question, then run it again. What did it forget? Now do the same with `saved-loop.ts`.

6. **Break the model.** Change `OPENAI_API_KEY` in `.env` to a wrong value, restart the worker and start the agent. It fails straight away, because retrying can't fix a bad key. A rate limit would be retried.

## Look at the code

Start in `agent/src`.

1. `plain-loop.ts`: look at `runAgent`. This is all an agent is: ask the model, run the tools it picks, add the results to the conversation, repeat.

2. `support/model.ts`: one call to the model. The whole conversation is sent every time, because the model remembers nothing.

3. `support/tools.ts`: the model never runs a tool. It asks for one by name, and our code runs it.

4. `saved-loop.ts`: compare it with `plain-loop.ts`. Find everything that was added to survive a crash. Look at `findUnansweredCalls`, and think about how you'd have found that bug.

5. `temporal/workflow.ts`: compare it with `plain-loop.ts` too. The loop is nearly the same, with no saving or loading.

6. `temporal/workflow.ts`, at `condition`: waiting for a person. Compare it with `support/ask-manager.ts`, which needs the program to stay open.

7. `support/refunds.ts`: this is what prevents the second refund. The model's `call_id` stays the same when a step is retried. It works for the saved loop and Temporal, but not for the plain loop, which asks the model again and gets a new ID.

8. Now that you've read a hand-written loop, look at [Temporal's integration for the OpenAI Agents SDK](https://github.com/temporalio/ai-integrations/tree/main/typescript/openai-agents), and see what it does for you.

## Make a note of

Write your answers in `agent/NOTES.md`.

- What would `saved-loop.ts` still need before you'd trust it with 1,000 customers at once?
- Who restarts each version after a crash?
- How would you find out what an agent did last Tuesday, and why?
- Why does the model call belong in an Activity and not in the Workflow?
- The conversation grows on every turn, and Temporal records all of it. What limit might a long-running agent reach? Look up "Continue-As-New" and "payload size" in the Temporal docs.
- When is the plain loop good enough?

## Tear it down

```
docker compose down --volumes
```
