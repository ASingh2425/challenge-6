import * as THREE from '/three.module.min.js';

const corners = [
  [-.5,-.5,-.5],[.5,-.5,-.5],[.5,.5,-.5],[-.5,.5,-.5],
  [-.5,-.5,.5],[.5,-.5,.5],[.5,.5,.5],[-.5,.5,.5],
].map(position => new THREE.Vector3(...position));
const faces = [
  {indices:[4,5,6,7],normal:'z',shade:.79},
  {indices:[1,0,3,2],normal:'z',shade:.71},
  {indices:[5,1,2,6],normal:'x',shade:.61},
  {indices:[0,4,7,3],normal:'x',shade:.66},
  {indices:[7,6,2,3],normal:'y',shade:1.14},
  {indices:[0,1,5,4],normal:'y',shade:.6},
];
const edges = [[0,1],[1,2],[2,3],[3,0],[4,5],[5,6],[6,7],[7,4],[0,4],[1,5],[2,6],[3,7]];
const pixel = new THREE.Vector3();
const point = new THREE.Vector3();
const color = new THREE.Color();

function polygon(context, vertices) {
  context.beginPath();
  context.moveTo(vertices[0][0],vertices[0][1]);
  for (const [x,y] of vertices.slice(1)) context.lineTo(x,y);
  context.closePath();
}

function mix(a,b,amount) {
  return [a[0]+(b[0]-a[0])*amount,a[1]+(b[1]-a[1])*amount];
}

function windows(context, bounds, wide, tall, seed) {
  const cols = Math.min(9,Math.floor(wide/.42));
  const rows = Math.min(21,Math.floor(tall/.43));
  const [bottomLeft,bottomRight,topRight,topLeft] = bounds;
  for (let row = 0; row < rows; row++) {
    const y = (row+.65)/(rows+.15);
    const start = mix(bottomLeft,topLeft,y);
    const end = mix(bottomRight,topRight,y);
    for (let column = 0; column < cols; column++) {
      const luminous = (column*13+row*3+seed) % 13 > 9;
      const [x,yy] = mix(start,end,(column+.5)/cols);
      context.fillStyle = luminous ? '#bfa978' : '#27383b';
      context.globalAlpha = luminous ? .77 : .76;
      context.fillRect(x,yy,Math.max(1,Math.abs(end[0]-start[0])/cols*.31),1.45);
    }
  }
  context.globalAlpha = 1;
}

