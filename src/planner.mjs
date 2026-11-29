export const cities = new Map([
  ['Delhi', [28.61, 77.21]], ['Noida', [28.54, 77.39]],
  ['Gurugram', [28.46, 77.03]], ['Ghaziabad', [28.67, 77.45]],
  ['Faridabad', [28.41, 77.31]], ['Lucknow', [26.85, 80.95]],
  ['Mumbai', [19.08, 72.88]], ['Bengaluru', [12.97, 77.59]],
]);

const audiences = ['family', 'adult', 'older', 'school', 'community'];
const travelModes = ['car', 'bus', 'walk', 'none'];
export const constraints = ['noRide', 'noSpace', 'lowCost', 'essentialOnly'];
const guidance = {
  health: 'https://ncdc.mohfw.gov.in/wp-content/uploads/2025/11/Ministrys-DO-dated-01.11.2025.pdf',
  filter: 'https://www.epa.gov/indoor-air-quality-iaq/air-cleaners-and-air-filters-home',
};
export function category(aqi) {
  if (!Number.isInteger(aqi) || aqi < 0 || aqi > 500) return null;
  return ['Good', 'Satisfactory', 'Moderate', 'Poor', 'Very Poor', 'Severe'][
    [50, 100, 200, 300, 400, 500].findIndex(limit => aqi <= limit)
  ];
}

function option(group, id, title, detail, impact, source = null) {
  return { group, id, title, detail, impact, source };
}

export function validate(input, now = Date.now()) {
  if (!input || !cities.has(input.city) || !audiences.includes(input.audience) ||
      !travelModes.includes(input.travel) || !['demo', 'manual', 'model'].includes(input.source) ||
      !Number.isInteger(input.minutes) || input.minutes < 0 || input.minutes > 300 ||
      !['indoor', 'shareRide', 'filter'].every(key => typeof input[key] === 'boolean') ||
      !Array.isArray(input.adjustments) || input.adjustments.length > constraints.length ||
      !input.adjustments.every(value => constraints.includes(value)) ||
      typeof input.note !== 'string' || input.note.length > 240) {
    throw new Error('Check your location, routine and follow-up, then try again.');
  }
  const {city, audience, travel, source, minutes, indoor, shareRide, filter, adjustments, note} = input;
  const clean = {city, audience, travel, source, minutes, indoor, shareRide, filter, adjustments, note};
  if (source !== 'manual') return clean;
  const {aqi, station, observed} = input;
  const time = typeof observed === 'string' && /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/.test(observed)
    ? Date.parse(observed + ':00+05:30') : NaN;
  if (!category(aqi) || typeof station !== 'string' || !station.trim() || station.length > 60 ||
      !Number.isFinite(time) || time > now + 300000 ||
      new Date(time + 19800000).toISOString().slice(0, 16) !== observed) {
    throw new Error('Enter a valid CPCB AQI, station name and reading time in IST.');
  }
  return {...clean, aqi, station: station.trim(), observed, stale: now - time > 3 * 3600000};
}

export function reading(profile) {
  if (profile.source === 'demo') return {kind:'demo', value:420, category:'Severe', label:'Sample scenario · no live reading', scale:'India AQI'};
  if (profile.source === 'manual') return {
    kind:profile.stale ? 'stale' : 'manual', value:profile.aqi, category:category(profile.aqi),
    label:'Entered from CPCB · ' + profile.station + ' · ' + profile.observed.replace('T', ' ') + ' IST',
    scale:'India AQI',
  };
  return {kind:'unavailable', value:null, label:'Regional estimate unavailable. You can enter a CPCB reading.', scale:'PM2.5'};
}

