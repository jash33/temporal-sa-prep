import { useCallback, useEffect, useState } from 'react';
import type { PageState } from 'web-server/page-state';
import * as api from './api.ts';
import { OrderTable } from './OrderTable.tsx';
import { ServiceControls } from './ServiceControls.tsx';

const REFRESH_MS = 1_000;

export function App() {
  const [builds, setBuilds] = useState<api.BuildOption[]>([]);
  const [build, setBuild] = useState('sqs-lambda');
  const [state, setState] = useState<PageState>();
  const [error, setError] = useState<string>();

  /** Runs an API call and shows its error, if there is one. */
  const run = useCallback(async (action: () => Promise<unknown>) => {
    try {
      await action();
      setError(undefined);
    } catch (error) {
      setError((error as Error).message);
    }
  }, []);

  useEffect(() => {
    void run(async () => setBuilds(await api.getBuilds()));
  }, [run]);

  useEffect(() => {
    let current = true; // Ignore answers that arrive after switching builds.
    setState(undefined);
    setError(undefined);

    const refresh = async () => {
      const latest = await api.getPageState(build);
      if (current) setState(latest);
    };
    refresh().catch((error: Error) => setError(error.message));
    const timer = setInterval(() => refresh().catch(console.error), REFRESH_MS);

    return () => {
      current = false;
      clearInterval(timer);
    };
  }, [build]);

  return (
    <main>
      <header>
        <h1>Order lab</h1>
        <select aria-label="Build" value={build} onChange={(event) => setBuild(event.target.value)}>
          {builds.map(({ id, title }) => (
            <option key={id} value={id}>
              {title}
            </option>
          ))}
        </select>
        <button className="primary" onClick={() => run(() => api.placeOrder(build))}>
          Place order
        </button>
      </header>

      {error && <p className="error">{error}</p>}

      {state && (
        <>
          <ServiceControls
            stock={state.stock}
            switches={state.switches}
            onSetStock={(units) => run(() => api.setStock(units))}
            onSetSwitch={(service, mode) => run(() => api.setSwitch(service, mode))}
          />
          <OrderTable
            orders={state.orders}
            onReview={(orderId, decision) => run(() => api.reviewOrder(build, orderId, decision))}
          />
        </>
      )}
    </main>
  );
}
