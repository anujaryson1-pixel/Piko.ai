import fs from 'node:fs/promises';
import { build } from 'esbuild';
import path from 'node:path';
import { createRequire } from 'node:module';
const require=createRequire(import.meta.url);
// Resolve inside Node so Windows sandbox directory traversal does not affect the bundler.
const sourcePlugin={name:'local-source',setup(b){b.onResolve({filter:/.*/},args=>args.path==='./assets.mjs'?{path:args.path,external:true}:{path:args.path.startsWith('.')?path.resolve(path.dirname(args.importer),args.path):args.kind==='entry-point'?path.resolve(args.path):require.resolve(args.path),namespace:'source'});b.onLoad({filter:/.*/,namespace:'source'},async args=>({contents:await fs.readFile(args.path,'utf8'),loader:'js'}))}};
await fs.mkdir('dist/server',{recursive:true});await fs.mkdir('dist/.openai',{recursive:true});
const assets={};for(const [name,type] of [['index.html','text/html; charset=utf-8'],['app.js','text/javascript; charset=utf-8'],['style.css','text/css; charset=utf-8'],['landing.html','text/html; charset=utf-8'],['landing.css','text/css; charset=utf-8'],['landing.js','text/javascript; charset=utf-8'],['account-auth.js','text/javascript; charset=utf-8'],['pricing.html','text/html; charset=utf-8'],['pricing.css','text/css; charset=utf-8'],['pricing.js','text/javascript; charset=utf-8']])assets['/'+name]={type,body:await fs.readFile('web/'+name,'utf8')};
assets['/logo.png']={type:'image/png',base64:(await fs.readFile('web/logo.png')).toString('base64')};
await fs.writeFile('dist/server/assets.mjs','export const assets = '+JSON.stringify(assets)+';');
await build({entryPoints:['src/worker.mjs'],outfile:'dist/server/index.js',bundle:true,format:'esm',platform:'browser',target:'es2022',plugins:[sourcePlugin]});await fs.copyFile('.openai/hosting.json','dist/.openai/hosting.json');await fs.cp('drizzle','dist/.openai/drizzle',{recursive:true});
console.log('PIKO Worker and assets built.');

