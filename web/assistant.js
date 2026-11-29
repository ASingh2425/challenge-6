import {adjustmentNames} from '/revision.mjs';

const section = document.querySelector('#plan-revision');
const provenance = document.querySelector('#revision-provenance');
const outcomes = document.querySelector('#revision-outcomes');
const constraints = document.querySelector('#active-constraints');
const constraintList = document.querySelector('#constraint-list');
const undo = document.querySelector('#undo-revision');
const note = document.querySelector('#note');
let previous;
let apply;

function item(tag,value,className) {
  const node = document.createElement(tag);
  node.textContent = value;
  if (className) node.className = className;
  return node;
}

function mutationList(label,ids) {
  return ids.length ? item('p',label + ': ' + ids.map(id => adjustmentNames[id]).join(', '),'revision-condition') : null;
}

export function assistantBusy(busy) {
  undo.disabled = busy;
  for (const button of constraintList.querySelectorAll('button')) button.disabled = busy;
}

export function renderAssistant(data,revision,canUndo,onChange) {
  apply = onChange;
  previous = canUndo && revision && (revision.added.length || revision.cleared.length)
    ? revision.previous : null;
  undo.hidden = !previous;
  constraintList.replaceChildren(...data.adjustments.map(id => {
    const button = item('button',adjustmentNames[id] + ' ×','constraint-chip');
    button.type = 'button';
    button.setAttribute('aria-label','Remove constraint: ' + adjustmentNames[id]);
    button.addEventListener('click',() => {
      note.focus();
      apply(data.adjustments.filter(active => active !== id));
    });
    return button;
  }));
  constraints.hidden = data.adjustments.length === 0;

  section.hidden = !revision;
  if (!revision) return;
  const {added,cleared,actions} = revision;
  const {detected,mode} = data;
  provenance.textContent = {gemini:'Interpreted with Gemini',offline:'Interpreted by the built-in planner',routine:'Updated from your controls'}[mode];
  const unrecognized = mode !== 'routine' && detected.recognized.length === 0;
  const rows = [
    mutationList('Applied',added),
    mutationList('Cleared',cleared),
    mutationList('Conflicting changes left as they were',detected.conflicts),
    ...actions.map(action => {
      const row = item('div','','revision-action');
      row.append(item('p',action.before + ' → ' + action.after),item('p',action.impact,'small'));
      return row;
    }),
  ].filter(Boolean);
  if (!rows.length) {
    rows.push(item('p',unrecognized
      ? 'I couldn’t identify a supported change. Try a quick option above.'
      : 'The current recommendations still fit your routine.','revision-condition'));
  }
  outcomes.replaceChildren(...rows);
}

undo.addEventListener('click',() => {
  if (!previous) return;
  note.focus();
  apply(previous,false);
});
