// Where Temporal runs. With nothing set in .env, it's the dev server on this
// laptop. With the TEMPORAL_ settings filled in, it's Temporal Cloud.

const { TEMPORAL_ADDRESS, TEMPORAL_NAMESPACE, TEMPORAL_API_KEY } = process.env;

export const namespace = TEMPORAL_NAMESPACE || 'default';

export const connectionOptions = TEMPORAL_API_KEY
  ? { address: TEMPORAL_ADDRESS, apiKey: TEMPORAL_API_KEY, tls: true }
  : { address: 'localhost:7233' };

const UI_URL = TEMPORAL_API_KEY ? 'https://cloud.temporal.io' : 'http://localhost:8233';

export const workflowLink = (workflowId: string) =>
  `${UI_URL}/namespaces/${namespace}/workflows/${workflowId}`;
