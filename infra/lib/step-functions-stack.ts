// Stage 3: the order process as a state machine. The whole flow is defined here,
// in the infrastructure code, and AWS runs it.
import { Duration, RemovalPolicy, Stack, type StackProps } from 'aws-cdk-lib';
import type { IFunction } from 'aws-cdk-lib/aws-lambda';
import {
  Choice,
  Condition,
  DefinitionBody,
  Errors,
  IntegrationPattern,
  JsonPath,
  Pass,
  Result,
  StateMachine,
  TaskInput,
  Timeout,
} from 'aws-cdk-lib/aws-stepfunctions';
import { LambdaInvoke } from 'aws-cdk-lib/aws-stepfunctions-tasks';
import type { Construct } from 'constructs';
import { REVIEW_TIMEOUT_SECONDS } from 'shared/config';
import { STATE_MACHINE, TOKENS_TABLE } from 'step-functions/names';
import { createTable, type SharedStack } from './shared-stack.ts';
import { createWorker } from './worker-function.ts';

interface StepFunctionsStackProps extends StackProps {
  shared: SharedStack;
}

export class StepFunctionsStack extends Stack {
  constructor(scope: Construct, id: string, { shared, ...props }: StepFunctionsStackProps) {
    super(scope, id, props);

    const tokens = createTable(this, 'Tokens', TOKENS_TABLE, 'orderId');
    const worker = createWorker(
      this,
      'sa-prep-step-functions-worker',
      '3-step-functions/src/worker.ts',
    );
    tokens.grantReadWriteData(worker);
    shared.grantServices(worker);

    new StateMachine(this, 'Orders', {
      stateMachineName: STATE_MACHINE,
      definitionBody: DefinitionBody.fromChainable(this.defineOrderProcess(worker)),
      removalPolicy: RemovalPolicy.DESTROY,
    });
  }

  private defineOrderProcess(worker: IFunction) {
    // Pauses here until someone sends the token back, or time runs out.
    const waitForReview = new LambdaInvoke(this, 'WaitForReview', {
      lambdaFunction: worker,
      integrationPattern: IntegrationPattern.WAIT_FOR_TASK_TOKEN,
      payload: TaskInput.fromObject({
        task: 'requestReview',
        orderId: JsonPath.stringAt('$.orderId'),
        token: JsonPath.taskToken,
      }),
      taskTimeout: Timeout.duration(Duration.seconds(REVIEW_TIMEOUT_SECONDS)),
      resultPath: '$.decision',
    });
    waitForReview.addCatch(this.end('TimedOut', 'timed out'), { errors: [Errors.TIMEOUT] });

    const chargeCard = this.task(worker, 'ChargeCard', 'chargeCard');
    const reserveStock = this.task(worker, 'ReserveStock', 'reserveStock', '$.reserved');
    const sendEmail = this.task(worker, 'SendEmail', 'sendEmail');

    // A full version would refund the card when stock runs out.
    const checkStock = new Choice(this, 'InStock?')
      .when(
        Condition.booleanEquals('$.reserved', true),
        sendEmail.next(this.end('Completed', 'completed')),
      )
      .otherwise(this.end('OutOfStock', 'out of stock'));

    return waitForReview.next(
      new Choice(this, 'Approved?')
        .when(
          Condition.stringEquals('$.decision', 'approve'),
          chargeCard.next(reserveStock).next(checkStock),
        )
        .otherwise(this.end('Rejected', 'rejected')),
    );
  }

  /** A step that calls the Lambda, and tries again if it fails. */
  private task(worker: IFunction, id: string, task: string, resultPath = JsonPath.DISCARD) {
    return new LambdaInvoke(this, id, {
      lambdaFunction: worker,
      payload: TaskInput.fromObject({ task, orderId: JsonPath.stringAt('$.orderId') }),
      payloadResponseOnly: true,
      resultPath,
    }).addRetry({ interval: Duration.seconds(10), maxAttempts: 3 });
  }

  private end(id: string, status: string) {
    return new Pass(this, id, { result: Result.fromObject({ status }) });
  }
}
