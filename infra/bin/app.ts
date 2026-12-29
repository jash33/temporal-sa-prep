// One stack per build, so each can be deployed and destroyed on its own.
import { App } from 'aws-cdk-lib';
import { SharedStack } from '../lib/shared-stack.ts';
import { SqsLambdaStack } from '../lib/sqs-lambda-stack.ts';

const app = new App();

const shared = new SharedStack(app, 'Shared', { stackName: 'sa-prep-shared' });
new SqsLambdaStack(app, 'SqsLambda', { stackName: 'sa-prep-sqs-lambda', shared });