const localPhrases = {
  noRide: /can['’]t (share|carpool)|no (carpool|shared ride)|other parent.*(busy|unavailable)|(?:ride|carpool|driver).*cancel/i,
  noSpace: /no indoor|hall[^.,;]*(?:closed|closing|shut|locked)|can['’]t (move|go|play) indoors/i,
  lowCost: /no budget|keep it free|can['’]t afford|no purifier|no (air )?filter/i,
  essentialOnly: /essential (only|trip)|must (travel|go)|can['’]t (skip|delay).*trip/i,
};
const restoredPhrases = {
  noRide: /(?:carpool|ride|driver).*(?:back on|available again)|can (?:share|carpool) again/i,
  noSpace: /(?:hall|indoor space).*(?:reopen|open again|available again)|can (?:move|play) indoors again/i,
  lowCost: /(?:purifier|filter).*(?:available again|working again)/i,
  essentialOnly: /(?:trip|outing).*(?:is optional|can wait|can be postponed)/i,
};

export function localIntent(note) {
  if (/^\s*(?:if|what if|suppose)\b/i.test(note)) return {additions:[],removals:[]};
  return {
    additions:constraints.filter(id => localPhrases[id].test(note)),
    removals:constraints.filter(id => restoredPhrases[id].test(note)),
  };
}

export function applyIntent(previous,{additions,removals}) {
  const active = new Set(previous);
  const conflicts = additions.filter(id => removals.includes(id));
  for (const id of removals) {
    if (!conflicts.includes(id)) active.delete(id);
  }
  for (const id of additions) {
    if (!conflicts.includes(id)) active.add(id);
  }
  const adjustments = [...active];
  return {
    adjustments,
    detected:{
      added:adjustments.filter(id => !previous.includes(id)),
      cleared:previous.filter(id => !active.has(id)),
      conflicts,
      recognized:[...new Set([...additions,...removals])],
    },
  };
}

export function options(profile, air, current = profile.adjustments) {
  const active = new Set(current);
  const poor = ['Poor', 'Very Poor', 'Severe'].includes(air.category) && air.kind !== 'stale';
  const unknown = !['demo', 'manual'].includes(air.kind);
  const group = ['school', 'community'].includes(profile.audience);
  const {minutes} = profile;
  const assuredMinutes = minutes + ' fewer minutes of planned outdoor exercise if you make this change.';
  const activity = minutes === 0
    ? option('Exposure','none','Keep the essential outings','There’s no outdoor exercise on your plan. Check a current local reading before adding a strenuous activity.','No planned outdoor exercise to reschedule.',guidance.health)
    : poor || unknown
    ? profile.indoor && !active.has('noSpace')
      ? option('Exposure','indoors','Move exercise indoors',group ? 'If a suitable room is available, move the group session there. On days with uncertain readings, confirm local conditions first.' : 'Use the indoor space for exercise if it has cleaner air. On days with uncertain readings, confirm local conditions first.',assuredMinutes,guidance.health)
      : option('Exposure','postpone','Postpone strenuous outdoor exercise','Choose a later session after checking the outdoor reading and local advice.',assuredMinutes,guidance.health)
    : option('Exposure','recheck','Recheck before exercise','Keep a flexible start time. Check the station again before leaving and follow local guidance.','A fresh reading can help you adjust the outdoor part of your plan.',guidance.health);

  const home = [option('Indoor air','smoke','Skip incense and candles',group
    ? 'Share a short note asking people to avoid burning incense or candles in shared rooms today.'
    : 'Set aside incense and candles today. Keep tobacco smoke out of rooms people use.',
  'Avoids adding smoke from those sources indoors.',guidance.health)];
  if (profile.filter && !active.has('lowCost')) home.unshift(option('Indoor air','filter','Use your filter in one room',
    'Use the portable particle filter in the occupied room, following its room-size and maintenance instructions.',
    'Removes a portion of airborne particles in the room while operating. The actual reduction depends on the room and the device.',guidance.filter));

  let journey;
  if (profile.travel === 'car') {
    journey = [option('Emissions','idle','Switch off while parked',
      'While waiting safely at pickup, switch off the engine when practical.',
      'Avoids tailpipe emissions during the time the engine is off.')];
    if (profile.shareRide && !active.has('noRide') && !active.has('essentialOnly')) {
      journey.unshift(option('Emissions','pool','Combine two pickup trips',group
        ? 'Coordinate with another household going to the same place at the same time.'
        : 'Agree on one shared pickup with the other household.',
      'One car round trip avoided if both households would otherwise drive separately.'));
    }
  } else if (profile.travel === 'bus') {
    journey = [option('Travel','transit','Keep your bus or metro plan',
      'Where practical, wait away from traffic exhaust and check your stop before leaving.',
      'Keeps the plan on shared transport without adding a separate car trip.',guidance.health)];
  } else if (profile.travel === 'walk') {
    journey = [option('Travel','walk','Plan the essential walk or ride',
      'If you must travel outdoors, avoid busy roads where practical. On severe days, consider accessible public transport for part of the trip.',
      'A route away from heavy traffic can reduce contact with roadside exhaust.',guidance.health)];
  } else {
    journey = [option('Emissions','stay','Keep unnecessary trips off the plan',
      'If an optional errand comes up, combine it with a later essential trip when practical.',
      'Combining trips can avoid a separate journey.')];
  }
  return [[activity], journey, home];
}
