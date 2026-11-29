const floor = '#29403e';
const line = '#55756c';
const edge = '#9db8a8';
const accent = '#d0f78b';

export function makeRoomDrawing(canvas) {
  const context = canvas.getContext('2d');
  if (!context) return null;

  return function draw({length,width,height,rated}) {
    const box = canvas.getBoundingClientRect();
    if (!box.width || !box.height) return;
    const ratio = Math.min(window.devicePixelRatio,2);
    canvas.width = Math.round(box.width*ratio);
    canvas.height = Math.round(box.height*ratio);
    context.setTransform(ratio,0,0,ratio,0,0);

    const w = box.width;
    const h = box.height;
    const xMax = Math.max(.5,length || 4);
    const yMax = Math.max(.5,width || 3);
    const zMax = Math.max(.5,height || 2.8);
    const scale = Math.min(w*.75/(xMax+yMax),h*.66/((xMax+yMax)*.45+zMax));
    const offset = [w/2-(xMax-yMax)*scale/2,h*.49+zMax*scale/2-(xMax+yMax)*scale*.225];
    const project = (x,y,z) => [offset[0]+(x-y)*scale,offset[1]+((x+y)*.45-z)*scale];

    function polygon(coords,fill,stroke=line) {
      const [first,...rest] = coords.map(point => project(...point));
      context.beginPath();
      context.moveTo(...first);
      for (const point of rest) context.lineTo(...point);
      context.closePath();
      context.fillStyle = fill;
      context.fill();
      context.strokeStyle = stroke;
      context.stroke();
    }

    function segment(from,to,stroke=line) {
      context.beginPath();
      context.moveTo(...project(...from));
      context.lineTo(...project(...to));
      context.strokeStyle = stroke;
      context.stroke();
    }

    polygon([[0,0,0],[xMax,0,0],[xMax,yMax,0],[0,yMax,0]],floor);
    polygon([[0,0,0],[0,yMax,0],[0,yMax,zMax],[0,0,zMax]],'#263d3e');
    polygon([[0,0,0],[xMax,0,0],[xMax,0,zMax],[0,0,zMax]],'#304a48');
    for (let fraction=.125; fraction<1; fraction+=.125) {
      segment([xMax*fraction,0,0],[xMax*fraction,yMax,0]);
      segment([0,yMax*fraction,0],[xMax,yMax*fraction,0]);
    }
    const wx = xMax*.23;
    const wr = xMax*.66;
    const bottom = zMax*.51;
    const top = zMax*.82;
    polygon([[wx,0,bottom],[wr,0,bottom],[wr,0,top],[wx,0,top]],'#172d34',edge);
    segment([(wx+wr)/2,0,bottom],[(wx+wr)/2,0,top],edge);
    segment([wx,0,(bottom+top)/2],[wr,0,(bottom+top)/2],edge);

    const fx = xMax*.63, fy = yMax*.63;
    const dx = xMax*.12, dy = yMax*.15, dz = zMax*.28;
    const face = rated ? '#799c70' : '#526761';
    polygon([[fx,fy+dy,0],[fx+dx,fy+dy,0],[fx+dx,fy+dy,dz],[fx,fy+dy,dz]],face,edge);
    polygon([[fx+dx,fy,0],[fx+dx,fy+dy,0],[fx+dx,fy+dy,dz],[fx+dx,fy,dz]],'#465a53',edge);
    polygon([[fx,fy,dz],[fx+dx,fy,dz],[fx+dx,fy+dy,dz],[fx,fy+dy,dz]],'#c6d6b7',edge);
    for (let index=1; index<=4; index++) {
      const z = dz*index/7;
      segment([fx+dx*.18,fy+dy,z],[fx+dx*.82,fy+dy,z],'#243a36');
    }
    if (rated) {
      const [px,py] = project(fx+dx*.5,fy+dy*.5,dz+.09);
      for (let index=0; index<4; index++) {
        context.beginPath();
        context.ellipse(px,py-index*dy*scale/.81,Math.min(9+index*6,w*.15),3+index*.9,0,0,Math.PI*2);
        context.strokeStyle = accent;
        context.globalAlpha = .78-index*.14;
        context.stroke();
      }
      context.globalAlpha = 1;
    }
  };
}
