import {createServer} from 'node:http';
import {Readable} from 'node:stream';
import {parseArgs} from 'node:util';
import worker from '../dist/server/index.js';

const {values} = parseArgs({options:{
  host:{type:'string',default:'0.0.0.0'},
  port:{type:'string',default:process.env.PORT || '8787'},
  strictPort:{type:'boolean'},
}});
const port = Number(values.port);
createServer(async (incoming,outgoing) => {
  try {
    const protocol = incoming.headers['x-forwarded-proto'] === 'https' ? 'https' : 'http';
    const base = protocol + '://' + (incoming.headers.host || 'localhost:' + port);
    const hasBody = !['GET','HEAD'].includes(incoming.method);
    const request = new Request(new URL(incoming.url,base),{
      method:incoming.method,headers:incoming.headers,
      ...(hasBody && {body:Readable.toWeb(incoming),duplex:'half'}),
    });
    const response = await worker.fetch(request,process.env);
    outgoing.writeHead(response.status,Object.fromEntries(response.headers));
    if (response.body) Readable.fromWeb(response.body).pipe(outgoing);
    else outgoing.end();
  } catch {
    outgoing.writeHead(500,{'content-type':'text/plain'});
    outgoing.end('Service temporarily unavailable.');
  }
}).listen(port,values.host,() => console.log('Smogwise on port ' + port));
