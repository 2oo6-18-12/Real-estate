const calculatorForm = document.getElementById('calculatorForm');
const calcNote = document.getElementById('calcNote');
const defaultNote = calcNote.textContent;

function readNumber(id) {
  const value = document.getElementById(id).value;
  return value === '' ? NaN : Number(value);
}

function showResult(id, text) {
  document.getElementById(id).textContent = text;
}

function calculateReturns({ price, costs, rent, expenses, vacancy }) {
  const investment = price + costs;
  const annual = 12 * rent * (1 - vacancy / 100);
  const net = annual - expenses;
  return {
    investment,
    annual,
    net,
    grossYield: (100 * annual) / investment,
    netYield: (100 * net) / investment,
    payback: net > 0 ? investment / net : null,
  };
}

function updateCalculator() {
  const numbers = {
    price: readNumber('calcPrice'),
    costs: readNumber('calcCosts'),
    rent: readNumber('calcRent'),
    expenses: readNumber('calcExpenses'),
    vacancy: readNumber('calcVacancy'),
  };
  const isValid =
    Object.values(numbers).every(function (value) {
      return Number.isFinite(value) && value >= 0;
    }) &&
    numbers.vacancy <= 100 &&
    numbers.price + numbers.costs > 0;

  if (!isValid) {
    ['calcNetYield', 'calcInvestment', 'calcAnnual', 'calcNet', 'calcGrossYield', 'calcPayback'].forEach(
      function (id) {
        showResult(id, '-');
      },
    );
    calcNote.textContent =
      'Fill in every field with a positive number. Time without a tenant is between 0 and 100%.';
    return;
  }

  const result = calculateReturns(numbers);
  const money = function (value) {
    return Math.round(value).toLocaleString() + ' DZD';
  };
  showResult('calcNetYield', result.netYield.toFixed(2) + '%');
  showResult('calcInvestment', money(result.investment));
  showResult('calcAnnual', money(result.annual));
  showResult('calcNet', money(result.net));
  showResult('calcGrossYield', result.grossYield.toFixed(2) + '%');
  showResult(
    'calcPayback',
    result.payback === null ? 'Never with these numbers' : result.payback.toFixed(1) + ' years',
  );
  calcNote.textContent = defaultNote;
}

calculatorForm.addEventListener('input', updateCalculator);
calculatorForm.addEventListener('submit', function (event) {
  event.preventDefault();
});
updateCalculator();

const listingChoice = document.getElementById('calcListing');
fetch((globalThis.HE_API_ORIGIN || '') + '/api/properties?type=sale')
  .then(async (response) => {
    if (!response.ok) throw Error();
    for (const item of (await response.json()).data) {
      listingChoice.add(new Option(item.title + ' · ' + item.location, String(item.price)));
    }
  })
  .catch(() => {
    listingChoice.options[0].text = 'Listings unavailable · enter your own price';
  });
listingChoice.addEventListener('change', () => {
  if (listingChoice.value) document.getElementById('calcPrice').value = listingChoice.value;
  updateCalculator();
});
document.getElementById('calcPrice').addEventListener('input', () => {
  listingChoice.selectedIndex = 0;
});
