// Build prepends an ASSETS map; notepad records are encrypted by clients, never here.
const B64=/^[A-Za-z0-9_-]+$/;
const ID=/^[A-Za-z0-9_-]{22}$/;
const RESERVED_SLUGS=new Set(['api','sodium','assets','index','favicon','robots','manifest','health']);
const validSlugPath=path=>/^\/[A-Za-z0-9_-]{3,64}$/.test(path)&&!RESERVED_SLUGS.has(path.slice(1).toLowerCase());
const TOKEN=/^[A-Za-z0-9_-]{43}$/;
const MAX=350000;
const HEADERS={'Content-Security-Policy':"default-src 'none'; script-src 'self' 'wasm-unsafe-eval'; style-src 'self'; connect-src 'self' https://redacted.rxutn.chatgpt.site; img-src 'self' data:; font-src 'self'; base-uri 'none'; form-action 'none'; frame-ancestors 'none'; object-src 'none'",'X-Content-Type-Options':'nosniff','Referrer-Policy':'no-referrer','X-Frame-Options':'DENY','Permissions-Policy':'camera=(), microphone=(), geolocation=()','Cache-Control':'no-store'};
const CORS={'Access-Control-Allow-Origin':'*','Access-Control-Allow-Methods':'GET, HEAD, POST, PUT, DELETE, OPTIONS','Access-Control-Allow-Headers':'Content-Type, Authorization','Access-Control-Max-Age':'600'};
const json=(obj,status=200)=>new Response(JSON.stringify(obj),{status,headers:{...HEADERS,...CORS,'Content-Type':'application/json; charset=utf-8'}});
const err=(error,status)=>json({error},status);
async function readJson(req){
  if(!(req.headers.get('content-type')||'').startsWith('application/json')) throw new Error('Invalid request content type.');
  if(Number(req.headers.get('content-length'))>MAX) throw new Error('Request too large.');
  let length=0, chunks=[]; const reader=req.body?.getReader(); if(!reader) throw new Error('Missing body.');
  while(true){const {done,value}=await reader.read();if(done)break;length+=value.length;if(length>MAX){await reader.cancel();throw new Error('Request too large.');}chunks.push(value);}
  const bytes=new Uint8Array(length);let off=0;for(const c of chunks){bytes.set(c,off);off+=c.length;}
  return JSON.parse(new TextDecoder('utf-8',{fatal:true}).decode(bytes));
}
function valid(b){return b&&typeof b==='object'&&Object.keys(b).every(k=>['salt','nonce','ciphertext','revision'].includes(k))&&typeof b.salt==='string'&&b.salt.length===22&&B64.test(b.salt)&&typeof b.nonce==='string'&&b.nonce.length===32&&B64.test(b.nonce)&&typeof b.ciphertext==='string'&&b.ciphertext.length>=22&&b.ciphertext.length<=340000&&B64.test(b.ciphertext)&&Number.isSafeInteger(b.revision)&&b.revision>=1;}
async function verifier(req){const h=req.headers.get('Authorization')||'';const token=h.startsWith('Bearer ')?h.slice(7):'';if(!TOKEN.test(token))return null;
  // SHA-256 via the Workers platform solely for a high-entropy write capability, never encryption or password hashing.
  const hash=await crypto.subtle.digest('SHA-256',new TextEncoder().encode('redacted-write-v1:'+token));return [...new Uint8Array(hash)].map(x=>x.toString(16).padStart(2,'0')).join('');}
async function api(req,env){
  const u=new URL(req.url); if(req.method==='OPTIONS')return new Response(null,{status:204,headers:{...HEADERS,...CORS}});
  if(u.pathname==='/api/health'&&req.method==='GET'){await env.DB.prepare('SELECT 1').first();return json({ok:true,version:1});}
  const id=u.pathname.split('/')[3];if(!ID.test(id||'')||u.pathname!==`/api/notepads/${id}`)return err('Not found.',404);
  const db=env.DB;
  if(req.method==='HEAD'){const row=await db.prepare('SELECT id FROM notepads WHERE id=?').bind(id).first();return new Response(null,{status:row?200:404,headers:{...HEADERS,...CORS}});}
  if(req.method==='GET'){const row=await db.prepare('SELECT salt,nonce,ciphertext,revision FROM notepads WHERE id=?').bind(id).first();return row?json(row):err('Notepad not found.',404);}
  if(!['POST','PUT','DELETE'].includes(req.method))return err('Method not allowed.',405);
  const v=await verifier(req);if(!v)return err('Write capability required.',401);
  if(req.method==='DELETE'){const res=await db.prepare('DELETE FROM notepads WHERE id=? AND write_verifier=?').bind(id,v).run();return res.meta.changes?json({deleted:true}):err('Not found or unauthorized.',404);}
  let b;try{b=await readJson(req);}catch{return err('Invalid or oversized request.',400);} if(!valid(b))return err('Invalid encrypted record.',400);
  const now=Date.now();
  if(req.method==='POST'){
    if(b.revision!==1)return err('Invalid initial revision.',400);
    // Atomic statement: hard cap protects free-tier storage; daily count includes currently retained creations.
    const day=Math.floor(now/86400000);
    const result=await db.prepare('INSERT OR IGNORE INTO notepads (id,salt,nonce,ciphertext,write_verifier,revision,created_day,updated_at) SELECT ?,?,?,?,?,1,?,? WHERE (SELECT COUNT(*) FROM notepads)<2000 AND (SELECT COUNT(*) FROM notepads WHERE created_day=?)<200').bind(id,b.salt,b.nonce,b.ciphertext,v,day,now,day).run();
    if(result.meta.changes)return json({revision:1},201);
    const exists=await db.prepare('SELECT id FROM notepads WHERE id=?').bind(id).first();return exists?err('Notepad already exists.',409):err('Service capacity reached. Try later.',429);
  }
  if(b.revision<2)return err('Invalid revision.',400);
  const result=await db.prepare('UPDATE notepads SET nonce=?,ciphertext=?,revision=?,updated_at=? WHERE id=? AND salt=? AND write_verifier=? AND revision=? AND updated_at<=?').bind(b.nonce,b.ciphertext,b.revision,now,id,b.salt,v,b.revision-1,now-800).run();
  if(result.meta.changes)return json({revision:b.revision});
  const row=await db.prepare('SELECT revision,updated_at FROM notepads WHERE id=? AND write_verifier=?').bind(id,v).first();
  if(!row)return err('Not found or unauthorized.',404);
  return row.revision!==b.revision-1?err('Notepad has changed in another session. Export your edits before reloading.',409):err('Save too soon. Try again in a moment.',429);
}
export default {async fetch(req,env){try{
  const u=new URL(req.url);if(u.pathname.startsWith('/api/'))return await api(req,env);
  if(req.method!=='GET'&&req.method!=='HEAD')return err('Method not allowed.',405);
  const asset=ASSETS[u.pathname]||((u.pathname==='/'||validSlugPath(u.pathname))?ASSETS['/index.html']:null);if(!asset)return new Response('Not found',{status:404,headers:HEADERS});
  return new Response(req.method==='HEAD'?null:asset.body,{headers:{...HEADERS,'Content-Type':asset.type}});
}catch{return err('Service temporarily unavailable.',503);}}};
