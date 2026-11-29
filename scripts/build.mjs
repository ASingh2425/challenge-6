import {mkdir,readFile,writeFile} from 'node:fs/promises';

const root = new URL('../',import.meta.url);
const assets = {};
for (const [route,file,type] of [
  ['/','index.html','text/html; charset=utf-8'],
  ['/style.css','style.css','text/css; charset=utf-8'],
  ['/app.js','app.js','application/javascript; charset=utf-8'],
  ['/city.js','city.js','application/javascript; charset=utf-8'],
  ['/canvas-city.js','canvas-city.js','application/javascript; charset=utf-8'],
  ['/impact.mjs','impact.mjs','application/javascript; charset=utf-8'],
  ['/scenarios.mjs','scenarios.mjs','application/javascript; charset=utf-8'],
  ['/air-outlook.js','air-outlook.js','application/javascript; charset=utf-8'],
  ['/community.js','community.js','application/javascript; charset=utf-8'],
  ['/notice.mjs','notice.mjs','application/javascript; charset=utf-8'],
  ['/notice-image.js','notice-image.js','application/javascript; charset=utf-8'],
  ['/revision.mjs','revision.mjs','application/javascript; charset=utf-8'],
  ['/assistant.js','assistant.js','application/javascript; charset=utf-8'],
  ['/walkthrough-steps.mjs','walkthrough-steps.mjs','application/javascript; charset=utf-8'],
  ['/walkthrough.js','walkthrough.js','application/javascript; charset=utf-8'],
  ['/travel-options.mjs','travel-options.mjs','application/javascript; charset=utf-8'],
  ['/travel-comparison.js','travel-comparison.js','application/javascript; charset=utf-8'],
  ['/indoor-room.js','indoor-room.js','application/javascript; charset=utf-8'],
  ['/room-model.mjs','room-model.mjs','application/javascript; charset=utf-8'],
  ['/room-drawing.js','room-drawing.js','application/javascript; charset=utf-8'],
]) {
  assets[route] = {type,body:await readFile(new URL('web/' + file,root),'utf8')};
}
for (const file of ['three.module.min.js','three.core.min.js']) {
  assets['/' + file] = {
    type:'application/javascript; charset=utf-8',
    body:await readFile(new URL('node_modules/three/build/' + file,root),'utf8'),
  };
}
assets['/three-license.txt'] = {
  type:'text/plain; charset=utf-8',
  body:await readFile(new URL('node_modules/three/LICENSE',root),'utf8'),
};
if (process.argv.includes('--vercel')) {
  const directory = new URL('public/',root);
  await mkdir(directory,{recursive:true});
  await Promise.all(Object.entries(assets).map(([route,{body}]) =>
    writeFile(new URL(route === '/' ? 'index.html' : route.slice(1),directory),body)));
} else {
  const directory = new URL('dist/server/',root);
  await mkdir(directory,{recursive:true});
  await writeFile(new URL('assets.js',directory),'export default ' + JSON.stringify(assets) + ';\n');
  for (const component of ['handler','planner','gemini','outlook']) {
    const source = await readFile(new URL('src/' + component + '.mjs',root),'utf8');
    await writeFile(new URL(component + '.mjs',directory),source);
  }
  await writeFile(new URL('index.js',directory),`import {createHandler} from './handler.mjs';
import assets from './assets.js';
export default {fetch: createHandler(assets)};
`);
}
