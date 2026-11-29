const navy = '#111c20';
const paper = '#f0f3e9';
const green = '#d0f78b';
const orange = '#ffae89';
const muted = '#bccbc7';
const width = 1056;
const margin = 72;

function wrap(context,text,lineWidth) {
  const lines = [];
  let line = '';
  for (const word of text.split(/\s+/u)) {
    const next = line ? line + ' ' + word : word;
    if (context.measureText(next).width <= lineWidth) {
      line = next;
      continue;
    }
    if (line) lines.push(line);
    line = '';
    for (const character of word) {
      if (context.measureText(line+character).width > lineWidth && line) {
        lines.push(line);
        line = '';
      }
      line += character;
    }
  }
  if (line) lines.push(line);
  return lines;
}

export function makeNoticeImage(notice) {
  const canvas = document.createElement('canvas');
  const context = canvas.getContext('2d');
  if (!context) return Promise.resolve(null);
  const marks = [];
  let y = 65;
  const column = width-margin*2;

  function text(value,{size,leading,weight=400,color=paper,after=0,mono=false}) {
    const font = weight + ' ' + size + 'px ' + (mono ? 'monospace' : 'Arial, sans-serif');
    context.font = font;
    for (const line of wrap(context,value,column)) {
      marks.push({font,line,color,y});
      y += leading;
    }
    y += after;
  }
  function divider() {
    marks.push({rule:true,y});
    y += 28;
  }

  text(notice.air.sample ? 'SMOGWISE  /  EXAMPLE ONLY' : 'SMOGWISE  /  OUTDOOR AIR', {
    size:22,leading:28,weight:700,color:notice.air.sample ? orange : green,after:18,mono:true,
  });
  text(notice.title,{size:61,leading:67,weight:750,after:3});
  text(notice.city,{size:33,leading:42,weight:650,color:green,after:16});
  text(notice.air.summary,{size:30,leading:38,weight:650,after:4,mono:true});
  text(notice.air.detail,{size:24,leading:32,color:muted,after:25});
  divider();
  for (const action of notice.actions) {
    text(action.group.toUpperCase(),{size:18,leading:23,weight:700,color:green,after:6,mono:true});
    text(action.title,{size:34,leading:41,weight:750,after:5});
    text(action.detail,{size:27,leading:35,after:8});
    text(action.impact,{size:24,leading:32,color:muted,after:21});
  }
  if (notice.tripLine) {
    divider();
    text('COORDINATED PICKUP',{size:18,leading:23,weight:700,color:green,after:7,mono:true});
    text(notice.tripLine,{size:27,leading:36,after:18});
  }
  divider();
  text('Smogwise · Daily air planner',{size:20,leading:26,color:muted,mono:true});

  canvas.width = width;
  canvas.height = Math.ceil(y+45);
  context.fillStyle = navy;
  context.fillRect(0,0,canvas.width,canvas.height);
  context.fillStyle = green;
  context.fillRect(0,0,width,7);
  context.textBaseline = 'top';
  for (const mark of marks) {
    if (mark.rule) {
      context.fillStyle = '#46615c';
      context.fillRect(margin,mark.y,column,1);
      continue;
    }
    context.font = mark.font;
    context.fillStyle = mark.color;
    context.fillText(mark.line,margin,mark.y);
  }
  return new Promise(resolve => canvas.toBlob(resolve,'image/png'));
}
