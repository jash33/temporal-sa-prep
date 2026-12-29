// Calls to the local server.
import type { Decision } from 'shared/order-process';
import type { Mode, Service } from 'shared/switches';
import type { PageState } from 'web-server/page-state';

export interface BuildOption {
  id: string;
  title: string;
}

async function request<T>(method: string, path: string, body?: object): Promise<T> {
  const response = await fetch(`/api${path}`, {
    method,
    headers: { 'Content-Type': 'application/json' },
    body: body && JSON.stringify(body),
  });
  const result = await response.json();
  if (!response.ok) throw new Error(result.error);
  return result;
}

export const getBuilds = () => request<BuildOption[]>('GET', '/builds');

export const getPageState = (build: string) => request<PageState>('GET', `/builds/${build}`);

export const placeOrder = (build: string) => request('POST', `/builds/${build}/orders`);

export const reviewOrder = (build: string, orderId: string, decision: Decision) =>
  request('POST', `/builds/${build}/orders/${orderId}/review`, { decision });

export const setSwitch = (service: Service, mode: Mode) =>
  request('PUT', `/switches/${service}`, { mode });

export const setStock = (units: number) => request('PUT', '/stock', { units });
