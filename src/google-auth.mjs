import { createRemoteJWKSet, jwtVerify } from 'jose';

const encoder = new TextEncoder();
const jwks = createRemoteJWKSet(new URL('https://www.googleapis.com/oauth2/v3/certs'));
const isHttps = req => { try { return new URL(req.url).protocol === 'https:'; } catch { return false; } };
const sessionCookieName = req => isHttps(req) ? '__Host-piko_session' : 'piko_session';
const stateCookieName = req => isHttps(req) ? '__Host-piko_oauth' : 'piko_oauth';
const makeCookie = (req, name, value, age) => `${name}=${value}; Path=/; HttpOnly${isHttps(req)?'; Secure':''}; SameSite=Lax; Max-Age=${age}`;
const readCookie = (req, name) => {
  const cookies = (req.headers.get('cookie')||'').split(';').map(s=>s.trim());
  const found = cookies.find(s => s.startsWith('__Host-' + name + '=') || s.startsWith(name + '='));
  if (!found) return '';
  const idx = found.indexOf('=');
  return idx > 0 ? found.slice(idx + 1) : '';
};
const random = () => btoa(String.fromCharCode(...crypto.getRandomValues(new Uint8Array(32)))).replaceAll('+','-').replaceAll('/','_').replaceAll('=','');
const hash = async value => btoa(String.fromCharCode(...new Uint8Array(await crypto.subtle.digest('SHA-256',encoder.encode(value))))).replaceAll('+','-').replaceAll('/','_').replaceAll('=','');
const statement = (env,sql,...args) => env.DB.prepare(sql).bind(...args);
const redirect = (path,cookies=[]) => { const headers = new Headers({'Location':path,'Cache-Control':'no-store','Referrer-Policy':'no-referrer'}); for(const c of cookies) headers.append('Set-Cookie',c); return new Response(null,{status:303,headers}); };

export function googleEnabled(env) {
  try { const origin=new URL(env.PIKO_PUBLIC_ORIGIN); return !!(env.DB&&env.GOOGLE_CLIENT_ID&&env.GOOGLE_CLIENT_SECRET&&(origin.protocol==='https:'||origin.hostname==='127.0.0.1'||origin.hostname==='localhost')); } catch { return false; }
}

export async function googleIdentity(req,env) {
  const token=readCookie(req,'piko_session');
  if(!env.DB||!/^[\w-]{43}$/.test(token)) return null;
  const row=await statement(env,'SELECT u.id,u.email,u.name FROM auth_sessions s JOIN users u ON u.id=s.user_id WHERE s.token_hash=? AND s.expires_at>?',await hash(token),Date.now()).first();
  return row ? {...row,provider:'google'} : null;
}

export async function verifyGoogleToken(token,clientId,nonce,keySet=jwks) {
  const {payload}=await jwtVerify(token,keySet,{issuer:['https://accounts.google.com','accounts.google.com'],audience:clientId,algorithms:['RS256'],requiredClaims:['exp','iat','sub','nonce'],maxTokenAge:'10m',clockTolerance:5});
  if(payload.nonce!==nonce||typeof payload.sub!=='string'||!payload.sub||payload.sub.length>255||payload.email_verified!==true||typeof payload.email!=='string'||payload.email.length>320||(payload.azp&&payload.azp!==clientId)) throw Error('Invalid Google identity');
  return {id:'google:'+payload.sub,email:payload.email,name:typeof payload.name==='string'?payload.name.slice(0,120):'PIKO member'};
}

