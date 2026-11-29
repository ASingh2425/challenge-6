export const pickupWalkthrough = [
  {
    name:'Separate pickups',
    instruction:'Start with two households driving separately and 45 minutes of outdoor practice on a sample smog day.',
    destination:'city-view', view:'before', adjustments:[], noticePairs:0,
  },
  {
    name:'Share the ride',
    instruction:'Move practice indoors and group the pickups. Follow the green route and the change from two car round trips to one.',
    destination:'city-view', view:'plan', adjustments:[], noticePairs:0,
  },
  {
    name:'Ride cancelled',
    instruction:'The other driver cancels. The shared route and avoided-trip estimate disappear. The plan switches to avoiding idling.',
    destination:'city-view', view:'plan', adjustments:['noRide'], noticePairs:0,
  },
  {
    name:'Send a notice',
    instruction:'The ride is back on. See an example school notice for six agreed pairs, ready to copy or download.',
    destination:'community', view:'plan', adjustments:[], noticePairs:6,
  },
];

export function wantsWalkthrough(search) {
  const query = new URLSearchParams(search);
  return query.getAll('demo').length === 1 && query.get('demo') === 'pickup';
}
