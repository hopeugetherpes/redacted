import {mkdir,rm,cp,readFile,writeFile} from 'node:fs/promises';
import path from 'node:path';
import {createHash} from 'node:crypto';
import {fileURLToPath} from 'node:url';
const root=fileURLToPath(new URL('../',import.meta.url));process.chdir(root);
const mode=process.argv[2];if(!['sites','vercel'].includes(mode))throw Error('Use sites or vercel');
const {API_ORIGIN}=await import('../web/config.mjs');const origin=new URL(API_ORIGIN);if(origin.protocol!=='https:'||origin.origin!==API_ORIGIN)throw Error('API_ORIGIN must be an HTTPS origin');
const canonical='https://redacted.anatole.co';
const assets={};const add=async(url,file,type)=>{assets[url]={type,body:(await readFile(file,'utf8')).replaceAll(file==='web/index.html'?canonical:'__NO_REPLACE__',API_ORIGIN)};};
await add('/index.html','web/index.html','text/html; charset=utf-8');await add('/app.mjs','web/app.mjs','text/javascript; charset=utf-8');await add('/crypto.mjs','web/crypto.mjs','text/javascript; charset=utf-8');await add('/config.mjs','web/config.mjs','text/javascript; charset=utf-8');await add('/style.css','web/style.css','text/css; charset=utf-8');
await add('/password.mjs','web/password.mjs','text/javascript; charset=utf-8');
await add('/reserved-slugs.mjs','web/reserved-slugs.mjs','text/javascript; charset=utf-8');
// Keep the original binary logo in the repository; encode only for Worker bundling.
assets['/assets/redacted-logo.webp']={type:'image/webp',binary:true,body:(await readFile('web/assets/redacted-logo.webp')).toString('base64')};
// Verify pinned runtime bytes before serving them. The digest is against the official
// 0.8.4 release artifacts; the wrappers' only intentional change is the relative import.
const pinned={
  'libsodium-sumo.mjs':'4c94708f7e78eac7a32b29e2ce0ff96f4bd599d78c129f27bf8a061e20776c8c',
  'libsodium-wrappers.mjs':'5f8560f2d9822d138ca4ff1a63cbb1c378115140f2905438d7458b514cb9f608'
};
for(const [file,expected] of Object.entries(pinned)){
  const runtime=await readFile('upstream/runtime/'+file);
  if(createHash('sha256').update(runtime).digest('hex')!==expected)throw Error('Unexpected cryptographic runtime digest: '+file);
  const original=await readFile('upstream/libsodium-js-0.8.4/dist/modules-sumo-esm/'+file);
  const expectedBytes=file==='libsodium-wrappers.mjs'?Buffer.from(original.toString('utf8').replace('"libsodium-sumo"','"./libsodium-sumo.mjs"')):original;
  if(!runtime.equals(expectedBytes))throw Error('Cryptographic runtime differs from pinned source snapshot: '+file);
}
// Build from checked-in browser artifacts, never npm/CDN. Only change the bare import to a local import.
await add('/sodium/libsodium-sumo.mjs','upstream/runtime/libsodium-sumo.mjs','text/javascript; charset=utf-8');await add('/sodium/libsodium-wrappers.mjs','upstream/runtime/libsodium-wrappers.mjs','text/javascript; charset=utf-8');await add('/sodium/LICENSE','upstream/runtime/LICENSE','text/plain; charset=utf-8');
if(mode==='sites'){
 // The Worker serves the browser and the API from the same origin, including legacy hostnames.
 assets['/config.mjs'].body="export const API_ORIGIN = '';\n";
 assets['/index.html'].body=assets['/index.html'].body.replace("connect-src 'self' "+API_ORIGIN+";", "connect-src 'self';");
 const {RESERVED_SLUGS,publicSlugId}=await import('../web/reserved-slugs.mjs');
 const {default:sodium}=await import('../upstream/runtime/libsodium-wrappers.mjs');await sodium.ready;
 const reservedIds=RESERVED_SLUGS.map(slug=>publicSlugId(sodium,slug));
 await rm('dist',{recursive:true,force:true});await mkdir('dist/server',{recursive:true});await mkdir('dist/.openai',{recursive:true});
 await writeFile('dist/server/index.js',`const ASSETS=Object.assign(Object.create(null),${JSON.stringify(assets)});\nconst RESERVED_RECORD_IDS=new Set(${JSON.stringify(reservedIds)});\n`+(await readFile('server/worker.mjs','utf8')));
 await cp('.openai/hosting.json','dist/.openai/hosting.json');await cp('drizzle','dist/drizzle',{recursive:true});
}else{
 const config=JSON.parse(await readFile('vercel.json','utf8'));const csp=config.headers.flatMap(x=>x.headers).find(x=>x.key.toLowerCase()==='content-security-policy')?.value;
 if(!csp?.includes("connect-src 'self' "+API_ORIGIN+';'))throw Error('Vercel CSP and API_ORIGIN differ.');
 await rm('dist/vercel',{recursive:true,force:true});for(const [url,a] of Object.entries(assets)){const file=path.join('dist/vercel',url.slice(1));await mkdir(path.dirname(file),{recursive:true});await writeFile(file,a.binary?Buffer.from(a.body,'base64'):a.body);}
}
console.log(`Built ${mode}`);