export async function googleRoute(req,env) {
  const url=new URL(req.url),path=url.pathname;
  if(path==='/api/logout') {
    if(req.method!=='POST'||req.headers.get('origin')!==url.origin||req.headers.get('sec-fetch-site')==='cross-site') return new Response(null,{status:403});
    const token=readCookie(req,'piko_session');
    if(token&&env.DB) await statement(env,'DELETE FROM auth_sessions WHERE token_hash=?',await hash(token)).run();
    const cName=sessionCookieName(req);
    return new Response(JSON.stringify({ok:true}),{headers:{'Content-Type':'application/json','Cache-Control':'no-store','Set-Cookie':makeCookie(req,cName,'',0)}});
  }
  if(path==='/logout'||path==='/auth/logout') {
    const token=readCookie(req,'piko_session');
    if(token&&env.DB) await statement(env,'DELETE FROM auth_sessions WHERE token_hash=?',await hash(token)).run();
    const cName=sessionCookieName(req);
    return redirect('/',[makeCookie(req,cName,'',0)]);
  }
  if(!['/auth/google','/auth/google/callback'].includes(path)) return null;
  if(req.method!=='GET') return new Response(null,{status:405});
  if(!googleEnabled(env)) return redirect('/auth?error=unavailable');
  if(url.origin!==env.PIKO_PUBLIC_ORIGIN) return redirect(env.PIKO_PUBLIC_ORIGIN+'/auth');
  const callback=env.PIKO_PUBLIC_ORIGIN+'/auth/google/callback';
  if(path==='/auth/google') {
    if(req.headers.get('sec-fetch-site')==='cross-site') return redirect('/auth');
    const ts=Date.now();
    await env.DB.batch([statement(env,'DELETE FROM oauth_states WHERE expires_at<?',ts),statement(env,'DELETE FROM auth_sessions WHERE expires_at<?',ts)]);
    const active=await statement(env,'SELECT COUNT(*) AS count FROM oauth_states').first();
    if(active.count>=1000) return redirect('/auth?error=busy');
    const state=random(),binding=random(),verifier=random(),nonce=random();
    const previous=readCookie(req,'piko_oauth');
    if(previous) await statement(env,'DELETE FROM oauth_states WHERE browser_hash=?',await hash(previous)).run();
    await statement(env,'INSERT INTO oauth_states (state_hash,browser_hash,verifier,nonce,expires_at) VALUES (?,?,?,?,?)',await hash(state),await hash(binding),verifier,nonce,ts+600000).run();
    const params=new URLSearchParams({client_id:env.GOOGLE_CLIENT_ID,redirect_uri:callback,response_type:'code',scope:'openid email profile',state,nonce,code_challenge:await hash(verifier),code_challenge_method:'S256',prompt:'select_account'});
    const sName=stateCookieName(req);
    return redirect('https://accounts.google.com/o/oauth2/v2/auth?'+params,[makeCookie(req,sName,binding,600)]);
  }
  const sName=stateCookieName(req),cName=sessionCookieName(req);
  const clear=makeCookie(req,sName,'',0),state=url.searchParams.get('state')||'',binding=readCookie(req,'piko_oauth');
  if(!/^[\w-]{43}$/.test(state)||!/^[\w-]{43}$/.test(binding)) return redirect('/auth?error=expired',[clear]);
  // Delete-and-return makes a successful callback single-use, even under concurrent requests.
  const pending=await statement(env,'DELETE FROM oauth_states WHERE state_hash=? AND browser_hash=? AND expires_at>? RETURNING verifier,nonce',await hash(state),await hash(binding),Date.now()).first();
  if(!pending) return redirect('/auth?error=expired',[clear]);
  if(url.searchParams.has('error')) return redirect('/auth?error=cancelled',[clear]);
  const code=url.searchParams.get('code');
  if(!code||code.length>4096) return redirect('/auth?error=failed',[clear]);
  try {
    const response=await fetch('https://oauth2.googleapis.com/token',{method:'POST',headers:{'Content-Type':'application/x-www-form-urlencoded'},body:new URLSearchParams({code,client_id:env.GOOGLE_CLIENT_ID,client_secret:env.GOOGLE_CLIENT_SECRET,redirect_uri:callback,grant_type:'authorization_code',code_verifier:pending.verifier}),signal:AbortSignal.timeout(15000)});
    if(!response.ok) throw Error('Token exchange failed');
    const tokens=await response.json();
    const user=await verifyGoogleToken(tokens.id_token,env.GOOGLE_CLIENT_ID,pending.nonce);
    const token=random(),ts=Date.now();
    const commands=[statement(env,'INSERT INTO users (id,email,name,created_at) VALUES (?,?,?,?) ON CONFLICT(id) DO UPDATE SET email=excluded.email,name=excluded.name',user.id,user.email,user.name,ts),statement(env,'INSERT INTO auth_sessions (token_hash,user_id,expires_at) VALUES (?,?,?)',await hash(token),user.id,ts+604800000)];
    const old=readCookie(req,'piko_session'); if(old) commands.push(statement(env,'DELETE FROM auth_sessions WHERE token_hash=?',await hash(old)));
    await env.DB.batch(commands);
    return redirect('/workspace',[clear,makeCookie(req,cName,token,604800)]);
  } catch { return redirect('/auth?error=failed',[clear]); }
}
