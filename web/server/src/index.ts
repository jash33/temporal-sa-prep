// The page's API. It runs on the laptop and holds the AWS credentials, so the
// browser never sees them.
import { serve } from '@hono/node-server';
import { Hono } from 'hono';
import { setStock } from 'shared/inventory';
import type { Decision } from 'shared/order-process';
import { setSwitch, type Mode, type Service } from 'shared/switches';
import { builds, findProcess } from './builds.ts';
import { getPageState } from './page-state.ts';

const PORT = 3001;
const app = new Hono();

app.get('/api/builds', (c) => c.json(builds.map(({ id, title }) => ({ id, title }))));

app.get('/api/builds/:build', async (c) => {
  return c.json(await getPageState(findProcess(c.req.param('build'))));
});

app.post('/api/builds/:build/orders', async (c) => {
  const orderId = await findProcess(c.req.param('build')).placeOrder();
  return c.json({ orderId });
});

app.post('/api/builds/:build/orders/:orderId/review', async (c) => {
  const { build, orderId } = c.req.param();
  const { decision } = await c.req.json<{ decision: Decision }>();

  const reviewed = await findProcess(build).reviewOrder(orderId, decision);
  if (!reviewed) return c.json({ error: `${orderId} is not waiting for review` }, 409);
  return c.json({ orderId });
});

app.put('/api/switches/:service', async (c) => {
  const { mode } = await c.req.json<{ mode: Mode }>();
  await setSwitch(c.req.param('service') as Service, mode);
  return c.json({ mode });
});

app.put('/api/stock', async (c) => {
  const { units } = await c.req.json<{ units: number }>();
  await setStock(units);
  return c.json({ units });
});

app.onError((error, c) => {
  console.error(error);
  return c.json({ error: error.message }, 500);
});

serve({ fetch: app.fetch, port: PORT, hostname: '127.0.0.1' }, () => {
  console.log(`API ready on http://127.0.0.1:${PORT}`);
});
