import {describeImpact,sceneLevel} from '/impact.mjs';
import {changedActions,scenarios,toggleConstraint} from '/scenarios.mjs';
import {renderOutlook} from '/air-outlook.js';
import {communityBusy,setWalkthroughNotice,updateCommunity} from '/community.js';
import {describeAir} from '/notice.mjs';
import {adjustmentNames,describeRevision} from '/revision.mjs';
import {assistantBusy,renderAssistant} from '/assistant.js';
import {startWalkthrough} from '/walkthrough.js';
import {travelComparisonBusy,updateTravelComparison} from '/travel-comparison.js';
import {indoorPlanBusy,updateIndoorRoom} from '/indoor-room.js';

const profile = document.querySelector('#profile');
const followup = document.querySelector('#refine');
const manual = document.querySelector('#manual');
const source = document.querySelector('#source');
const actions = document.querySelector('#actions');
const status = document.querySelector('#status');
const airPanel = document.querySelector('#air');
const copy = document.querySelector('#copy');
let adjustments = [];
let latest;
let pending;
let scene;
let lens = 'exposure';
let view = 'plan';
let scenarioRun = null;
const scenarioOptions = [...document.querySelectorAll('[data-scenario]')];
const scenarioContext = document.querySelector('#scenario-context');
const scenarioDetail = document.querySelector('#scenario-detail');
const scenarioChange = document.querySelector('#scenario-change');
const scenarioResult = document.querySelector('#scenario-result');
const observatory = document.querySelector('#observatory');
const comparison = document.querySelector('#comparison');
const lensLabels = {exposure:'Activity',travel:'Travel',indoor:'Home'};
const travelLabels = {car:'car',bus:'bus or metro',walk:'walk or cycle',none:'no essential travel'};

function updateScene() {
  if (!latest) return;
  const {data, input, impact} = latest;
  const [activity,journey,home] = data.actions;
  const focus = {exposure:activity,travel:journey,indoor:home}[lens];
  const level = sceneLevel(data.air);
  observatory.dataset.level = level;
  document.querySelector('#lens-label').textContent = lensLabels[lens] + ' / ' + (view === 'before' ? 'Before' : 'Your plan');
  let detail = focus.impact;
  if (view === 'before') {
    detail = {
      exposure:input.minutes + ' min of planned outdoor exercise.',
      travel:journey.id === 'pool' ? 'Two car round trips if both households drive separately.' : 'Original travel mode: ' + travelLabels[input.travel] + '.',
      indoor:'This view shows the room before the suggested change.',
    }[lens];
  }
  document.querySelector('#lens-detail').textContent = detail;
  scene?.update({lens,view,state:{
    activity:impact.activity.id, journey:impact.journey.id, home:impact.home.id,
    minutes:input.minutes, travel:input.travel, level,
  }});
}

function renderImpact(impact) {
  comparison.replaceChildren(...Object.values(impact).map(metric => {
    const item = node('section','','metric');
    const values = node('p','','metric-values');
    if (metric.before !== null) {
      const arrow = node('span','→','impact-arrow');
      arrow.setAttribute('aria-label','changes to');
      values.append(node('strong',metric.before),arrow);
    }
    values.append(node('strong',metric.after));
    item.append(node('p',metric.label,'metric-head'),values);
    if (metric.meter) {
      const bar = node('div','','metric-track');
      bar.dataset.state = metric.meter;
      bar.setAttribute('aria-hidden','true');
      bar.append(node('i',''));
      item.append(bar);
    }
    item.append(node('p',metric.detail));
    return item;
  }));
}

function setView(nextLens,nextView) {
  lens = nextLens;
  view = nextView;
  for (const control of document.querySelectorAll('[data-lens],[data-view]')) {
    const active = control.dataset.lens === lens || control.dataset.view === view;
    control.setAttribute('aria-pressed',String(active));
  }
  updateScene();
}

for (const control of document.querySelectorAll('[data-lens],[data-view]')) {
  control.addEventListener('click',() => setView(control.dataset.lens ?? lens,control.dataset.view ?? view));
}

function showScenario() {
  const current = scenarioRun?.preset;
  for (const button of scenarioOptions) {
    button.setAttribute('aria-pressed',String(button.dataset.scenario === scenarioRun?.key));
  }
  scenarioContext.hidden = !current;
  scenarioResult.hidden = true;
  if (!current) return;
  scenarioDetail.textContent = current.detail;
  scenarioChange.textContent = current.change.label;
  scenarioChange.setAttribute('aria-pressed','false');
  scenarioChange.disabled = true;
}

function applyRoutine(routine) {
  for (const [name,value] of Object.entries(routine)) {
    const control = profile.elements.namedItem(name);
    if (typeof value === 'boolean') control.checked = value;
    else control.value = value;
  }
}

