import test from 'node:test';
import assert from 'node:assert/strict';
import {generateKeyPair,SignJWT,exportJWK} from 'jose';
import {googleRoute,googleIdentity,verifyGoogleToken} from '../src/google-auth.mjs';
import {database} from '../scripts/local-store.mjs';
import worker from '../dist/server/index.js';
const env={DB:database(),GOOGLE_CLIENT_ID:'test-client',GOOGLE_CLIENT_SECRET:'test-only',PIKO_PUBLIC_ORIGIN:'https://piko.test'};
const request=(path,cookie='',method='GET',origin)=>new Request('https://piko.test'+path,{method,headers:{cookie,...(origin?{origin}:{})}});
const {privateKey,publicKey}=await generateKeyPair('RS256');
const sign=(nonce,options={})=>new SignJWT({nonce,email:'tester@example.test',email_verified:true,name:'Tester',...options}).setProtectedHeader({alg:'RS256',kid:'test-key'}).setSubject('google-stable-id').setIssuer('https://accounts.google.com').setAudience('test-client').setIssuedAt().setExpirationTime('5m').sign(privateKey);
test('ID tokens require valid audience, issuer, nonce, signature and verified email',async()=>{
 const token=await sign('nonce');assert.equal((await verifyGoogleToken(token,'test-client','nonce',publicKey)).id,'google:google-stable-id');
 await assert.rejects(verifyGoogleToken(token,'other-client','nonce',publicKey));
 await assert.rejects(verifyGoogleToken(token,'test-client','wrong',publicKey));
 await assert.rejects(verifyGoogleToken(await sign('nonce',{email_verified:false}),'test-client','nonce',publicKey));
 await assert.rejects(verifyGoogleToken(await sign('nonce',{azp:'attacker'}),'test-client','nonce',publicKey));
 const foreign=await generateKeyPair('RS256');await assert.rejects(verifyGoogleToken(token,'test-client','nonce',foreign.publicKey));
});
test('unconfigured Google and anonymous workspace fail closed',async()=>{
 assert.equal((await googleRoute(request('/auth/google'),{})).headers.get('location'),'/auth?error=unavailable');
 const r=await worker.fetch(request('/workspace'),env,{});assert.equal(r.status,303);assert.equal(r.headers.get('location'),'/auth?mode=login');
});
test('Google callback verifies browser binding, stores opaque session, rejects replay and supports logout',async()=>{
 const start=await googleRoute(request('/auth/google'),env);const auth=new URL(start.headers.get('location'));
 assert.equal(auth.origin,'https://accounts.google.com');assert.equal(auth.searchParams.get('code_challenge_method'),'S256');
 const state=auth.searchParams.get('state'),nonce=auth.searchParams.get('nonce');const stateCookie=start.headers.get('set-cookie').split(';')[0];
 const callback='/auth/google/callback?code=code&state='+state;
 assert.equal((await googleRoute(request(callback),env)).headers.get('location'),'/auth?error=expired');
 const original=globalThis.fetch;const jwk={...await exportJWK(publicKey),kid:'test-key',alg:'RS256',use:'sig'};
 let exchanges=0;
 globalThis.fetch=async(url,init)=>{if(String(url)==='https://www.googleapis.com/oauth2/v3/certs')return new Response(JSON.stringify({keys:[jwk]}));assert.equal(String(url),'https://oauth2.googleapis.com/token');exchanges++;assert.equal(init.body.get('client_secret'),'test-only');assert.ok(init.body.get('code_verifier'));return new Response(JSON.stringify({id_token:await sign(nonce)}))};
 try{
  const done=await googleRoute(request(callback,stateCookie),env);assert.equal(done.headers.get('location'),'/workspace');
  const cookies=done.headers.getSetCookie();const session=cookies.find(c=>c.startsWith('__Host-piko_session='));assert.match(session,/HttpOnly; Secure; SameSite=Lax/);
  const cookie=session.split(';')[0];const user=await googleIdentity(request('/api/session',cookie),env);assert.equal(user.id,'google:google-stable-id');
  const stored=await env.DB.prepare('SELECT token_hash FROM auth_sessions').first();assert.notEqual(stored.token_hash,cookie.split('=')[1]);
  assert.equal((await googleRoute(request(callback,stateCookie),env)).headers.get('location'),'/auth?error=expired');assert.equal(exchanges,1);
  const sessionInfo=await (await worker.fetch(request('/api/session',cookie),env,{})).json();assert.equal(sessionInfo.user.provider,'google');
  assert.equal((await googleRoute(request('/api/logout',cookie,'POST','https://evil.test'),env)).status,403);assert.ok(await googleIdentity(request('/',cookie),env));
  assert.equal((await googleRoute(request('/api/logout',cookie,'POST','https://piko.test'),env)).status,200);assert.equal(await googleIdentity(request('/',cookie),env),null);
 }finally{globalThis.fetch=original}
});
test('expired OAuth states and expired or invented sessions cannot authenticate',async()=>{
 const start=await googleRoute(request('/auth/google'),env),url=new URL(start.headers.get('location'));
 await env.DB.prepare('UPDATE oauth_states SET expires_at=0').run();
 const result=await googleRoute(request('/auth/google/callback?code=x&state='+url.searchParams.get('state'),start.headers.get('set-cookie').split(';')[0]),env);
 assert.equal(result.headers.get('location'),'/auth?error=expired');assert.equal(await googleIdentity(request('/','__Host-piko_session='+ 'a'.repeat(43)),env),null);
});
