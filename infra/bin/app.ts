// One stack per build, so each can be deployed and destroyed on its own.
import { App } from 'aws-cdk-lib';
import { KafkaStack } from '../lib/kafka-stack.ts';
import { SharedStack } from '../lib/shared-stack.ts';
import { SqsLambdaStack } from '../lib/sqs-lambda-stack.ts';
import { StepFunctionsStack } from '../lib/step-functions-stack.ts';
import { TemporalWorkerStack } from '../lib/temporal-worker-stack.ts';

const app = new App();

const shared = new SharedStack(app, 'Shared', { stackName: 'sa-prep-shared' });
new SqsLambdaStack(app, 'SqsLambda', { stackName: 'sa-prep-sqs-lambda', shared });
new KafkaStack(app, 'Kafka', { stackName: 'sa-prep-kafka', shared });
new StepFunctionsStack(app, 'StepFunctions', { stackName: 'sa-prep-step-functions', shared });

// Only exists once .env has the Temporal Cloud settings.
const { TEMPORAL_ADDRESS, TEMPORAL_NAMESPACE } = process.env;
if (TEMPORAL_ADDRESS && TEMPORAL_NAMESPACE) {
  new TemporalWorkerStack(app, 'TemporalWorker', {
    stackName: 'sa-prep-temporal-worker',
    shared,
    temporalAddress: TEMPORAL_ADDRESS,
    temporalNamespace: TEMPORAL_NAMESPACE,
  });
}
