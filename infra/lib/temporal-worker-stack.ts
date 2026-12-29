// Stage 4, optional: runs the Temporal worker on ECS Fargate. It only makes
// outgoing connections, to Temporal Cloud and AWS, so no ports are open.
import { RemovalPolicy, Stack, type StackProps } from 'aws-cdk-lib';
import { SubnetType, Vpc } from 'aws-cdk-lib/aws-ec2';
import { Platform } from 'aws-cdk-lib/aws-ecr-assets';
import {
  Cluster,
  ContainerImage,
  FargateService,
  FargateTaskDefinition,
  LogDrivers,
  Secret as EcsSecret,
} from 'aws-cdk-lib/aws-ecs';
import { LogGroup, RetentionDays } from 'aws-cdk-lib/aws-logs';
import { Secret } from 'aws-cdk-lib/aws-secretsmanager';
import type { Construct } from 'constructs';
import path from 'node:path';
import type { SharedStack } from './shared-stack.ts';

/** Created by hand, so the key is never in this code. See Stage 4 of the README. */
const API_KEY_SECRET = 'sa-prep/temporal-api-key';
const REPO_ROOT = path.join(import.meta.dirname, '../..');

interface TemporalWorkerStackProps extends StackProps {
  shared: SharedStack;
  temporalAddress: string;
  temporalNamespace: string;
}

export class TemporalWorkerStack extends Stack {
  constructor(scope: Construct, id: string, props: TemporalWorkerStackProps) {
    const { shared, temporalAddress, temporalNamespace, ...stackProps } = props;
    super(scope, id, stackProps);

    // Public subnets with no NAT gateway, which keeps the cost down.
    const vpc = new Vpc(this, 'Vpc', {
      maxAzs: 2,
      natGateways: 0,
      subnetConfiguration: [{ name: 'public', subnetType: SubnetType.PUBLIC }],
    });

    const task = new FargateTaskDefinition(this, 'Task', { cpu: 512, memoryLimitMiB: 1024 });
    shared.grantServices(task.taskRole);

    const apiKey = Secret.fromSecretNameV2(this, 'ApiKey', API_KEY_SECRET);
    task.addContainer('Worker', {
      image: ContainerImage.fromAsset(REPO_ROOT, {
        file: 'builds/4-temporal/Dockerfile',
        platform: Platform.LINUX_AMD64,
      }),
      environment: {
        TEMPORAL_ADDRESS: temporalAddress,
        TEMPORAL_NAMESPACE: temporalNamespace,
      },
      secrets: { TEMPORAL_API_KEY: EcsSecret.fromSecretsManager(apiKey) },
      logging: LogDrivers.awsLogs({
        streamPrefix: 'worker',
        logGroup: new LogGroup(this, 'WorkerLogs', {
          logGroupName: '/ecs/sa-prep-temporal-worker',
          retention: RetentionDays.ONE_WEEK,
          removalPolicy: RemovalPolicy.DESTROY,
        }),
      }),
    });

    new FargateService(this, 'Service', {
      cluster: new Cluster(this, 'Cluster', { vpc }),
      taskDefinition: task,
      desiredCount: 2,
      minHealthyPercent: 50,
      assignPublicIp: true,
      circuitBreaker: { rollback: true },
    });
  }
}
