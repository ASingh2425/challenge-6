import test from 'node:test';
import assert from 'node:assert/strict';
import {category} from '../src/planner.mjs';
import {createHandler} from '../src/handler.mjs';

const now = Date.parse('2026-11-29T12:30:00Z');
const profile = {
  city:'Delhi', audience:'family', source:'demo', travel:'car',
  minutes:45, indoor:true, shareRide:true, filter:false, adjustments:[], note:'',
};
const handle = (request) => createHandler({'/':{body:'OK',type:'text/html'}},{request,clock:() => now});
function plan(body={},headers={}) {
  return new Request('https://test.example/api/plan',{
    method:'POST',headers:{'content-type':'application/json',...headers},body:JSON.stringify({...profile,...body}),
  });
}

test('India AQI boundaries and invalid readings', () => {
  const expected = ['Good','Good','Satisfactory','Satisfactory','Moderate','Moderate','Poor','Poor','Very Poor','Very Poor','Severe','Severe'];
  assert.deepEqual([0,50,51,100,101,200,201,300,301,400,401,500].map(category),expected);
  assert.equal(category(501),null);
  assert.equal(category('420'),null);
});

test('severe demo generates distinct actions and traceable impacts',async () => {
  const data = await (await handle()(plan())).json();
  assert.equal(data.air.kind,'demo');
  assert.deepEqual(data.actions.map(action => action.id),['indoors','pool','smoke']);
  assert.match(data.actions[0].impact,/45 fewer minutes/);
  assert.match(data.actions[1].impact,/One car round trip avoided if/);
});

test('stale manual reading is labelled and impossible timestamps are rejected',async () => {
  const manual = {source:'manual', station:'Anand Vihar', aqi:430, observed:'2026-11-29T09:00'};
  const result = await (await handle()(plan(manual))).json();
  assert.equal(result.air.kind,'stale');
  const rejected = await handle()(plan({...manual,observed:'2026-11-31T09:00'}));
  assert.equal(rejected.status,400);
});

test('model values stay distinct from the CPCB scale',async () => {
  const response = () => Response.json({current:{time:now/1000,pm2_5:31.4}});
  const data = await (await handle(response)(plan({source:'model'}))).json();
  assert.equal(data.air.value,31);
  assert.equal(data.air.kind,'model');
  assert.equal(data.air.category,undefined);
});

test('external air API failure produces general guidance without a fake reading',async () => {
  const response = () => { throw new Error('offline'); };
  const data = await (await handle(response)(plan({source:'model',travel:'bus'}))).json();
  assert.equal(data.air.kind,'unavailable');
  assert.deepEqual(data.actions.map(action => action.id),['indoors','transit','smoke']);
});

test('Gemini interprets a paraphrase and only receives the follow-up',async () => {
  const response = (url,config) => {
    assert.match(url,/generativelanguage.googleapis.com/);
    assert.equal(config.headers['x-goog-api-key'],'mock-test-key');
    const request = JSON.parse(config.body);
    assert.deepEqual(JSON.parse(request.contents[0].parts[0].text),{note:'The recreation centre is unavailable.'});
    return Response.json({candidates:[{content:{parts:[{text:'{"constraints":["noSpace"]}'}]}}]});
  };
  const data = await (await handle(response)(plan({note:'The recreation centre is unavailable.'}),{GEMINI_API_KEY:'mock-test-key'})).json();
  assert.equal(data.mode,'gemini');
  assert.equal(data.actions[0].id,'postpone');
});

test('malformed Gemini output falls back to valid built-in adjustments',async () => {
  const response = () => Response.json({candidates:[{content:{parts:[{text:'{"constraints":["invalid"]}'}]}}]});
  const data = await (await handle(response)(plan({note:"We can't share.",adjustments:['lowCost'],filter:true}),{GEMINI_API_KEY:'mock-test-key'})).json();
  assert.equal(data.mode,'offline');
  assert.deepEqual(data.actions.map(action => action.id),['indoors','idle','smoke']);
});

