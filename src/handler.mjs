import { applyIntent, cities, localIntent, options, reading, validate } from './planner.mjs';
import { identifyConstraints } from './gemini.mjs';
import { modelOutlook, sampleOutlook } from './outlook.mjs';

async function regionalEstimate(profile, fallback, request, now) {
  const initial = {air:fallback,outlook:profile.source === 'demo' ? sampleOutlook() : null};
  if (profile.source !== 'model') return initial;
  const [latitude, longitude] = cities.get(profile.city);
  const params = new URLSearchParams({latitude, longitude, current:'pm2_5', hourly:'pm2_5', forecast_hours:'24', domains:'cams_global', timeformat:'unixtime'});
  try {
    const response = await request('https://air-quality-api.open-meteo.com/v1/air-quality?' + params,
      {signal:AbortSignal.timeout(8000)});
    if (!response.ok) return initial;
    const {current,hourly} = await response.json();
    if (!Number.isFinite(current?.pm2_5) || current.pm2_5 < 0 || !Number.isFinite(current?.time) ||
        Math.abs(now - current.time * 1000) > 3 * 3600000) return initial;
    const time = new Intl.DateTimeFormat('en-IN', {timeZone:'Asia/Kolkata',dateStyle:'medium',timeStyle:'short'}).format(current.time * 1000);
    const air = {kind:'model', value:Math.round(current.pm2_5), scale:'PM2.5 µg/m³', label:'Open-Meteo / CAMS regional model · ' + time + ' IST'};
    return {air,outlook:modelOutlook(hourly,now)};
  } catch {
    return initial;
  }
}

async function parseSmallJson(request) {
  if (!request.body) throw new Error('Enter your plan details.');
  const reader = request.body.getReader();
  const decoder = new TextDecoder();
  let count = 0;
  let text = '';
  for (;;) {
    const {done,value} = await reader.read();
    if (done) break;
    count += value.byteLength;
    if (count > 4096) {
      await reader.cancel();
      throw new Error('Your plan details are too long.');
    }
    text += decoder.decode(value,{stream:true});
  }
  return JSON.parse(text + decoder.decode());
}

export const securityHeaders = {
  'content-security-policy':"default-src 'none'; script-src 'self'; style-src 'self'; connect-src 'self'; base-uri 'none'; form-action 'self'; frame-ancestors 'none'",
  'referrer-policy':'strict-origin-when-cross-origin',
  'x-content-type-options':'nosniff',
  'permissions-policy':'camera=(), microphone=(), geolocation=()',
};

export function createHandler(assets, {request = fetch, clock = Date.now} = {}) {
  const json = (data,status=200) => Response.json(data,{status,headers:{...securityHeaders,'cache-control':'no-store'}});
  return async (incoming, env = {}) => {
    const url = new URL(incoming.url);
    if (url.pathname === '/api/plan') {
      if (incoming.method !== 'POST') return json({error:'Use POST for a plan.'},405);
      const origin = incoming.headers.get('origin');
      if ((origin && origin !== url.origin) || !/^application\/json(?:;|$)/i.test(incoming.headers.get('content-type') || '')) {
        return json({error:'Send plan requests from this site as JSON.'},415);
      }
      let profile;
      const now = clock();
      try {
        profile = validate(await parseSmallJson(incoming),now);
      } catch (error) {
        return json({error:error instanceof SyntaxError ? 'Invalid plan payload.' : error.message},400);
      }
      const [{air,outlook}, intent] = await Promise.all([
        regionalEstimate(profile,reading(profile),request,now),
        identifyConstraints(profile.note,env,request),
      ]);
      const {adjustments,detected} = applyIntent(profile.adjustments,
        intent.mode === 'offline' ? localIntent(profile.note) : intent);
      const actions = options(profile,air,adjustments).map(group => group[0]);
      return json({air,outlook,actions,mode:intent.mode,adjustments,detected});
    }
    if (!['GET','HEAD'].includes(incoming.method)) return json({error:'Method unavailable.'},405);
    const asset = Object.hasOwn(assets,url.pathname) && assets[url.pathname];
    if (!asset) return json({error:'Page unavailable.'},404);
    return new Response(incoming.method === 'HEAD' ? null : asset.body,
      {headers:{...securityHeaders,'content-type':asset.type,'cache-control':'no-cache'}});
  };
}
