import {audiences,createNotice,maxPairs,noticeText} from '/notice.mjs';

const panel = document.querySelector('#community');
const recipient = panel.querySelector('#notice-recipient');
const count = panel.querySelector('#pickup-pairs');
const copy = panel.querySelector('#copy-notice');
const image = panel.querySelector('#save-notice');
const status = panel.querySelector('#notice-status');
const preview = panel.querySelector('#notice-preview');
const diagram = panel.querySelector('#pickup-pairing');
const tally = panel.querySelector('#pickup-tally');
const explanation = panel.querySelector('#pickup-explanation');
let plan;
let activeNotice;
let manualAudience = false;
let planAudience;
let loading = false;
let savingImage = false;

function text(tag,content,className) {
  const element = document.createElement(tag);
  element.textContent = content;
  if (className) element.className = className;
  return element;
}

function updateButtons() {
  const blocked = loading || !activeNotice || !count.validity.valid;
  copy.disabled = blocked;
  image.disabled = blocked || savingImage;
}

function render() {
  if (!plan) return;
  const pairs = count.value === '' ? 0 : count.valueAsNumber;
  activeNotice = createNotice(plan,recipient.value,pairs);
  const {trips} = activeNotice;
  if (!trips.eligible) count.value = '0';
  count.disabled = !trips.eligible;
  if (count.validity.valid) count.removeAttribute('aria-invalid');
  else count.setAttribute('aria-invalid','true');

  tally.textContent = trips.pairs > 0 ? trips.before + ' → ' + trips.after + ' trips' : '0 trips counted';
  explanation.textContent = !trips.eligible
    ? 'The current plan has no shared pickup.'
    : count.getAttribute('aria-invalid')
      ? 'Enter a whole number from 0 to ' + maxPairs + '.'
      : activeNotice.tripLine || 'Enter agreed pairs who would otherwise drive separately.';
  diagram.replaceChildren(...Array.from({length:trips.pairs},() => text('i','')));

  const header = text('header','','notice-preview-header');
  const badge = activeNotice.air.sample ? 'Example only · ' + activeNotice.city : activeNotice.city;
  const heading = text('h3',activeNotice.title);
  header.append(text('p',badge,'metric-head'),heading,text('p',activeNotice.air.summary,'notice-reading'),
    text('p',activeNotice.air.detail,'notice-provenance'));
  const list = text('ol','','notice-steps');
  for (const action of activeNotice.actions) {
    const step = text('li','');
    step.append(text('h4',action.title),text('p',action.detail),text('p',action.impact,'notice-impact'));
    list.append(step);
  }
  preview.replaceChildren(header,list);
  if (activeNotice.tripLine) preview.append(text('p',activeNotice.tripLine,'notice-shared-impact'));
  updateButtons();
}

export function updateCommunity(current) {
  const changedCity = plan?.city !== current.city;
  const changedAudience = planAudience !== current.input.audience;
  if (changedCity || changedAudience) count.value = '0';
  if (changedAudience && !manualAudience) {
    recipient.value = {school:'school',community:'housing'}[current.input.audience] ?? 'families';
  }
  plan = current;
  planAudience = current.input.audience;
  status.textContent = '';
  render();
}

export function setWalkthroughNotice(pairs) {
  if (plan?.data.air.kind !== 'demo') return;
  recipient.value = pairs > 0 ? 'school' : 'families';
  count.value = pairs;
  render();
}

export function communityBusy(busy) {
  loading = busy;
  updateButtons();
}

recipient.addEventListener('change',() => {
  if (!Object.hasOwn(audiences,recipient.value)) return;
  manualAudience = true;
  count.value = '0';
  status.textContent = '';
  render();
});
count.addEventListener('input',() => {
  status.textContent = '';
  render();
});
copy.addEventListener('click',async () => {
  if (!activeNotice) return;
  try {
    await navigator.clipboard.writeText(noticeText(activeNotice));
    status.textContent = 'Notice copied. Ready to paste into a group chat.';
  } catch {
    status.textContent = 'Clipboard unavailable. Use Download image or select the notice text.';
  }
});
image.addEventListener('click',async () => {
  if (!activeNotice) return;
  savingImage = true;
  updateButtons();
  const snapshot = activeNotice;
  try {
    const {makeNoticeImage} = await import('/notice-image.js');
    const blob = await makeNoticeImage(snapshot);
    if (!blob) throw new Error('Image unavailable');
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = 'smogwise-' + snapshot.city.toLowerCase() + '-notice.png';
    document.body.append(link);
    link.click();
    link.remove();
    window.setTimeout(() => URL.revokeObjectURL(url),1500);
    status.textContent = 'Notice image ready to share.';
  } catch {
    status.textContent = 'Image export unavailable. Use Copy notice instead.';
  } finally {
    savingImage = false;
    updateButtons();
  }
});
