import test from 'node:test';
import assert from 'node:assert/strict';
import {describeImpact,sceneLevel} from '../web/impact.mjs';

const actions = (activity,journey,home) => [{id:activity},{id:journey,title:'Keep your bus or metro plan'},{id:home}];

test('impact changes follow the actual plan', () => {
  const before = describeImpact(actions('indoors','pool','smoke'),{minutes:45,travel:'car'});
  assert.equal(before.activity.after,'0 min');
  assert.equal(before.journey.before,'2');
  assert.equal(before.journey.after,'1');
  const changed = describeImpact(actions('postpone','idle','filter'),{minutes:45,travel:'car'});
  assert.equal(changed.journey.before,null);
  assert.equal(changed.journey.after,'No idling');
  assert.equal(changed.home.after,'Filter on');
});

test('unverified estimates and stale readings use neutral city haze', () => {
  assert.equal(sceneLevel({kind:'stale',category:'Severe'}),'uncertain');
  assert.equal(sceneLevel({kind:'model',value:95}),'uncertain');
  assert.equal(sceneLevel({kind:'demo',category:'Severe'}),'severe');
});
