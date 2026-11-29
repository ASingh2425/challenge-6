export const adjustmentNames = {
  noRide:'No shared ride',
  noSpace:'No indoor exercise space',
  lowCost:'No filter-dependent action',
  essentialOnly:'Essential travel only',
};

const lenses = ['exposure','travel','indoor'];
const routineKeys = ['city','source','audience','travel','minutes','indoor','shareRide','filter','aqi','station','observed'];

export function describeRevision(previous,current) {
  const {input,data} = current;
  if (!previous || !routineKeys.every(key => previous.input[key] === input[key])) return null;

  const before = previous.data.adjustments;
  const after = data.adjustments;
  const added = after.filter(id => !before.includes(id));
  const cleared = before.filter(id => !after.includes(id));
  const actions = data.actions.flatMap((action,index) => {
    const prior = previous.data.actions[index];
    if (prior.id === action.id) return [];
    return [{before:prior.title,after:action.title,impact:action.impact,lens:lenses[index]}];
  });

  return {added,cleared,actions,previous:before};
}
