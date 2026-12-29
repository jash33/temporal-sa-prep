// The switches that break the fake services on purpose.
import { setTimeout as sleep } from 'node:timers/promises';
import { REQUEST_TIMEOUT_MS, RESPONSE_MS, TABLES } from './config.ts';
import { db } from './dynamo.ts';

export type Service = 'payment' | 'inventory' | 'email';

/**
 * off:  works normally
 * fail: throws an error every time
 * slow: takes so long that the request times out
 * die:  does the work, then kills the process before it can report back (once)
 */
export type Mode = 'off' | 'fail' | 'slow' | 'die';

export async function getSwitch(service: Service): Promise<Mode> {
  const { Item } = await db.get({
    TableName: TABLES.switches,
    Key: { service },
    ConsistentRead: true,
  });
  return Item?.mode ?? 'off';
}

export async function setSwitch(service: Service, mode: Mode): Promise<void> {
  await db.put({ TableName: TABLES.switches, Item: { service, mode } });
}

/** Does a fake service's work, misbehaving if its switch says so. */
export async function runService<T>(service: Service, work: () => Promise<T>): Promise<T> {
  const mode = await getSwitch(service);

  if (mode === 'fail') throw new Error(`The ${service} service is down`);
  if (mode === 'slow') {
    await sleep(REQUEST_TIMEOUT_MS);
    throw new Error(`The ${service} service took too long to answer`);
  }
  await sleep(RESPONSE_MS);

  const result = await work();

  if (mode === 'die') {
    await setSwitch(service, 'off');
    console.error(`The ${service} service did its work, then the process died`);
    process.exit(1);
  }
  return result;
}
