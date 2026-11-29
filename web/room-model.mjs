const cfmFactor = 0.028316846592 * 60;

export function calculateRoom({length,width,height,cadr,unit}) {
  const quantities = [length,width,height];
  if (quantities.some(value => !Number.isFinite(value) || value < .1) ||
      length > 40 || width > 40 || height > 15) return null;
  const volume = length*width*height;
  if (!Number.isFinite(cadr) || cadr < .1 || cadr > 5000 || !['metric','cfm'].includes(unit)) {
    return {volume,delivery:null,equivalent:null};
  }
  const delivery = unit === 'cfm' ? cadr*cfmFactor : cadr;
  return {volume,delivery,equivalent:delivery/volume};
}
