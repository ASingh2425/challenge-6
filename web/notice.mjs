export const audiences = {
  families:'Family advisory',
  school:'School advisory',
  housing:'Housing society advisory',
};
export const maxPairs = 40;

export function describeAir(air) {
  const summary = [air.value,air.scale,air.category].filter(part => part !== null && part !== undefined).join(' · ');
  return {
    summary:air.value === null ? 'No current reading' : summary,
    detail:air.label + (air.kind === 'stale' ? ' · Reading older than 3 hours' : ''),
    sample:air.kind === 'demo',
  };
}

export function calculateTrips(actions,pairs) {
  const eligible = actions.some(action => action.id === 'pool');
  const confirmed = eligible && Number.isInteger(pairs) && pairs >= 0 && pairs <= maxPairs ? pairs : 0;
  return {eligible,pairs:confirmed,before:confirmed*2,after:confirmed,avoided:confirmed};
}

export function createNotice({city,data},recipient,pairs) {
  const {actions,air} = data;
  const trips = calculateTrips(actions,pairs);
  const tripLine = trips.pairs > 0
    ? trips.before + ' separate car round trips → ' + trips.after + ' shared round ' +
      (trips.after === 1 ? 'trip' : 'trips') + '. ' + trips.avoided + ' fewer if ' +
      (trips.pairs === 1 ? 'both households would otherwise drive separately.' : 'each pair would otherwise make two separate trips.')
    : '';
  return {
    city,
    title:audiences[recipient] ?? audiences.families,
    air:describeAir(air),
    actions:actions.map(({group,title,detail,impact,source}) => ({group,title,detail,impact,source})),
    trips,
    tripLine,
  };
}

export function noticeText(notice) {
  const heading = (notice.air.sample ? 'EXAMPLE ONLY · ' : '') + notice.title + ' · ' + notice.city;
  const sources = [...new Set(notice.actions.map(action => action.source).filter(Boolean))];
  return [
    heading,
    notice.air.summary + '\n' + notice.air.detail,
    ...notice.actions.map(action => action.title + '\n' + action.detail + ' ' + action.impact),
    notice.tripLine,
    sources.length ? 'Guidance\n' + sources.join('\n') : '',
    'Made with Smogwise',
  ].filter(Boolean).join('\n\n');
}
