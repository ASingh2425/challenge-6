import test from 'node:test';
import assert from 'node:assert/strict';
import {calculateTrips,createNotice,describeAir,noticeText} from '../web/notice.mjs';

const source = 'https://example.org/air-approval';
const actions = [
  {id:'indoors',group:'Exposure',title:'Move exercise indoors',detail:'Use the hall.',impact:'45 fewer outdoor minutes.',source},
  {id:'pool',group:'Emissions',title:'Share pickup',detail:'Coordinate a ride.',impact:'One trip can be avoided.'},
  {id:'smoke',group:'Indoor air',title:'Skip incense',detail:'Keep smoke out.',impact:'Avoids adding smoke.',source},
];
const demo = {kind:'demo',value:420,scale:'India AQI',category:'Severe',label:'Sample scenario · no live reading'};

test('counts only the separate pairs entered for a shared pickup',() => {
  assert.deepEqual(calculateTrips(actions,6),{eligible:true,pairs:6,before:12,after:6,avoided:6});
  for (const value of [-1,0,2.5,41,NaN]) assert.equal(calculateTrips(actions,value).avoided,0);
  const canceled = [actions[0],{id:'idle'},actions[2]];
  assert.deepEqual(calculateTrips(canceled,6),{eligible:false,pairs:0,before:0,after:0,avoided:0});
});

test('community export includes sample status, conditional impact and unique guidance links',() => {
  const notice = createNotice({city:'Delhi',data:{air:demo,actions}},'school',6);
  const text = noticeText(notice);
  assert.match(text,/^EXAMPLE ONLY · School advisory · Delhi/);
  assert.match(text,/12 separate car round trips → 6 shared round trips/);
  assert.match(text,/if each pair would otherwise make two separate trips/);
  assert.equal(text.split(source).length,2);
});

test('community air label retains stale and unavailable states',() => {
  assert.match(describeAir({...demo,kind:'stale'}).detail,/older than 3 hours/);
  assert.equal(describeAir({kind:'unavailable',value:null,label:'Estimate unavailable'}).summary,'No current reading');
  assert.equal(describeAir({kind:'model',value:0,scale:'PM2.5 µg/m³',label:'Modeled'}).summary,'0 · PM2.5 µg/m³');
});
