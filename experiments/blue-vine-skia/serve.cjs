/* global __dirname */
// Local-only preview. Serve the original TypeScript grammar in memory.
const fs = require('node:fs');
const http = require('node:http');
const path = require('node:path');
const { stripTypeScriptTypes } = require('node:module');
const port = Number(process.env.PORT || 54886);
const file = (...names) => path.join(__dirname, ...names);
const grammar = [file('../../src/components/garden/vine-lsystem.ts'), file('vine-lsystem.ts')].find(f=>fs.existsSync(f));
const bin = [file('runtime'),file('node_modules/canvaskit-wasm/bin'),
  file('../../.codex_tmp/skia-web/node_modules/canvaskit-wasm/bin'),
  file('../../node_modules/canvaskit-wasm/bin')].find(p=>fs.existsSync(path.join(p,'canvaskit.wasm')));
if (!grammar || !bin || !stripTypeScriptTypes) throw Error('Need Node >=22.13, vine-lsystem.ts and CanvasKit 0.41.0. See README.');
const types = {'.html':'text/html; charset=utf-8','.wasm':'application/wasm','.css':'text/css','.png':'image/png','.js':'text/javascript; charset=utf-8'};
const paths = new Map(['index.html','style.css','lab.js','render.js','paint.js','layout.js',
  'art/window.png','art/pot.png','art/concept.png','art/leaves.png'].map(x=>['/'+x,file(x)]));
for (const n of ['canvaskit.js','canvaskit.wasm']) paths.set('/'+n,path.join(bin,n));
const host = '127.0.0.1';
http.createServer((req,res)=>{
  const route = req.url.split('?')[0];
  const url = route==='/' ? '/index.html' : route;
  if (req.method !== 'GET' && req.method !== 'HEAD') {res.writeHead(405); return res.end();}
  if (url==='/health') return res.end('focus-skia-lab-1');
  if (url==='/grammar.js') {
    res.setHeader('Content-Type',types['.js']);
    res.setHeader('Cache-Control','no-store');
    return res.end(stripTypeScriptTypes(fs.readFileSync(grammar,'utf8')));
  }
  const target=paths.get(url);
  if (!target || !fs.existsSync(target)) {res.writeHead(404); return res.end('Not found');}
  res.writeHead(200,{'Content-Type':types[path.extname(url)],'X-Content-Type-Options':'nosniff',
    'Cache-Control':/\.(wasm|png)$/.test(url)?'private, max-age=3600':'no-store'});
  if(req.method==='HEAD') return res.end();
  fs.createReadStream(target).on('error',()=>res.destroy()).pipe(res);
}).listen(port,host,()=>console.log('http://'+host+':'+port+'/'));