test('site enforces body size, input schema and same-origin posts',async () => {
  const service = handle();
  assert.equal((await service(plan({city:'<script>'}))).status,400);
  assert.equal((await service(plan({note:'x'.repeat(5000)}))).status,400);
  assert.equal((await service(plan({}, {origin:'https://different.example'}))).status,415);
  const page = await service(new Request('https://test.example/'));
  assert.match(page.headers.get('content-security-policy'),/script-src 'self'/);
  assert.equal(await page.text(),'OK');
});

test('forecast sends hourly PM2.5 and keeps missing hours as gaps',async () => {
  const start = Math.floor(now / 3_600_000) * 3600;
  const provider = url => {
    const query = new URL(url).searchParams;
    assert.equal(query.get('hourly'),'pm2_5');
    assert.equal(query.get('forecast_hours'),'24');
    assert.equal(query.get('domains'),'cams_global');
    return Response.json({
      current:{time:now/1000,pm2_5:61.4},
      hourly:{
        time:[start-3600,start,start+3600,start+7200,start+86400],
        pm2_5:[222,66.1,null,54.6,123],
      },
    });
  };
  const data = await (await handle(provider)(plan({source:'model'}))).json();
  assert.equal(data.air.value,61);
  assert.equal(data.outlook.kind,'model');
  assert.equal(data.outlook.hours.length,24);
  assert.deepEqual(data.outlook.hours.slice(0,3),[
    {time:start,value:66},{time:start+3600,value:null},{time:start+7200,value:55},
  ]);
  assert.equal(data.outlook.hours[23].value,null);
});

test('demo hours are labeled as sample and station AQI does not synthesize an outlook',async () => {
  const service = handle();
  const demo = await (await service(plan())).json();
  assert.equal(demo.outlook.kind,'demo');
  assert.equal(demo.outlook.hours.length,24);
  const manual = await (await service(plan({
    source:'manual',aqi:333,station:'Anand Vihar',observed:'2026-11-29T17:15',
  }))).json();
  assert.equal(manual.air.kind,'manual');
  assert.equal(manual.outlook,null);
});

test('a typed follow-up can apply and restore a shared pickup without changing the routine',async () => {
  const service = handle();
  const cancelled = await (await service(plan({note:'The driver cancelled.'}))).json();
  assert.equal(cancelled.mode,'offline');
  assert.deepEqual(cancelled.detected.added,['noRide']);
  assert.equal(cancelled.actions[1].id,'idle');

  const restored = await (await service(plan({
    note:'The ride is back on.',adjustments:cancelled.adjustments,
  }))).json();
  assert.deepEqual(restored.detected.cleared,['noRide']);
  assert.deepEqual(restored.adjustments,[]);
  assert.equal(restored.actions[1].id,'pool');
});

test('hypothetical follow-ups and conflicting changes preserve the active routine',async () => {
  const service = handle();
  const question = await (await service(plan({note:'What if the driver cancels?'}))).json();
  assert.equal(question.actions[1].id,'pool');
  const conflict = await (await service(plan({
    note:'The carpool cancelled. The carpool is back on.',adjustments:['noRide'],
  }))).json();
  assert.deepEqual(conflict.detected.conflicts,['noRide']);
  assert.equal(conflict.actions[1].id,'idle');
});

test('Gemini can clear one restriction and apply a different one in a single update',async () => {
  const response = () => Response.json({candidates:[{content:{parts:[{
    text:'{"constraints":["noSpace"],"restored":["noRide"]}',
  }]}}]});
  const data = await (await handle(response)(plan({
    note:'The driver made it but the venue locked up.',adjustments:['noRide'],
  }),{GEMINI_API_KEY:'mock-test-key'})).json();
  assert.equal(data.mode,'gemini');
  assert.deepEqual(data.adjustments,['noSpace']);
  assert.deepEqual(data.detected.cleared,['noRide']);
  assert.equal(data.actions[0].id,'postpone');
  assert.equal(data.actions[1].id,'pool');
});
