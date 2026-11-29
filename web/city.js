import * as THREE from '/three.module.min.js';
import {makeCanvasRenderer} from '/canvas-city.js';

const locations = {
  exposure: new THREE.Vector3(-15, .1, 1),
  travel: new THREE.Vector3(8, .1, 6),
  indoor: new THREE.Vector3(16, .1, 16),
};
const colors = {
  base: 0x101c23, block: 0x25363b, road: 0x182328,
  line: 0x64847d, lime: 0xd7f992, orange: 0xff9a67,
};
const boxGeometry = new THREE.BoxGeometry();
const ringGeometry = new THREE.RingGeometry(1.22, 1.3, 40);
ringGeometry.rotateX(-Math.PI / 2);

function makeRandom(seed) {
  return () => {
    seed = (1664525 * seed + 1013904223) >>> 0;
    return seed / 4294967296;
  };
}

function box(parent, material, x, y, z, width, height, depth) {
  const mesh = new THREE.Mesh(boxGeometry, material);
  mesh.position.set(x, y, z);
  mesh.scale.set(width, height, depth);
  parent.add(mesh);
  return mesh;
}

function path(points, material, width) {
  const group = new THREE.Group();
  for (let index = 1; index < points.length; index++) {
    const [x1,z1] = points[index - 1];
    const [x2,z2] = points[index];
    box(group, material, (x1+x2)/2, .049, (z1+z2)/2,
      x1 === x2 ? width : Math.abs(x1-x2) + width, .026,
      z1 === z2 ? width : Math.abs(z1-z2) + width);
  }
  return group;
}

function createDistrict(city) {
  const urbanMaterials = [0x46605e,0x33494b,0x516b69,0x3a5056,0x607774]
    .map(color => new THREE.MeshStandardMaterial({ color, roughness:.92 }));
  const trim = new THREE.MeshStandardMaterial({ color:0x91a29a });
  const pavement = new THREE.MeshStandardMaterial({ color:colors.block });
  const street = new THREE.MeshBasicMaterial({ color:colors.road });
  const lawn = new THREE.MeshStandardMaterial({ color:0x364b43 });
  const fieldLines = new THREE.MeshBasicMaterial({color:0x7b9b72});
  const pavementMark = new THREE.MeshBasicMaterial({color:0x556c66});
  const base = new THREE.MeshStandardMaterial({ color:colors.base });
  const random = makeRandom(36801);
  const windows = [];

  box(city, base, 0, -.69, 0, 49, 1.1, 49);
  box(city, pavementMark, 0, -.94, 0, 49.1, .04, 49.1);

  for (const avenue of [-8, 8]) {
    box(city, street, avenue, -.105, 0, 2.35, .09, 48.8);
    box(city, street, 0, -.1, avenue, 48.8, .09, 2.35);
    for (let coordinate = -22; coordinate <= 22; coordinate += 2.4) {
      box(city, pavementMark, avenue, -.048, coordinate, .038, .018, .92);
      box(city, pavementMark, coordinate, -.048, avenue, .92, .018, .038);
    }
  }

  function tower(x,z,w,d,h,type) {
    box(city, urbanMaterials[type], x,h/2,z,w,h,d).userData.facade = true;
    box(city, trim, x,h+.025,z,w+.07,.07,d+.07);
    box(city, urbanMaterials[(type+1)%urbanMaterials.length], x,h+.21,z,w*.43,.36,d*.46);
    for (let floor = .48; floor < h-.25; floor += .43) {
      for (let offset = -w/2+.24; offset < w/2-.12; offset += .42) {
        windows.push([x+offset,floor,z+d/2+.016,.18,.115,.028,random()]);
        windows.push([x+offset,floor,z-d/2-.016,.18,.115,.028,random()]);
      }
      for (let offset = -d/2+.24; offset < d/2-.12; offset += .42) {
        windows.push([x+w/2+.016,floor,z+offset,.028,.115,.18,random()]);
        windows.push([x-w/2-.016,floor,z+offset,.028,.115,.18,random()]);
      }
    }
  }

  for (const x of [-16,0,16]) {
    for (const z of [-16,0,16]) {
      box(city, pavement, x, -.1, z, 13.4,.24,13.4);
      if (x === -16 && z === 0) {
        box(city,lawn,x,.045,z,11.2,.08,11.2);
        const lines = path([[-20.5,-3.2],[-11.5,-3.2],[-11.5,3.2],[-20.5,3.2],[-20.5,-3.2]],fieldLines,.085);
        lines.position.y = .067;
        city.add(lines);
        box(city,fieldLines,x,.13,z,.065,.02,6.4);
        continue;
      }
      if (x === 0 && z === -16) {
        box(city,lawn,0,.04,-16,11.9,.065,11.9);
        tower(0,-16,7.4,4.8,2.1,2);
        tower(0,-18.9,4.2,1.1,1.05,3);
        continue;
      }
      if (x === 16 && z === 16) {
        box(city,lawn,16,.04,16,11,.065,11);
        tower(16,16,5.8,5.8,2.4,2);
        tower(13,12,1.9,1.5,.77,3);
        continue;
      }
      for (const dx of [-4,0,4]) {
        for (const dz of [-4,0,4]) {
          if (random() < .16) continue;
          const height = 1.5 + Math.pow(random(),1.55) * 7.9;
          tower(x+dx,z+dz,1.8+random()*1.5,1.9+random()*1.5,height,Math.floor(random()*5));
        }
      }
    }
  }
  const facade = new THREE.InstancedMesh(boxGeometry,new THREE.MeshBasicMaterial({color:0xffffff}),windows.length);
  const transform = new THREE.Object3D();
  const dark = new THREE.Color(0x253237);
  const lit = new THREE.Color(0xc7ac7a);
  for (const [index,[x,y,z,w,h,d,lighting]] of windows.entries()) {
    transform.position.set(x,y,z);
    transform.scale.set(w,h,d);
    transform.updateMatrix();
    facade.setMatrixAt(index,transform.matrix);
    facade.setColorAt(index,lighting > .78 ? lit : dark);
  }
  city.add(facade);

  const canopyGeometry = new THREE.IcosahedronGeometry(1,1);
  const canopy = new THREE.MeshStandardMaterial({color:0x607b58});
  for (const [cx,cz] of [[-16,0],[16,16],[-16,16],[0,-16],[16,-16]]) {
    for (let index = 0; index < 12; index++) {
      const x = cx + (index < 6 ? -6 : 6);
      const z = cz + (index % 6 - 2.5) * 1.95;
      const tree = new THREE.Mesh(canopyGeometry,canopy);
      tree.position.set(x,.45,z);
      tree.scale.set(.34,.52,.34);
      city.add(tree);
    }
  }
}