export function makeCanvasRenderer() {
  const domElement = document.createElement('canvas');
  const backing = document.createElement('canvas');
  const screen = domElement.getContext('2d',{alpha:true});
  const staticLayer = backing.getContext('2d',{alpha:true});
  if (!screen || !staticLayer) throw new Error('Canvas rendering is unavailable.');
  let width, height, reload = true, cameraHash = '', ratio = 1;
  const sparks = Array.from({length:360},(_,index) => [
    Math.sin(index*174.53)*21,
    .9 + (Math.cos(index*44.1)*.5+.5)**2*15,
    Math.cos(index*79.11)*21,
  ]);

  function project(local, object, camera) {
    pixel.copy(local);
    if (object) pixel.applyMatrix4(object.matrixWorld);
    pixel.project(camera);
    return [(pixel.x*.5+.5)*width,(.5-pixel.y*.5)*height,pixel.z];
  }

  function geometryPass(scene,camera) {
    staticLayer.clearRect(0,0,width,height);
    const ground = [];
    const jobs = [];
    const overlays = [];
    scene.updateMatrixWorld();
    camera.updateMatrixWorld();
    scene.traverseVisible(object => {
      if (object.isGridHelper) {
        const geometry = object.geometry.getAttribute('position');
        staticLayer.strokeStyle = '#43635d4a';
        staticLayer.lineWidth = .75;
        staticLayer.beginPath();
        for (let index = 0; index < geometry.count; index += 2) {
          const [x1,y1] = project(point.fromBufferAttribute(geometry,index),object,camera);
          const [x2,y2] = project(point.fromBufferAttribute(geometry,index+1),object,camera);
          staticLayer.moveTo(x1,y1);
          staticLayer.lineTo(x2,y2);
        }
        staticLayer.stroke();
      } else if (object.isMesh && !object.isInstancedMesh && object.geometry.type === 'BoxGeometry') {
        const projected = corners.map(corner => project(corner,object,camera));
        const worldHeight = object.getWorldPosition(point).y + object.scale.y / 2;
        const layer = worldHeight < .18 ? ground : jobs;
        for (const entry of faces) {
          const vertices = entry.indices.map(index => projected[index]);
          const [a,b,c] = vertices;
          const area = (b[0]-a[0])*(c[1]-a[1]) - (b[1]-a[1])*(c[0]-a[0]);
          if (area >= -.015) continue;
          const fill = color.copy(object.material.color);
          if (object.material.isMeshStandardMaterial) fill.multiplyScalar(entry.shade);
          layer.push({
            kind:'face',vertices,depth:vertices.reduce((sum,coords) => sum+coords[2],0)/4,
            color:'#'+fill.getHexString(),facade:object.userData.facade && entry.normal !== 'y',
            wide:entry.normal === 'x' ? object.scale.z : object.scale.x,height:object.scale.y,
            seed:Math.floor(object.position.x**2+object.position.z**2),
            opacity:object.material.opacity,worldHeight,
          });
        }
      } else if (object.isMesh && object.geometry.type === 'IcosahedronGeometry') {
        const [x,y,depth] = project(point.set(0,0,0),object,camera);
        const [sx] = project(point.set(1,0,0),object,camera);
        const [,sy] = project(point.set(0,1,0),object,camera);
        jobs.push({kind:'tree',x,y,depth,rx:Math.max(1,Math.abs(x-sx)),ry:Math.max(1,Math.abs(y-sy))});
      } else if (object.isMesh && object.geometry.type === 'RingGeometry') {
        const [x,y] = project(point.set(0,0,0),object,camera);
        const [ex,ey] = project(point.set(1.3,0,0),object,camera);
        const radius = Math.hypot(x-ex,y-ey);
        const ringColor = '#' + object.material.color.getHexString();
        overlays.push(() => {
          staticLayer.beginPath();
          staticLayer.ellipse(x,y,radius,radius*.52,0,0,Math.PI*2);
          staticLayer.lineWidth = 1;
          staticLayer.strokeStyle = ringColor;
          staticLayer.globalAlpha = object.material.opacity*.82;
          staticLayer.stroke();
          staticLayer.globalAlpha = 1;
        });
      } else if (object.isLineSegments && object.geometry.type === 'EdgesGeometry') {
        const geo = object.geometry.parameters.geometry;
        const vertices = corners.map(corner => project(point.copy(corner).multiply(
          new THREE.Vector3(geo.parameters.width,geo.parameters.height,geo.parameters.depth),
        ),object,camera));
        overlays.push(() => {
          staticLayer.beginPath();
          for (const [from,to] of edges) {
            staticLayer.moveTo(vertices[from][0],vertices[from][1]);
            staticLayer.lineTo(vertices[to][0],vertices[to][1]);
          }
          staticLayer.strokeStyle = '#' + object.material.color.getHexString();
          staticLayer.lineWidth = 1;
          staticLayer.stroke();
        });
      }
    });
    const farFirst = (a,b) => b.depth-a.depth;
    ground.sort((a,b) => a.worldHeight-b.worldHeight || farFirst(a,b));
    for (const sketch of [...ground,...jobs.sort(farFirst)]) {
      if (sketch.kind === 'tree') {
        staticLayer.beginPath();
        staticLayer.ellipse(sketch.x,sketch.y,sketch.rx,sketch.ry,0,0,Math.PI*2);
        staticLayer.fillStyle = '#778769';
        staticLayer.fill();
        continue;
      }
      polygon(staticLayer,sketch.vertices);
      staticLayer.globalAlpha = sketch.opacity;
      staticLayer.fillStyle = sketch.color;
      staticLayer.fill();
      staticLayer.globalAlpha = 1;
      if (sketch.facade) {
        windows(staticLayer,sketch.vertices,sketch.wide,sketch.height,sketch.seed);
      }
    }
    for (const overlay of overlays) overlay();
  }

  function atmosphere(camera,opacity,time) {
    const [x,y] = project(point.set(0,3,0),null,camera);
    const radius = Math.min(width,height)*.43;
    const haze = screen.createRadialGradient(x,y,0,x,y,radius);
    haze.addColorStop(0,'rgba(236,139,102,'+opacity*1.43+')');
    haze.addColorStop(.6,'rgba(231,125,93,'+opacity*.78+')');
    haze.addColorStop(1,'rgba(217,111,88,0)');
    screen.fillStyle = haze;
    screen.fillRect(x-radius,y-radius,radius*2,radius*2);
    screen.fillStyle = '#ffc6a0';
    for (const [index,[px,py,pz]] of sparks.entries()) {
      const breeze = Math.sin(time/5200+index*.067)*2.6;
      const [sx,sy] = project(point.set(px+breeze,py,pz),null,camera);
      const size = index % 19 === 0 ? 2.3 : .9;
      screen.globalAlpha = opacity*(.37+(index%11)*.15);
      screen.fillRect(sx,sy,size,size);
    }
    screen.globalAlpha = 1;
  }

  return {
    domElement,
    setPixelRatio(value) { ratio = Math.min(value,1.35); },
    setClearColor() {},
    setSize(w,h) {
      width = w;
      height = h;
      domElement.width = backing.width = Math.ceil(w*ratio);
      domElement.height = backing.height = Math.ceil(h*ratio);
      staticLayer.setTransform(ratio,0,0,ratio,0,0);
      screen.setTransform(ratio,0,0,ratio,0,0);
      reload = true;
    },
    invalidate() { reload = true; },
    render(scene,camera,opacity,time) {
      const hash = camera.position.toArray().join(',');
      if (reload || cameraHash !== hash) {
        geometryPass(scene,camera);
        cameraHash = hash;
        reload = false;
      }
      screen.clearRect(0,0,width,height);
      screen.drawImage(backing,0,0,width,height);
      atmosphere(camera,opacity,time);
    },
  };
}
