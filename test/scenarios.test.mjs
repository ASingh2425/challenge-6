import test from 'node:test';
import assert from 'node:assert/strict';
import {options,reading,validate} from '../src/planner.mjs';
import {describeImpact} from '../web/impact.mjs';
import {changedActions,scenarios,toggleConstraint} from '../web/scenarios.mjs';

function getPlan(routine,adjustments=[]) {
  const profile = validate({city:'Delhi',source:'demo',note:'',...routine,adjustments});
  return options(profile,reading(profile)).map(group => group[0]);
}

test('each scenario adapts one action and can restore its original plan',() => {
  const expected = {pickup:'idle',sports:'postpone',commute:'smoke'};
  for (const [id,preset] of Object.entries(scenarios)) {
    const baseline = getPlan(preset.routine);
    const blocked = toggleConstraint([],preset.change.id);
    const updated = getPlan(preset.routine,blocked);
    const differences = changedActions(baseline,updated);
    assert.equal(differences.length,1,id);
    assert.ok(updated.some(action => action.id === expected[id]));
    assert.deepEqual(getPlan(preset.routine,toggleConstraint(blocked,preset.change.id)),baseline);
  }
});

test('the pickup disruption removes the avoided-trip estimate',() => {
  const {routine,change} = scenarios.pickup;
  const original = describeImpact(getPlan(routine),routine);
  const updated = describeImpact(getPlan(routine,[change.id]),routine);
  assert.equal(original.journey.after,'1');
  assert.equal(updated.journey.before,null);
  assert.equal(updated.journey.detail,'No avoided trip counted');
});

test('the commuter distinction keeps the essential trip and reduces outdoor exercise',() => {
  const {routine} = scenarios.commute;
  const plan = getPlan(routine);
  assert.equal(plan[0].id,'indoors');
  assert.equal(plan[1].id,'walk');
  assert.equal(describeImpact(plan,routine).activity.after,'0 min');
});
