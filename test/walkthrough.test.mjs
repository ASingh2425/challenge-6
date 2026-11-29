import test from 'node:test';
import assert from 'node:assert/strict';
import {options,reading,validate} from '../src/planner.mjs';
import {calculateTrips} from '../web/notice.mjs';
import {scenarios} from '../web/scenarios.mjs';
import {pickupWalkthrough,wantsWalkthrough} from '../web/walkthrough-steps.mjs';

test('only the named demo query starts a walkthrough',() => {
  assert.equal(wantsWalkthrough('?demo=pickup'),true);
  assert.equal(wantsWalkthrough(''),false);
  assert.equal(wantsWalkthrough('?demo=custom'),false);
  assert.equal(wantsWalkthrough('?demo=pickup&demo=pickup'),false);
});

test('walkthrough steps reproduce the cancelled and restored pickup and notice',() => {
  const [baseline,shared,cancelled,notice] = pickupWalkthrough;
  assert.deepEqual([baseline.view,shared.view],['before','plan']);
  const actionsFor = step => {
    const profile = validate({city:'Delhi',source:'demo',note:'',...scenarios.pickup.routine,adjustments:step.adjustments});
    return options(profile,reading(profile)).map(group => group[0]);
  };
  assert.equal(actionsFor(shared)[1].id,'pool');
  assert.equal(actionsFor(cancelled)[1].id,'idle');
  assert.equal(calculateTrips(actionsFor(cancelled),6).avoided,0);
  assert.equal(notice.destination,'community');
  assert.equal(calculateTrips(actionsFor(notice),notice.noticePairs).avoided,6);
});
