const provenance = document.querySelector('#outlook-provenance');
const source = document.querySelector('#outlook-source');
const empty = document.querySelector('#outlook-empty');
const display = document.querySelector('#outlook-display');
const chart = document.querySelector('#outlook-bars');
const ticks = document.querySelector('#outlook-ticks');
const axis = document.querySelector('#outlook-axis');
const rows = document.querySelector('#outlook-rows');
const slider = document.querySelector('#outlook-hour');
const timeLabel = document.querySelector('#outlook-time');
const valueLabel = document.querySelector('#outlook-value');
const difference = document.querySelector('#outlook-difference');
const timeOnly = new Intl.DateTimeFormat('en-GB',{timeZone:'Asia/Kolkata',hour:'2-digit',minute:'2-digit'});
const dayAndTime = new Intl.DateTimeFormat('en-GB',{timeZone:'Asia/Kolkata',day:'numeric',month:'short',hour:'2-digit',minute:'2-digit'});
let points = [];
let referenceIndex = 0;
let kind;
let key;
let selectedIndex = 0;

function textElement(tag,text,className) {
  const element = document.createElement(tag);
  element.textContent = text;
  if (className) element.className = className;
  return element;
}

function pointTime(point) {
  const stamp = point.time * 1000;
  if (kind === 'model') return dayAndTime.format(stamp);
  return timeOnly.format(stamp) + (point.time-points[0].time >= 18 * 3600 ? ' (next day)' : '');
}

function select(index) {
  const point = points[index];
  if (!point) return;
  chart.children[selectedIndex]?.removeAttribute('data-selected');
  chart.children[index]?.setAttribute('data-selected','');
  selectedIndex = index;
  slider.value = index;
  const time = pointTime(point) + ' IST';
  timeLabel.textContent = time;
  valueLabel.textContent = point.value === null ? 'No estimate' : '';
  valueLabel.classList.toggle('missing',point.value === null);
  if (point.value !== null) {
    valueLabel.append(textElement('strong',point.value),textElement('span','PM2.5 · µg/m³'));
  }
  const baseline = points[referenceIndex];
  const delta = point.value === null ? null : point.value-baseline.value;
  const comparison = delta === null ? 'No value supplied for this hour.'
    : index === referenceIndex ? 'Starting value for comparison.'
    : delta === 0 ? 'Same as ' + pointTime(baseline) + '.'
    : Math.abs(delta) + ' µg/m³ ' + (delta > 0 ? 'higher' : 'lower') + ' than ' + pointTime(baseline) + '.';
  difference.textContent = comparison;
  slider.setAttribute('aria-valuetext',time + ', ' + (point.value === null ? 'no estimate' : point.value + ' micrograms per cubic metre'));
}

slider.addEventListener('input',() => select(Number(slider.value)));
chart.addEventListener('click',event => {
  const bar = event.target.closest('[data-index]');
  if (bar) select(Number(bar.dataset.index));
});

export function renderOutlook(outlook,air,city) {
  source.hidden = outlook?.kind !== 'model';
  if (!outlook) {
    key = null;
    points = [];
    display.hidden = true;
    empty.hidden = false;
    provenance.textContent = city;
    empty.textContent = ['manual','stale'].includes(air.kind)
      ? 'You entered a single station reading. Choose “Current regional PM2.5 estimate” under Air data to request an hourly outlook.'
      : 'Hourly estimates are currently unavailable. You can still use the daily planner.';
    return;
  }
  empty.hidden = true;
  display.hidden = false;
  kind = outlook.kind;
  provenance.textContent = kind === 'demo'
    ? 'Illustrative PM2.5 values for a smog-day demo. Sample hours use IST.'
    : city + ' · Regional PM2.5 model estimates · Use local advisories for outdoor plans.';
  const newKey = kind + '|' + city + '|' + JSON.stringify(outlook.hours);
  if (newKey === key) return;
  const previousTime = kind === 'model' ? points[selectedIndex]?.time : null;
  key = newKey;
  points = outlook.hours;
  referenceIndex = points.findIndex(point => point.value !== null);
  const peak = Math.max(...points.map(point => point.value ?? 0));
  const tickStep = peak >= 250 ? 50 : peak >= 60 ? 20 : 10;
  const maximum = Math.max(tickStep*2,Math.ceil(peak/(tickStep*2))*tickStep*2);
  axis.replaceChildren(...[maximum,maximum / 2,0].map(value => textElement('span',value)));
  const bars = points.map(({value},index) => {
    const bar = textElement('span','','outlook-bar');
    bar.dataset.index = index;
    const fill = textElement('i','','outlook-fill');
    if (value === null) bar.dataset.missing = '';
    else fill.style.height = (100*value/maximum) + '%';
    bar.append(fill);
    return bar;
  });
  chart.replaceChildren(...bars);
  ticks.replaceChildren(...[0,6,12,18,23].map(index =>
    textElement('span',timeOnly.format(points[index].time * 1000))));
  rows.replaceChildren(...points.map(point => {
    const row = textElement('tr','');
    row.append(textElement('td',pointTime(point)),textElement('td',point.value ?? 'Unavailable'));
    return row;
  }));
  slider.max = points.length-1;
  const retained = points.findIndex(point => point.time === previousTime);
  select(retained >= 0 ? retained : referenceIndex);
}
