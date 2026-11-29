export const travelOptions = [
  {
    id:'car', title:'Private car',
    availability:'If you have a vehicle or an agreed shared pickup.',
    exposure:'An enclosed trip can still involve time near traffic at pickup.',
    highPollution:'When waiting safely at pickup, switch off the engine where practical.',
  },
  {
    id:'bus', title:'Bus or metro',
    availability:'If a suitable route, stop, and service are available.',
    exposure:'Include the walk to the stop and any outdoor waiting time.',
    highPollution:'Check the timetable so you can limit unnecessary waiting near traffic.',
  },
  {
    id:'walk', title:'Walk or cycle',
    availability:'If the distance and route are practical for your household.',
    exposure:'You spend this leg outdoors. Route and effort both matter.',
    highPollution:'On poor-air days, avoid heavy traffic where practical and consider a feasible transit option for an essential trip.',
  },
];

export function compareTravel(reference,choice,distance) {
  const known = ['car','bus','walk','none'];
  if (!known.includes(reference) || !known.includes(choice)) return {trips:0,kilometres:null};
  const trips = Number(choice === 'car')-Number(reference === 'car');
  const kilometres = trips !== 0 && Number.isFinite(distance) && distance > 0 && distance <= 500
    ? trips*distance : null;
  return {trips,kilometres};
}

export function travelAirContext(air) {
  if (!['demo','manual'].includes(air.kind)) return 'uncertain';
  return ['Poor','Very Poor','Severe'].includes(air.category) ? 'high' : 'usual';
}
