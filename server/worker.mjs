// Build prepends an ASSETS map; notepad records are encrypted by clients, never here.
const B64=/^[A-Za-z0-9_-]+(?![\s\S])/;
const validSlugPath=path=>/^\/[A-Za-z0-9_-]{3,64}(?![\s\S])/.test(path);
const MAX_CIPHERTEXT_BYTES=250_000+16;
const MAX_CIPHERTEXT_CHARS=Math.ceil(MAX_CIPHERTEXT_BYTES*4/3);
// Validate both canonical URL-safe base64 and the decoded size, without large allocations.
function encoded(value,bytes){
  if(typeof value!=='string'||value.length!==Math.ceil(bytes*4/3)||!B64.test(value))return false;
  const rem=bytes%3, tail=value.at(-1);
  return rem===0||(rem===1?'AQgw':'AEIMQUYcgkosw048').includes(tail);
}
function ciphertext(value){
  if(typeof value!=='string'||value.length<22||value.length>MAX_CIPHERTEXT_CHARS||!B64.test(value))return false;
  const bytes=Math.floor(value.length*3/4);
  return bytes>=16&&bytes<=MAX_CIPHERTEXT_BYTES&&encoded(value,bytes);
}
const MAX=350000;
const HEADERS={'Content-Security-Policy':"default-src 'none'; script-src 'self' 'wasm-unsafe-eval'; style-src 'self'; connect-src 'self'; img-src 'self' data:; font-src 'self'; base-uri 'none'; form-action 'none'; frame-ancestors 'none'; object-src 'none'",'X-Content-Type-Options':'nosniff','Referrer-Policy':'no-referrer','X-Frame-Options':'DENY','Permissions-Policy':'camera=(), microphone=(), geolocation=()','Cache-Control':'no-store','Strict-Transport-Security':'max-age=31536000','Cross-Origin-Opener-Policy':'same-origin','X-Permitted-Cross-Domain-Policies':'none'};
const CORS={'Access-Control-Allow-Origin':'*','Access-Control-Allow-Methods':'GET, HEAD, POST, PUT, DELETE, OPTIONS','Access-Control-Allow-Headers':'Content-Type, Authorization','Access-Control-Max-Age':'600'};
const json=(obj,status=200)=>new Response(JSON.stringify(obj),{status,headers:{...HEADERS,...CORS,'Content-Type':'application/json; charset=utf-8'}});
const err=(error,status)=>json({error},status);
async function readJson(req){
  const media=(req.headers.get('content-type')||'').split(';',1)[0].trim().toLowerCase();
  if(media!=='application/json')throw new Error('Invalid request content type.');
  const declared=req.headers.get('content-length');
  if(declared!==null&&(!/^\d+$/.test(declared)||Number(declared)>MAX))throw new Error('Request too large.');
  const reader=req.body?.getReader();if(!reader)throw new Error('Missing body.');
  const bytes=new Uint8Array(MAX);let length=0;
  try{
    while(true){
      const {done,value}=await reader.read();if(done)break;
      if(length+value.length>MAX){await reader.cancel();throw new Error('Request too large.');}
      bytes.set(value,length);length+=value.length;
    }
  }finally{reader.releaseLock();}
  return JSON.parse(new TextDecoder('utf-8',{fatal:true}).decode(bytes.subarray(0,length)));
}
function valid(b){
  return b!==null&&typeof b==='object'&&!Array.isArray(b)&&Object.keys(b).length===4&&
    Object.keys(b).every(k=>['salt','nonce','ciphertext','revision'].includes(k))&&
    encoded(b.salt,16)&&encoded(b.nonce,24)&&ciphertext(b.ciphertext)&&
    Number.isSafeInteger(b.revision)&&b.revision>=1;
}
async function verifier(req){const h=req.headers.get('Authorization')||'';const token=h.startsWith('Bearer ')?h.slice(7):'';if(!encoded(token,32))return null;
  // SHA-256 via the Workers platform solely for a high-entropy write capability, never encryption or password hashing.
  const hash=await crypto.subtle.digest('SHA-256',new TextEncoder().encode('redacted-write-v1:'+token));return [...new Uint8Array(hash)].map(x=>x.toString(16).padStart(2,'0')).join('');}
async function api(req,env){
  const u=new URL(req.url); if(req.method==='OPTIONS')return new Response(null,{status:204,headers:{...HEADERS,...CORS}});
  if(u.pathname==='/api/health'&&req.method==='GET'){await env.DB.prepare('SELECT EXISTS(SELECT 1 FROM notepad_capacity) AS capacity_ready, EXISTS(SELECT 1 FROM notepad_daily_creations) AS daily_ready').first();return json({ok:true,version:1});}
  const id=u.pathname.split('/')[3];if(!encoded(id,16)||u.pathname!==`/api/notepads/${id}`)return err('Not found.',404);
  const db=env.DB;
  if(req.method==='HEAD'){const row=await db.prepare('SELECT id FROM notepads WHERE id=?').bind(id).first();return new Response(null,{status:row?200:RESERVED_RECORD_IDS.has(id)?409:404,headers:{...HEADERS,...CORS}});}
  if(req.method==='GET'){const row=await db.prepare('SELECT salt,nonce,ciphertext,revision FROM notepads WHERE id=?').bind(id).first();return row?json(row):err('Notepad not found.',404);}
  if(!['POST','PUT','DELETE'].includes(req.method))return err('Method not allowed.',405);
  const v=await verifier(req);if(!v)return err('Write capability required.',401);
  if(req.method==='DELETE'){const res=await db.prepare('DELETE FROM notepads WHERE id=? AND write_verifier=?').bind(id,v).run();return res.meta.changes?json({deleted:true}):err('Not found or unauthorized.',404);}
  let b;try{b=await readJson(req);}catch{return err('Invalid or oversized request.',400);} if(!valid(b))return err('Invalid encrypted record.',400);
  const now=Date.now();
  if(req.method==='POST'){
    if(RESERVED_RECORD_IDS.has(id))return err('This URL is already taken',409);
    if(b.revision!==1)return err('Invalid initial revision.',400);
    // Atomic statement: hard cap protects free-tier storage. The insert trigger counts all successful creations, including later deletions.
    const day=Math.floor(now/86400000);
    const result=await db.prepare('INSERT OR IGNORE INTO notepads (id,salt,nonce,ciphertext,write_verifier,revision,created_day,updated_at) SELECT ?,?,?,?,?,1,?,? WHERE COALESCE((SELECT retained FROM notepad_capacity WHERE singleton=1),(SELECT COUNT(*) FROM notepads))<2000 AND COALESCE((SELECT creations FROM notepad_daily_creations WHERE day=?),(SELECT COUNT(*) FROM notepads WHERE created_day=?))<200').bind(id,b.salt,b.nonce,b.ciphertext,v,day,now,day,day).run();
    if(result.meta.changes)return json({revision:1},201);
    const exists=await db.prepare('SELECT id FROM notepads WHERE id=?').bind(id).first();return exists?err('This URL is already taken',409):err('Service capacity reached. Try later.',429);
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
  return new Response(req.method==='HEAD'?null:asset.binary?Uint8Array.from(atob(asset.body),c=>c.charCodeAt(0)):asset.body,{headers:{...HEADERS,'Content-Type':asset.type}});
}catch{return err('Service temporarily unavailable.',503);}}};
