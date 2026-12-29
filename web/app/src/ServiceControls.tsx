// The stock count, and the switches that break the fake services.
import type { Mode, Service } from 'shared/switches';

const SERVICES: Service[] = ['payment', 'inventory', 'email'];

const MODES: Record<Mode, string> = {
  off: 'Works normally',
  fail: 'Fail',
  slow: 'Go slow',
  die: 'Die halfway (once)',
};

interface Props {
  stock: number;
  switches: Record<Service, Mode>;
  onSetStock: (units: number) => void;
  onSetSwitch: (service: Service, mode: Mode) => void;
}

export function ServiceControls({ stock, switches, onSetStock, onSetSwitch }: Props) {
  return (
    <section className="controls">
      {SERVICES.map((service) => (
        <label key={service} className={switches[service] === 'off' ? '' : 'broken'}>
          {service}
          <select
            value={switches[service]}
            onChange={(event) => onSetSwitch(service, event.target.value as Mode)}
          >
            {Object.entries(MODES).map(([mode, label]) => (
              <option key={mode} value={mode}>
                {label}
              </option>
            ))}
          </select>
        </label>
      ))}

      <div className="stock">
        <span>{stock} in stock</span>
        <button onClick={() => onSetStock(10)}>Restock to 10</button>
        <button onClick={() => onSetStock(0)}>Sell out</button>
      </div>
    </section>
  );
}
