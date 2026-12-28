const estimateForm = document.getElementById('estimateForm');
estimateForm.addEventListener('submit', async (event) => {
  event.preventDefault();
  const output = document.getElementById('results');
  const notice = document.getElementById('notice');
  const input = Object.fromEntries(new FormData(estimateForm));
  for (const field of estimateForm.querySelectorAll('input[type=number]'))
    input[field.name] = field.valueAsNumber;
  output.replaceChildren();
  notice.textContent = 'Calculating…';
  try {
    const response = await fetch((globalThis.HE_API_ORIGIN || '') + '/api/valuation', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(input),
    });
    if (!response.ok) throw Error('Check the property details and try again.');
    const value = await response.json();
    const label = (n) => n.toLocaleString() + ' DZD' + (value.period === 'month' ? ' / month' : '');
    const price = document.createElement('strong');
    price.textContent = label(value.estimate);
    const interval = document.createElement('p');
    interval.textContent =
      '90% synthetic prediction interval · ' + label(value.lower) + ' – ' + label(value.upper);
    output.append(price, interval);
    notice.textContent = [
      input.city,
      input.category,
      input.area + ' m²',
      input.condition,
      input.age + ' years old',
    ].join(' · ');
  } catch (error) {
    notice.textContent = error.message;
  }
});
