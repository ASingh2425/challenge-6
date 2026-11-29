import {compareTravel,travelAirContext,travelOptions} from '/travel-options.mjs';

const section = document.querySelector('#travel-comparison');
const baseline = section.querySelector('#travel-reference');
const distance = section.querySelector('#travel-distance');
const cards = section.querySelector('#travel-options');
const context = section.querySelector('#travel-context');
const status = section.querySelector('#travel-update');
const formatter = new Intl.NumberFormat('en-IN',{maximumFractionDigits:1});
const labels = Object.fromEntries(travelOptions.map(option => [option.id,option.title]));
labels.none = 'No essential trip';
let current;
let apply;
let loading = false;

function element(tag,value,className) {
  const node = document.createElement(tag);
  node.textContent = value;
  if (className) node.className = className;
  return node;
}

function impactText(reference,option,estimate) {
  if (reference === option) return 'Reference trip';
  if (estimate.trips < 0) return '1 private-car round trip avoided';
  if (estimate.trips > 0) return '1 private-car round trip added';
  return 'No change in private-car trips';
}

function render() {
  if (!current) return;
  const air = travelAirContext(current.data.air);
  const mode = current.input.travel;
  context.textContent = 'In your plan: ' + labels[mode] +
    (air === 'high' ? ' · Poor or worse outdoor air' : air === 'uncertain' ? ' · Confirm current outdoor conditions' : '');
  cards.replaceChildren(...travelOptions.map(option => {
    const card = element('article','','travel-card');
    card.dataset.current = String(option.id === mode);
    const estimate = compareTravel(baseline.value,option.id,distance.validity.valid ? distance.valueAsNumber : NaN);
    const label = element('h3',option.title);
    const summary = element('p',impactText(baseline.value,option.id,estimate),'travel-impact');
    if (estimate.kilometres !== null) {
      const sign = estimate.kilometres < 0 ? 'avoided' : 'added';
      summary.append(element('span',formatter.format(Math.abs(estimate.kilometres)) + ' private-car km ' + sign));
    }
    const button = element('button',option.id === mode ? 'In your plan' : 'Use ' + option.title.toLowerCase(),'secondary');
    button.type = 'button';
    button.disabled = loading || option.id === mode;
    button.addEventListener('click',async () => {
      status.textContent = 'Updating the travel plan…';
      const ok = await apply(option.id);
      status.textContent = ok ? 'Travel updated to ' + option.title.toLowerCase() + '.' : 'Travel update didn’t go through. Try again.';
      status.focus({preventScroll:true});
    });
    card.append(label,element('p',option.availability,'travel-availability'),summary,
      element('p',option.exposure,'travel-exposure'));
    if (air === 'high') card.append(element('p',option.highPollution,'travel-air-note'));
    card.append(button);
    return card;
  }));
}

export function updateTravelComparison(plan,onApply) {
  const previous = current;
  current = plan;
  apply = onApply;
  if (!previous || previous.city !== plan.city) {
    baseline.value = plan.input.travel;
    distance.value = '';
    status.textContent = '';
  }
  render();
}

export function travelComparisonBusy(busy) {
  loading = busy;
  for (const button of cards.querySelectorAll('button')) {
    button.disabled = busy || button.closest('[data-current]').dataset.current === 'true';
  }
}

baseline.addEventListener('change',render);
distance.addEventListener('input',render);
