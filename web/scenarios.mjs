export const scenarios = {
  pickup: {
    name: 'School pickup',
    routine: {audience:'family', travel:'car', minutes:45, indoor:true, shareRide:true, filter:false},
    detail: 'A 45-minute outdoor practice and two households who can share pickup.',
    focus: 'travel',
    change: {id:'noRide', label:'The other driver cancels'},
  },
  sports: {
    name: 'School sports day',
    routine: {audience:'school', travel:'none', minutes:60, indoor:true, shareRide:false, filter:false},
    detail: 'A 60-minute outdoor session with an indoor hall available.',
    focus: 'exposure',
    change: {id:'noSpace', label:'The indoor hall closes'},
  },
  commute: {
    name: 'Essential commute',
    routine: {audience:'adult', travel:'walk', minutes:20, indoor:true, shareRide:false, filter:true},
    detail: 'A walk or cycle commute that still has to happen, plus a separate workout.',
    focus: 'travel',
    change: {id:'lowCost', label:'The filter is unavailable'},
    changedFocus: 'indoor',
  },
};

export function toggleConstraint(adjustments,id) {
  return adjustments.includes(id) ? adjustments.filter(value => value !== id) : [...adjustments,id];
}

export function changedActions(baseline,updated) {
  if (!baseline) return [];
  return updated.flatMap((action,index) => {
    const previous = baseline[index];
    return previous && previous.id !== action.id
      ? [{before:previous.title,after:action.title}]
      : [];
  });
}
