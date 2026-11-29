import test from 'node:test';
import assert from 'node:assert/strict';
import {describeRevision} from '../web/revision.mjs';

const original = {
  input:{city:'Delhi', source:'demo', minutes:45},
  data:{adjustments:[],actions:[{id:'indoors'},{id:'pool',title:'Combine two pickup trips'},{id:'smoke'}]},
};
const edited = {
  input:{...original.input},
  data:{adjustments:['noRide'],actions:[{id:'indoors'},
    {id:'idle',title:'Switch off while parked',impact:'Fewer idling emissions.'},{id:'smoke'}]},
};

test('revision shows the changed action, its current impact, and the prior constraints',() => {
  assert.deepEqual(describeRevision(original,edited),{
    added:['noRide'],cleared:[],previous:[],actions:[{
      before:'Combine two pickup trips',after:'Switch off while parked',
      impact:'Fewer idling emissions.',lens:'travel',
    }],
  });
});

test('revision does not compare actions across different base routines',() => {
  assert.equal(describeRevision(original,{...edited,input:{...edited.input,city:'Noida'}}),null);
});
