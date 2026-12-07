'use strict';

const calculator = document.querySelector('#roi-calculator');
const french = document.documentElement.lang === 'fr';
const locale = french ? 'fr-FR' : 'en-IE';
const euros = new Intl.NumberFormat(locale, {
  style: 'currency',
  currency: 'EUR',
  maximumFractionDigits: 2,
});
const numbers = new Intl.NumberFormat(locale, { maximumFractionDigits: 2 });
const percentages = new Intl.NumberFormat(locale, {
  style: 'percent',
  maximumFractionDigits: 2,
});

function showEstimate() {
  const values = {};
  for (const input of calculator.querySelectorAll('input')) {
    values[input.name] = input.validity.valid ? input.valueAsNumber : null;
  }

  const { assessments, minutes, rate, reduction, service, integration } = values;
  const yearlyHours = [assessments, minutes].includes(null) ? null : assessments * minutes * 12 / 60;
  const review = yearlyHours === null || rate === null ? null : yearlyHours * rate;
  const recovered = yearlyHours === null || reduction === null ? null : yearlyHours * reduction / 100;
  const capacity = recovered === null || rate === null ? null : recovered * rate;
  const totalCost = service === null || integration === null ? null : service + integration;
  const net = capacity === null || totalCost === null ? null : capacity - totalCost;
  const breakEven = review === null || totalCost === null ? null : totalCost / review;

  const results = [
    ['reviewCost', review, euros],
    ['timeRecovered', recovered, numbers],
    ['capacityValue', capacity, euros],
    ['netValue', net, euros],
    ['breakEven', breakEven, percentages],
  ];

  for (const [name, value, formatter] of results) {
    document.getElementById('roi-' + name).value = value === null ? '—' : formatter.format(value);
  }

  const invalid = Array.from(calculator.querySelectorAll('input')).some(input => input.validity.badInput || input.validity.rangeUnderflow || input.validity.rangeOverflow || input.validity.stepMismatch);
  let status = '';
  if (invalid) {
    status = french ? 'Respectez la plage et le pas indiqués pour chaque valeur.' : 'Use the stated range and step for each input.';
  } else if (totalCost === null) {
    status = french ? 'Indiquez les deux coûts pour calculer la valeur nette et le seuil de rentabilité.' : 'Enter both costs to calculate net value and break-even.';
  } else if (breakEven > 0.8) {
    status = french ? 'Le seuil de rentabilité dépasse la réduction maximale modélisée de 80 %.' : 'Break-even is above the maximum modelled reduction of 80%.';
  }

  document.getElementById('roi-status').textContent = status;
}

calculator.addEventListener('input', showEstimate);
calculator.addEventListener('submit', event => event.preventDefault());
showEstimate();
