export function describeImpact(actions, {minutes,travel}) {
  const [activity,journey,home] = actions;
  const reducesOutdoorTime = ['indoors','postpone'].includes(activity.id);
  const pools = journey.id === 'pool';
  const filters = home.id === 'filter';
  return {
    activity: {
      label:'Outdoor exercise',
      before:minutes + ' min',
      after:(reducesOutdoorTime ? 0 : minutes) + ' min',
      detail:reducesOutdoorTime ? 'If you follow the plan' : 'No reduction in planned outdoor time',
      meter:reducesOutdoorTime || minutes === 0 ? 'zero' : 'full',
      id:activity.id,
    },
    journey: {
      label:pools ? 'Car round trips' : 'Travel',
      before:pools ? '2' : null,
      after:pools ? '1' : travel === 'car' ? 'No idling' : journey.title,
      detail:pools ? 'If both households would drive separately' : 'No avoided trip counted',
      meter:pools ? 'half' : null,
      id:journey.id,
    },
    home: {
      label:'Indoor air',
      before:null,
      after:filters ? 'Filter on' : 'Skip smoke',
      detail:filters ? 'In the occupied room' : 'Avoid adding smoke from incense or candles',
      meter:null,
      id:home.id,
    },
  };
}

export function sceneLevel(air) {
  if (['stale','unavailable','model'].includes(air.kind)) return 'uncertain';
  if (['Poor','Very Poor','Severe'].includes(air.category)) return 'severe';
  return 'low';
}
