import http from 'node:http';import fs from 'node:fs';import {Readable} from 'node:stream';import worker from '../dist/server/index.js';import {database,bucket} from './local-store.mjs';
fs.mkdirSync('.local',{recursive:true});const env={DB:database('.local/piko.sqlite'),BUCKET:bucket('.local/files')};
try{for(const line of fs.readFileSync('.env','utf8').split(/\r?\n/)){const i=line.indexOf('=');if(i>0&&!line.startsWith('#'))env[line.slice(0,i)]=line.slice(i+1)}}catch{}
env.PIKO_PUBLIC_ORIGIN=env.PIKO_PUBLIC_ORIGIN||'http://127.0.0.1:4173';
http.createServer(async(req,res)=>{try{const url=new URL(req.url,'http://127.0.0.1:4173');if(req.headers.host!=='127.0.0.1:4173'){res.writeHead(403);return res.end()}
const headers=new Headers();for(const [k,v] of Object.entries(req.headers))if(v)headers.set(k,Array.isArray(v)?v.join(','):v);
const request=new Request(url,{method:req.method,headers,...(!['GET','HEAD'].includes(req.method)?{body:Readable.toWeb(req),duplex:'half'}:{})});const response=await worker.fetch(request,env,{waitUntil:p=>p.catch(console.error)});res.writeHead(response.status,Object.fromEntries(response.headers));if(response.body)Readable.fromWeb(response.body).pipe(res);else res.end()}catch(e){console.error(e);res.writeHead(500);res.end('Local server error')}}).listen(4173,'127.0.0.1',()=>console.log('http://127.0.0.1:4173 — PIKO AI with Google authentication'));
