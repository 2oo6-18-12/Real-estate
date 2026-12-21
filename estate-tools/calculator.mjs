import { calculate } from './returns.mjs';
import { submit, node } from './client.mjs';
submit(({ currency, ...fields }) => {
  const out = document.querySelector('dl');
  out.replaceChildren();
  const v = calculate(
    Object.fromEntries(Object.entries(fields).map(([k, x]) => [k, Number(x)]))
  );
  for (const [key, label, unit] of [
    ['investment', 'Total initial investment', currency],
    ['annual', 'Annual rent after vacancy', currency],
    ['net', 'Net annual operating income', currency],
    ['grossYield', 'Gross annual yield', '%'],
    ['netYield', 'Net annual yield', '%'],
    ['payback', 'Simple payback', 'years'],
  ])
    out.append(
      node('dt', label),
      node(
        'dd',
        v[key] == null
          ? 'No positive payback'
          : v[key].toLocaleString(undefined, { maximumFractionDigits: 2 }) +
              ' ' +
              unit
      )
    );
});