function applyScenario(key) {
  const preset = scenarios[key];
  applyRoutine(preset.routine);
  scenarioRun = {key,preset,baseline:null};
  document.querySelector('#note').value = '';
  showScenario();
  setView(preset.focus,'plan');
  plan('',[]);
}

function renderScenarioResult(run,data) {
  scenarioChange.disabled = false;
  const active = data.adjustments.includes(run.preset.change.id);
  scenarioChange.setAttribute('aria-pressed',String(active));

  if (!run.baseline) {
    run.baseline = data.actions;
    scenarioResult.hidden = true;
    return;
  }
  const changes = changedActions(run.baseline,data.actions);
  scenarioResult.hidden = !active && changes.length === 0;
  scenarioResult.textContent = changes.length
    ? changes.map(item => item.before + ' → ' + item.after).join(' · ')
    : 'Plan recalculated. The same actions still fit this air reading and routine.';
}

for (const button of scenarioOptions) {
  button.addEventListener('click',() => applyScenario(button.dataset.scenario));
}

scenarioChange.addEventListener('click',() => {
  if (!scenarioRun) return;
  const {preset} = scenarioRun;
  const next = toggleConstraint(adjustments,preset.change.id);
  setView(next.includes(preset.change.id) ? preset.changedFocus ?? preset.focus : preset.focus,'plan');
  plan('',next,{track:true});
});

profile.addEventListener('input',() => {
  if (!scenarioRun) return;
  scenarioRun = null;
  showScenario();
});

import('/city.js').then(({mountCity}) => {
  scene = mountCity(document.querySelector('#scene'),document.querySelector('#map-pins'));
  const reset = document.querySelector('#reset-camera');
  reset.hidden = false;
  reset.addEventListener('click',scene.reset);
  document.querySelector('#scene-instructions').hidden = false;
  updateScene();
}).catch(() => {
  document.querySelector('#map-pins').hidden = true;
});


function node(tag, content, className) {
  const element = document.createElement(tag);
  element.textContent = content;
  if (className) element.className = className;
  return element;
}

function render(data, city) {
  const {air} = data;
  const value = node('p', '', 'reading');
  const scale = [air.scale, air.category].filter(Boolean).join(' · ');
  if (air.value === null) value.append(node('span','No current estimate'));
  else value.append(node('strong',air.value),node('span',scale));
  const label = air.kind === 'stale' ? air.label + ' · Reading older than 3 hours' : air.label;
  airPanel.replaceChildren(node('p',city + ' · Outdoor air','kicker'),value,node('p',label));

  const cards = data.actions.map(action => {
    const article = node('article','','action');
    const headline = node('div','');
    headline.append(node('p',action.group,'kicker'),node('h3',action.title));
    const header = node('div','','action-header');
    header.append(headline);
    const impact = node('p','','impact');
    impact.append(node('strong','Direct impact'),document.createTextNode(' ' + action.impact));
    article.append(header,node('p',action.detail),impact);
    if (action.source) {
      const link = node('a','Guidance source','small');
      link.href = action.source;
      article.append(link);
    }
    return article;
  });
  actions.replaceChildren(...cards);
}

function payload(note) {
  const input = new FormData(profile);
  return {
    city:input.get('city'), source:input.get('source'),
    audience:input.get('audience'), travel:input.get('travel'),
    minutes:Number(input.get('minutes')),
    indoor:input.has('indoor'), shareRide:input.has('shareRide'), filter:input.has('filter'),
    aqi:input.get('aqi') ? Number(input.get('aqi')) : null,
    station:input.get('station'), observed:input.get('observed'), adjustments, note,
  };
}

