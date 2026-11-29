import {calculateRoom} from '/room-model.mjs';
import {makeRoomDrawing} from '/room-drawing.js';

const section = document.querySelector('#indoor-room');
const form = section.querySelector('#room-form');
const canvas = section.querySelector('#room-diagram');
const volume = section.querySelector('#room-volume');
const rate = section.querySelector('#room-rate');
const formula = section.querySelector('#room-formula');
const example = section.querySelector('#room-example');
const selectFilter = section.querySelector('#indoor-use-filter');
const noCost = section.querySelector('#indoor-low-cost');
const planStatus = section.querySelector('#indoor-plan-status');
const updateStatus = section.querySelector('#indoor-update');
const format = new Intl.NumberFormat('en-IN',{maximumFractionDigits:1});
const preciseVolume = new Intl.NumberFormat('en-IN',{maximumFractionDigits:3});
const draw = makeRoomDrawing(canvas);
let apply;
let busy = false;
let current;
let exampleRating = false;

function readRoom() {
  const data = new FormData(form);
  return Object.fromEntries([...data].map(([key,value]) => [key,key === 'unit' ? value : value === '' ? NaN : Number(value)]));
}

function render() {
  const data = readRoom();
  const calculated = calculateRoom(data);
  volume.textContent = calculated ? preciseVolume.format(calculated.volume) + ' m³' : '—';
  const ready = calculated?.delivery != null && form.checkValidity();
  rate.textContent = ready ? (calculated.equivalent < .05 ? '<0.1' : format.format(calculated.equivalent)) + ' / h' : '—';
  formula.textContent = ready
    ? (exampleRating ? 'Example rating · ' : '') + format.format(calculated.delivery) + ' m³/h ÷ ' + preciseVolume.format(calculated.volume) + ' m³'
    : calculated ? 'Enter a particle CADR from the purifier’s label.' : 'Enter valid room dimensions to calculate volume.';
  draw?.(calculated ? {...data,rated:ready} : {});
}

function syncButtons() {
  const available = !!current && !busy;
  const filterActive = current?.data.actions[2].id === 'filter';
  selectFilter.disabled = !available || filterActive;
  noCost.disabled = !available || current?.data.adjustments.includes('lowCost');
}

export function indoorPlanBusy(next) {
  busy = next;
  syncButtons();
}

export function updateIndoorRoom(plan,onApply) {
  current = plan;
  apply = onApply;
  planStatus.textContent = 'In your plan: ' + plan.data.actions[2].title;
  syncButtons();
}

form.addEventListener('submit',event => event.preventDefault());
form.addEventListener('input',event => {
  if (event.target.name === 'cadr' || event.target.name === 'unit') exampleRating = false;
  render();
});
example.addEventListener('click',() => {
  form.elements.namedItem('cadr').value = 220;
  form.elements.namedItem('unit').value = 'metric';
  exampleRating = true;
  render();
});

async function selectIndoorChoice(choice) {
  updateStatus.textContent = 'Updating indoor actions…';
  const ok = await apply(choice);
  updateStatus.textContent = ok ? 'Indoor action updated.' : 'Indoor action couldn’t be updated. Try again.';
  updateStatus.focus({preventScroll:true});
}
selectFilter.addEventListener('click',() => selectIndoorChoice('filter'));
noCost.addEventListener('click',() => selectIndoorChoice('lowCost'));
new ResizeObserver(render).observe(canvas);
render();
