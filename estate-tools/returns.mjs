export function calculate({ price, cost, rent, expenses, vacancy }) {
  if (
    ![price, cost, rent, expenses, vacancy].every(
      (n) => Number.isFinite(n) && n >= 0
    ) ||
    vacancy > 100 ||
    price + cost <= 0
  )
    throw Error(
      'Enter a positive investment and a vacancy between 0 and 100%.'
    );
  const investment = price + cost,
    annual = 12 * rent * (1 - vacancy / 100),
    net = annual - expenses;
  return {
    investment,
    annual,
    net,
    grossYield: (100 * annual) / investment,
    netYield: (100 * net) / investment,
    payback: net > 0 ? investment / net : null,
  };
}