async function plan(note = '', proposed = adjustments,{track=false,canUndo=true} = {}) {
  if (!profile.reportValidity()) return;
  pending?.abort();
  const controller = new AbortController();
  pending = controller;
  const input = {...payload(note),adjustments:proposed};
  const run = scenarioRun;
  const previous = latest;
  if (run) {
    scenarioChange.disabled = true;
    scenarioResult.hidden = false;
    scenarioResult.textContent = 'Updating the scenario…';
  }
  actions.setAttribute('aria-busy','true');
  status.textContent = 'Updating your plan…';
  copy.disabled = true;
  communityBusy(true);
  travelComparisonBusy(true);
  indoorPlanBusy(true);
  assistantBusy(true);
  try {
    const response = await fetch('/api/plan',{
      method:'POST',headers:{'content-type':'application/json'},
      body:JSON.stringify(input),signal:controller.signal,
    });
    const data = await response.json();
    if (!response.ok) throw new Error(data.error || 'The plan could not load.');
    if (controller.signal.aborted) return;
    adjustments = data.adjustments;
    latest = {data,city:input.city,input,impact:describeImpact(data.actions,input)};
    render(data,input.city);
    renderImpact(latest.impact);
    renderOutlook(data.outlook,data.air,input.city);
    updateCommunity(latest);
    updateTravelComparison(latest,applyTravelChoice);
    updateIndoorRoom(latest,applyIndoorChoice);
    const revision = track
      ? (describeRevision(previous,latest) ?? {...data.detected,actions:[],previous:null})
      : null;
    renderAssistant(data,revision,canUndo,(values,allowUndo=true) =>
      plan('',values,{track:true,canUndo:allowUndo}));
    const firstChange = revision?.actions[0];
    if (firstChange) setView(firstChange.lens,'plan');
    else updateScene();
    if (run && scenarioRun === run) renderScenarioResult(run,data);
    status.textContent = data.mode === 'gemini' ? 'Follow-up processed with Gemini.'
      : data.mode === 'offline' ? 'Follow-up processed by the built-in planner.'
      : adjustments.length ? 'Plan updated · ' + adjustments.map(id => adjustmentNames[id]).join(', ')
      : 'Three actions for the routine you entered.';
    return true;
  } catch (error) {
    if (!controller.signal.aborted) {
      status.textContent = error.message === 'Failed to fetch'
        ? 'Connection interrupted. Try building your plan again.' : error.message;
      if (run && scenarioRun === run) {
        scenarioResult.hidden = false;
        scenarioResult.textContent = status.textContent;
        scenarioChange.disabled = !run.baseline;
      }
    }
  } finally {
    if (!controller.signal.aborted) {
      copy.disabled = !latest;
      communityBusy(false);
      travelComparisonBusy(false);
      indoorPlanBusy(false);
      assistantBusy(false);
      actions.setAttribute('aria-busy','false');
    }
  }
}

source.addEventListener('change', () => {
  const show = source.value === 'manual';
  manual.hidden = !show;
  for (const field of manual.querySelectorAll('input')) {
    field.disabled = !show;
    field.required = show;
  }
});
profile.addEventListener('submit', event => {
  event.preventDefault();
  plan('',[]);
});
followup.addEventListener('submit', event => {
  event.preventDefault();
  plan(document.querySelector('#note').value.trim(),adjustments,{track:true});
});
for (const button of document.querySelectorAll('[data-change]')) {
  button.addEventListener('click', () => plan('',[...new Set([...adjustments,button.dataset.change])],{track:true}));
}
copy.addEventListener('click', async () => {
  if (!latest) return;
  const {data,city} = latest;
  const {air} = data;
  const reading = describeAir(air);
  const advisory = [
    (reading.sample ? 'Example only · ' : '') + 'Smogwise plan · ' + city,
    reading.summary + ' — ' + reading.detail,
    ...data.actions.map(action => action.title + ': ' + action.detail + ' ' + action.impact),
  ].join('\n\n');
  try {
    await navigator.clipboard.writeText(advisory);
    status.textContent = 'Advisory copied.';
  } catch {
    status.textContent = 'Clipboard is unavailable. You can select and copy the plan text.';
  }
});
async function applyTravelChoice(mode) {
  const field = profile.elements.namedItem('travel');
  const original = field.value;
  if (original === mode && latest?.input.travel === mode) return true;
  field.value = mode;
  field.dispatchEvent(new Event('input',{bubbles:true}));
  const applied = await plan('',adjustments);
  if (applied) setView('travel','plan');
  else if (field.value === mode && latest?.input.travel !== mode) field.value = original;
  return applied;
}

async function applyIndoorChoice(choice) {
  const filter = profile.elements.namedItem('filter');
  const original = filter.checked;
  const preferred = choice === 'filter'
    ? adjustments.filter(id => id !== 'lowCost') : [...new Set([...adjustments,'lowCost'])];
  if (choice === 'filter' && !filter.checked) {
    filter.checked = true;
    filter.dispatchEvent(new Event('input',{bubbles:true}));
  }
  const applied = await plan('',preferred,{track:true});
  if (applied) setView('indoor','plan');
  else if (choice === 'filter' && filter.checked && !original && !latest?.input.filter) filter.checked = false;
  return applied;
}

async function applyWalkthroughStep(step) {
  scenarioRun = null;
  showScenario();
  applyRoutine({...scenarios.pickup.routine,city:'Delhi',source:'demo'});
  source.dispatchEvent(new Event('change'));
  document.querySelector('#note').value = '';
  const applied = await plan('',step.adjustments,{track:true,canUndo:false});
  if (!applied) return false;
  setView('travel',step.view);
  setWalkthroughNotice(step.noticePairs);
  return true;
}

if (!startWalkthrough(applyWalkthroughStep,document.querySelector('#launch-walkthrough'))) plan();
