import test from 'node:test';
import assert from 'node:assert/strict';
import {compareTravel,travelAirContext,travelOptions} from '../web/travel-options.mjs';
import {options,reading,validate} from '../src/planner.mjs';
import {scenarios} from '../web/scenarios.mjs';

test('only comparison with a full private-car trip changes private-car distance',() => {
  assert.deepEqual(compareTravel('car','bus',8.5),{trips:-1,kilometres:-8.5});
  assert.deepEqual(compareTravel('bus','walk',8.5),{trips:0,kilometres:null});
  assert.deepEqual(compareTravel('walk','car',8.5),{trips:1,kilometres:8.5});
  assert.deepEqual(compareTravel('car','bus',NaN),{trips:-1,kilometres:null});
  assert.deepEqual(compareTravel('car','car',8.5),{trips:0,kilometres:null});
});

test('travel cautions preserve uncertainty for stale and modeled air data',() => {
  assert.equal(travelAirContext({kind:'stale',category:'Severe'}),'uncertain');
  assert.equal(travelAirContext({kind:'model',value:220}),'uncertain');
  assert.equal(travelAirContext({kind:'demo',category:'Severe'}),'high');
  assert.equal(travelAirContext({kind:'manual',category:'Moderate'}),'usual');
});

test('each comparison option is supported by the planner travel field',() => {
  const expected = {car:'pool',bus:'transit',walk:'walk'};
  for (const {id} of travelOptions) {
    const profile = validate({city:'Delhi',source:'demo',note:'',...scenarios.pickup.routine,travel:id,adjustments:[]});
    assert.equal(options(profile,reading(profile))[1][0].id,expected[id]);
  }
});
