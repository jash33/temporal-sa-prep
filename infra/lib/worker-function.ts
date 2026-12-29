// A Lambda built from a TypeScript file, with logs that are deleted with the stack.
import { Duration, RemovalPolicy } from 'aws-cdk-lib';
import { Runtime } from 'aws-cdk-lib/aws-lambda';
import { NodejsFunction } from 'aws-cdk-lib/aws-lambda-nodejs';
import { LogGroup, RetentionDays } from 'aws-cdk-lib/aws-logs';
import type { Construct } from 'constructs';
import path from 'node:path';

const BUILDS = path.join(import.meta.dirname, '../../builds');

export function createWorker(scope: Construct, functionName: string, file: string): NodejsFunction {
  return new NodejsFunction(scope, 'Worker', {
    functionName,
    entry: path.join(BUILDS, file),
    runtime: Runtime.NODEJS_24_X,
    memorySize: 256,
    timeout: Duration.seconds(20),
    logGroup: new LogGroup(scope, 'WorkerLogs', {
      logGroupName: `/aws/lambda/${functionName}`,
      retention: RetentionDays.ONE_WEEK,
      removalPolicy: RemovalPolicy.DESTROY,
    }),
  });
}