function makeMarker(scene, position) {
  const material = new THREE.MeshBasicMaterial({color:colors.lime,transparent:true,opacity:.85,side:THREE.DoubleSide});
  const group = new THREE.Group();
  group.position.copy(position);
  for (const scale of [1,2.05,2.85]) {
    const ring = new THREE.Mesh(ringGeometry,material);
    ring.scale.setScalar(scale);
    group.add(ring);
  }
  scene.add(group);
  return group;
}

function particleField(scene) {
  const size = 64;
  const dot = document.createElement('canvas');
  dot.width = dot.height = size;
  const context = dot.getContext('2d');
  const gradient = context.createRadialGradient(32,32,0,32,32,32);
  gradient.addColorStop(0,'rgba(255,255,255,.85)');
  gradient.addColorStop(.32,'rgba(255,255,255,.29)');
  gradient.addColorStop(1,'rgba(255,255,255,0)');
  context.fillStyle = gradient;
  context.fillRect(0,0,size,size);
  const texture = new THREE.CanvasTexture(dot);
  const random = makeRandom(2026);
  const coords = new Float32Array(1200 * 3);
  for (let index = 0; index < coords.length; index += 3) {
    const a = (random()-.5)*44;
    const b = (random()-.5)*43;
    coords[index] = a;
    coords[index+1] = .7 + Math.pow(random(),1.45)*13;
    coords[index+2] = b;
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position',new THREE.BufferAttribute(coords,3));
  const hazeMaterial = new THREE.PointsMaterial({
    color:0xf08865, map:texture, transparent:true, depthWrite:false, opacity:.14, size:3.7,
  });
  const dustMaterial = new THREE.PointsMaterial({
    color:0xffc8a4, map:texture, transparent:true, depthWrite:false, opacity:.32, size:.37,
  });
  const haze = new THREE.Points(geometry,hazeMaterial);
  const dust = new THREE.Points(geometry,dustMaterial);
  scene.add(haze,dust);
  return {haze,dust};
}

export function mountCity(container, pins) {
  const canvas = document.createElement('canvas');
  const context = canvas.getContext('webgl2',{alpha:true,antialias:true,powerPreference:'low-power'});
  const renderer = context
    ? new THREE.WebGLRenderer({canvas,context,alpha:true,antialias:true,powerPreference:'low-power'})
    : makeCanvasRenderer();
  renderer.setPixelRatio(Math.min(window.devicePixelRatio,1.5));
  renderer.setClearColor(0x000000,0);
  renderer.domElement.setAttribute('aria-hidden','true');
  container.append(renderer.domElement);
  container.classList.add('has-webgl');
  container.dataset.renderer = context ? 'webgl' : 'canvas';
  const scene = new THREE.Scene();
  const camera = new THREE.OrthographicCamera(-40,40,25,-25,.5,180);
  scene.add(new THREE.HemisphereLight(0xe0f1ed,0x31434b,2.0));
  const key = new THREE.DirectionalLight(0xe6dfc8,2.1);
  key.position.set(-25,44,21);
  scene.add(key);
  const grid = new THREE.GridHelper(105,35,0x3d625d,0x304944);
  grid.position.y = -1.28;
  scene.add(grid);
  createDistrict(scene);

  const baselineMat = new THREE.MeshBasicMaterial({color:colors.orange});
  const activeMat = new THREE.MeshBasicMaterial({color:colors.lime});
  const mainRoute = [[16,8],[-8,8],[-8,-8],[-19,-8]];
  const backupRoute = [[8,18],[8,8],[-8,8],[-8,-8],[-19,-8]];
  const baseRoute = path(mainRoute,baselineMat,.32);
  const alternate = path(backupRoute,baselineMat,.22);
  alternate.position.set(.4,.03,.4);
  const adapted = path(mainRoute,activeMat,.36);
  const transit = path([[17,8],[8,8],[8,-8],[-13,-8]],
    new THREE.MeshBasicMaterial({color:0x99d5e8}),.26);
  transit.position.y = .06;
  const activeTravel = path([[16,16],[10,16],[10,10],[-12,10],[-12,8]],
    new THREE.MeshBasicMaterial({color:0xdcc691}),.17);
  activeTravel.position.y = .085;
  const exposurePath = path([[-20,0],[-12,0]],baselineMat,.23);
  exposurePath.position.y = .09;
  scene.add(baseRoute,alternate,adapted,transit,activeTravel,exposurePath);

  const markers = {
    exposure:makeMarker(scene,locations.exposure),
    travel:makeMarker(scene,locations.travel),
    indoor:makeMarker(scene,locations.indoor),
  };
  const room = new THREE.Group();
  room.position.set(16,3.35,16);
  const roomEdges = new THREE.LineSegments(new THREE.EdgesGeometry(new THREE.BoxGeometry(5.9,1.7,5.9)),
    new THREE.LineBasicMaterial({color:colors.lime,transparent:true,opacity:.8}));
  const roomFill = new THREE.Mesh(new THREE.BoxGeometry(5.9,1.7,5.9),
    new THREE.MeshBasicMaterial({color:colors.lime,transparent:true,opacity:.13,depthWrite:false}));
  room.add(roomEdges,roomFill);
  scene.add(room);
  const roof = new THREE.Vector3(16,4.55,16);
  const plannedExercise = new THREE.Vector3(0,2.26,-16);
  const park = new THREE.Vector3(-15,.7,1);
  const travelPin = new THREE.Vector3(8,.72,6);
  const atmospheric = particleField(scene);

  const pinSelect = Object.fromEntries(
    [...pins.querySelectorAll('[data-pin]')].map(element => [element.dataset.pin,element]),
  );
  const reduce = window.matchMedia('(prefers-reduced-motion: reduce)');
  let angle = .59;
  let elevation = .65;
  let width = 1;
  let height = 1;
  let lens = 'exposure';
  let view = 'plan';
  let raf = 0;
  let visible = true;
  let lost = false;
  let lastDraw = -Infinity;
  let pointer;
  let state = {activity:null,journey:null,home:null,minutes:45,travel:'car',level:'severe'};
  const projection = new THREE.Vector3();
  const target = new THREE.Vector3();
  const center = new THREE.Vector3();

  function draw(time) {
    raf = 0;
    if (lost || !visible || document.hidden) return;
    camera.position.set(Math.sin(angle)*Math.cos(elevation)*85,Math.sin(elevation)*85,Math.cos(angle)*Math.cos(elevation)*85);
    target.set(width < 600 ? 0 : -.8,1.4,0);
    camera.position.add(target);
    camera.lookAt(target);
    if (!reduce.matches) {
      atmospheric.haze.rotation.y = Math.sin(time/15400) * .2;
      atmospheric.dust.rotation.y = Math.sin(time/17600) * .16;
      markers[lens].scale.setScalar(1 + Math.sin(time/900)*.055);
    }
    if (context || reduce.matches || time-lastDraw > 38) {
      renderer.render(scene,camera,atmospheric.haze.material.opacity,reduce.matches ? 0 : time);
      lastDraw = time;
    }
    const pinPositions = {
      exposure:markers.exposure.position.equals(plannedExercise) ? center.copy(plannedExercise).setY(3.1) : park,
      travel:travelPin,
      indoor:roof,
    };
    for (const [name,position] of Object.entries(pinPositions)) {
      projection.copy(position).project(camera);
      const x = Math.round((projection.x*.5+.5)*width);
      const y = Math.round((.5-projection.y*.5)*height);
      if (name === lens) {
        pinSelect[name].style.transform = 'translate(' + x + 'px,' + y + 'px) translate(-50%,-125%)';
      }
    }
    if (!reduce.matches) requestDraw();
  }
  function requestDraw() {
    if (!raf && visible && !lost && !document.hidden) raf = requestAnimationFrame(draw);
  }
  function resize() {
    width = container.clientWidth;
    height = container.clientHeight;
    if (!width || !height) return;
    const ratio = width / height;
    const extent = Math.max(28, 32 / ratio);
    camera.left = -extent * ratio;
    camera.right = extent * ratio;
    camera.top = extent;
    camera.bottom = -extent;
    camera.updateProjectionMatrix();
    renderer.setSize(width,height,false);
    lastDraw = -Infinity;
    requestDraw();
  }
  function update(next) {
    state = next.state;
    lens = next.lens;
    view = next.view;
    const before = view === 'before';
    renderer.invalidate?.();
    lastDraw = -Infinity;
    const pool = state.journey === 'pool';
    const moved = state.activity === 'indoors';
    const paused = state.activity === 'postpone';
    const dirty = state.level === 'severe';
    atmospheric.haze.material.opacity = dirty ? .24 : state.level === 'low' ? .025 : .072;
    atmospheric.dust.material.opacity = dirty ? .52 : state.level === 'low' ? .16 : .28;
    baseRoute.visible = lens === 'travel' && state.travel === 'car' && (before || !pool);
    alternate.visible = baseRoute.visible && before && pool;
    adapted.visible = lens === 'travel' && !before && pool;
    transit.visible = lens === 'travel' && state.travel === 'bus';
    activeTravel.visible = lens === 'travel' && state.travel === 'walk';
    room.visible = lens === 'indoor';
    roomFill.material.color.setHex(before ? colors.orange : colors.lime);
    roomEdges.material.color.setHex(before ? colors.orange : colors.lime);
    roomFill.material.opacity = before ? .18 : state.home === 'filter' ? .27 : .11;
    exposurePath.visible = lens === 'exposure' && state.minutes > 0 && (before || (!moved && !paused));
    markers.exposure.position.copy(!before && moved ? plannedExercise : locations.exposure);
    for (const [name,marker] of Object.entries(markers)) {
      const active = name === lens;
      marker.visible = active;
      marker.scale.setScalar(1);
      const inactivePlan = name === 'exposure' && paused && !before;
      for (const ring of marker.children) {
        ring.material.opacity = inactivePlan ? .32 : .87;
        ring.material.color.setHex(before ? colors.orange : colors.lime);
      }
      pinSelect[name].dataset.active = String(active);
      pinSelect[name].style.opacity = active ? '1' : '0';
    }
    pinSelect.exposure.textContent = !before && moved ? 'Indoor activity' : 'Outdoor activity';
    pinSelect.travel.textContent = pool ? (before ? 'Separate pickups' : 'Shared pickup') : 'Travel';
    pinSelect.indoor.textContent = 'Home';
    requestDraw();
  }
  function reset() {
    angle = .59;
    elevation = .65;
    requestDraw();
  }
  function release(event) {
    if (pointer?.id === event.pointerId) pointer = null;
  }
  const surface = renderer.domElement;
  surface.addEventListener('pointerdown',event => {
    if (event.button !== 0) return;
    surface.setPointerCapture(event.pointerId);
    pointer = {id:event.pointerId,x:event.clientX,y:event.clientY};
  });
  surface.addEventListener('pointermove',event => {
    if (!pointer || pointer.id !== event.pointerId) return;
    const dx = event.clientX-pointer.x;
    const dy = event.clientY-pointer.y;
    angle -= dx*.007;
    elevation = THREE.MathUtils.clamp(elevation+dy*.005,.31,1.21);
    pointer.x = event.clientX;
    pointer.y = event.clientY;
    requestDraw();
  });
  surface.addEventListener('pointerup',release);
  surface.addEventListener('pointercancel',release);
  surface.addEventListener('lostpointercapture',release);
  surface.addEventListener('webglcontextlost',event => {
    event.preventDefault();
    lost = true;
    container.classList.remove('has-webgl');
    for (const pin of Object.values(pinSelect)) pin.style.visibility = 'hidden';
  });
  surface.addEventListener('webglcontextrestored',() => {
    lost = false;
    container.classList.add('has-webgl');
    for (const pin of Object.values(pinSelect)) pin.style.visibility = '';
    requestDraw();
  });
  new ResizeObserver(resize).observe(container);
  new IntersectionObserver(([entry]) => {
    visible = entry.isIntersecting;
    requestDraw();
  }).observe(container);
  document.addEventListener('visibilitychange',requestDraw);
  reduce.addEventListener('change',requestDraw);
  resize();

  return {update,reset};
}
