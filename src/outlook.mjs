const hour = 3600;
const count = 24;
const sampleValues = [
  217,224,238,230,211,185,161,142,131,135,145,153,
  172,198,219,234,245,251,246,239,226,218,215,211,
];

export function sampleOutlook() {
  const start = Date.parse('2026-01-01T06:00:00+05:30') / 1000;
  return {
    kind:'demo',
    hours:sampleValues.map((value,index) => ({time:start+index*hour,value})),
  };
}

export function modelOutlook(hourly,now) {
  if (!Array.isArray(hourly?.time) || !Array.isArray(hourly?.pm2_5)) return null;
  const floor = Math.floor(now / (hour * 1000)) * hour;
  const values = new Map();
  for (const [index,time] of hourly.time.entries()) {
    const value = hourly.pm2_5[index];
    if (Number.isInteger(time) && time >= floor && time < floor+hour*count &&
        Number.isFinite(value) && value >= 0) values.set(time,Math.round(value));
  }
  const hours = Array.from({length:count},(_,index) => {
    const time = floor+index*hour;
    return {time,value:values.get(time) ?? null};
  });
  return hours.some(point => point.value !== null) ? {kind:'model',hours} : null;
}
