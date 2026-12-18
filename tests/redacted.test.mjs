import {test} from 'node:test';
import assert from 'node:assert/strict';
import {execFileSync} from 'node:child_process';
import {readFileSync} from 'node:fs';
import {DatabaseSync} from 'node:sqlite';
execFileSync(process.execPath,['scripts/build.mjs','sites']);execFileSync(process.execPath,['scripts/build.mjs','vercel']);
const {ready,random,derive,seal,unseal,wipe,BACKUP_FILENAME,serializeBackup,parseBackup,isCustomSlug,notepadIdForSlug,parseNotepadAddress}=await import('../dist/vercel/crypto.mjs');await ready;
const {RESERVED_SLUGS,isReservedSlug}=await import('../dist/vercel/reserved-slugs.mjs');
const worker=(await import('../dist/server/index.js')).default;
const db=new DatabaseSync(':memory:');db.exec(readFileSync('drizzle/0000_notepads.sql','utf8'));
const D1={prepare(sql){const stmt=db.prepare(sql);const access=(args)=>({first:async()=>stmt.get(...args)??null,run:async()=>({meta:{changes:Number(stmt.run(...args).changes)}})});return {...access([]),bind:(...args)=>access(args)};}};
const id=random(16),salt=random(16),password='test passphrase only not a real secret',key=derive(password,salt),wrong=derive('other password',salt);
const data={version:1,writeToken:random(32),notes:[{title:'Synthetic private title',html:'<p>test notes only</p>'}]};const record=seal(key,id,1,salt,data);
const req=(method,body,token,which=id)=>worker.fetch(new Request(`https://test.redacted.local/api/notepads/${which}`,{method,headers:{...(body?{'Content-Type':'application/json'}:{}),...(token?{Authorization:`Bearer ${token}`}:{})},body:body?JSON.stringify(body):undefined}),{DB:D1});
test('libsodium: round trip, independent nonce, wrong password, authentication context',()=>{assert.deepEqual(unseal(key,id,record),data);assert.notEqual(seal(key,id,1,salt,data).nonce,record.nonce);assert.throws(()=>unseal(wrong,id,record));assert.throws(()=>unseal(key,random(16),record));assert.throws(()=>unseal(key,id,{...record,revision:2}));const ct=record.ciphertext;assert.throws(()=>unseal(key,id,{...record,ciphertext:(ct[0]==='A'?'B':'A')+ct.slice(1)}));assert(!JSON.stringify(record).includes(data.notes[0].title));});
test('API: create, retrieve from another request, unauthorized writes, conditional update, deletion',async()=>{assert.equal((await req('POST',record)).status,401);assert.equal((await req('POST',record,data.writeToken)).status,201);assert.equal((await req('POST',record,data.writeToken)).status,409);assert.deepEqual(await (await req('GET')).json(),record);const stored=db.prepare('SELECT * FROM notepads WHERE id=?').get(id);assert(!JSON.stringify(stored).includes(data.writeToken));assert(!JSON.stringify(stored).includes(data.notes[0].title));const updated=seal(key,id,2,salt,{...data,notes:[{title:'Second',html:'<b>second</b>'}]});assert.equal((await req('PUT',updated,random(32))).status,404);db.prepare('UPDATE notepads SET updated_at=0 WHERE id=?').run(id);assert.equal((await req('PUT',updated,data.writeToken)).status,200);assert.equal((await req('PUT',updated,data.writeToken)).status,409);assert.equal(unseal(key,id,await (await req('GET')).json()).notes[0].title,'Second');assert.equal((await req('DELETE',null,random(32))).status,404);assert.equal((await req('DELETE',null,data.writeToken)).status,200);assert.equal((await req('GET')).status,404);});
test('static assets and CORS',async()=>{const r=await worker.fetch(new Request('https://test.redacted.local/'),{DB:D1});assert.equal(r.status,200);assert.match(await r.text(),/Redacted/);const opt=await req('OPTIONS');assert.equal(opt.status,204);assert.equal(opt.headers.get('Access-Control-Allow-Origin'),'*');const mod=await worker.fetch(new Request('https://test.redacted.local/sodium/libsodium-sumo.mjs'),{DB:D1});assert.equal(mod.status,200);assert.match(mod.headers.get('content-type'),/javascript/);});
test('backup: encrypted extension, legacy v1 compatibility and strict parsing',()=>{
  assert.equal(BACKUP_FILENAME,'redacted-notepad.encrypted');
  const encoded=serializeBackup(id,record);assert(!encoded.includes(data.notes[0].title));
  const restored=parseBackup(encoded);assert.deepEqual(unseal(key,restored.id,restored.record),data);
  const legacy=JSON.stringify({format:'REDACTED-backup-v1',id,record});assert.deepEqual(parseBackup(legacy),restored);
  assert.throws(()=>parseBackup('not a backup'));assert.throws(()=>parseBackup(JSON.stringify({format:'REDACTED-backup-v1',id,record:{...record,nonce:'invalid'}})));
  assert.throws(()=>parseBackup('x'.repeat(350001)));
});
test('UI: defaults to dark and uses accessible icons and encrypted backups',()=>{
  const html=readFileSync('dist/vercel/index.html','utf8');const app=readFileSync('dist/vercel/app.mjs','utf8');
  assert.match(html,/<body class="dark">/);assert.match(html,/aria-label="Switch to light mode"/);assert.match(html,/aria-label="GitHub"/);
  assert.match(html,/accept="\.encrypted,\.redacted,application\/json"/);assert.doesNotMatch(html,/Is Redacted audited\?/);assert.doesNotMatch(html,/Anatole Henin/);
  assert.match(html,/<strong>open source<\/strong>/);assert.match(html,/<strong>public domain<\/strong>/);assert.match(app,/a\.download=BACKUP_FILENAME/);
});
test('Custom addresses: stable mapping, case-insensitive, reserved paths, and legacy links',()=>{
  const slug='Test_Address-123', custom=notepadIdForSlug(slug);
  assert.match(custom,/^[A-Za-z0-9_-]{22}$/);
  assert.equal(notepadIdForSlug(slug.toLowerCase()),custom);
  assert.notEqual(notepadIdForSlug('Another-address'),custom);
  for(const invalid of ['ab','a/b','foo.bar','/test','x'.repeat(65),'café']){assert.equal(isCustomSlug(invalid),false);assert.throws(()=>notepadIdForSlug(invalid));}
  assert.deepEqual(parseNotepadAddress('https://test.redacted.local/'+slug),{id:custom,slug});
  assert.deepEqual(parseNotepadAddress('/'+slug),{id:custom,slug});
  assert.deepEqual(parseNotepadAddress('https://test.redacted.local/#'+id),{id,slug:''});
  assert.deepEqual(parseNotepadAddress(id),{id,slug:''});
});
test('Custom path: direct page, availability, case-insensitive collision, encryption, deletion',async()=>{
  const slug='Test_Address-123', custom=notepadIdForSlug(slug);
  const local=(path)=>worker.fetch(new Request('https://test.redacted.local'+path),{DB:D1});
  const page=await local('/'+slug);assert.equal(page.status,200);assert.match(await page.text(),/Choose your notepad address/);
  assert.equal((await local('/other/deep')).status,404);
  assert.equal((await req('HEAD',null,null,custom)).status,404);
  const encrypted=seal(key,custom,1,salt,data);
  assert.equal((await req('POST',encrypted,data.writeToken,custom)).status,201);
  const available=await req('HEAD',null,null,notepadIdForSlug(slug.toLowerCase()));assert.equal(available.status,200);assert.equal(await available.text(),'');
  assert.equal((await req('POST',encrypted,data.writeToken,custom)).status,409);
  assert.deepEqual(unseal(key,custom,await (await req('GET',null,null,custom)).json()),data);
  assert.equal((await req('DELETE',null,data.writeToken,custom)).status,200);
  assert.equal((await req('HEAD',null,null,custom)).status,404);
  assert.match((await req('OPTIONS')).headers.get('Access-Control-Allow-Methods'),/HEAD/);
});
test('Build: custom creation precedes password, Vercel path rewrite, local libsodium',()=>{
  const html=readFileSync('dist/vercel/index.html','utf8');
  assert(html.indexOf('id="choose"')<html.indexOf('id="gate"'));
  assert.match(html,/Check availability/);assert.match(html,/Use a random private link/);
  const config=JSON.parse(readFileSync('vercel.json','utf8'));assert(config.rewrites.some(r=>r.destination==='/index.html'));
  assert.equal(readFileSync('dist/vercel/sodium/libsodium-sumo.mjs','utf8'),readFileSync('upstream/runtime/libsodium-sumo.mjs','utf8'));
});
test('Reserved URLs: public list, case-insensitive checks, server-side enforcement',async()=>{
  assert.equal(RESERVED_SLUGS.length,new Set(RESERVED_SLUGS).size);
  assert.equal(RESERVED_SLUGS.length,313);
  for(const name of ['porno','hitler','API','sodium','admin','allahwakbar','ALLAHU-AKBAR','freepalestine','FREE_PALESTINE','free-palestine'])assert(isReservedSlug(name));
  assert.equal(isReservedSlug('hitler-history'),false);
  assert.equal(isReservedSlug('my-freepalestine-notes'),false);
  for(const slug of RESERVED_SLUGS){
    assert(isReservedSlug(slug.toUpperCase()));assert.equal(isCustomSlug(slug),false);
    const reservedId=notepadIdForSlug(slug);
    assert.equal(notepadIdForSlug(slug.toUpperCase()),reservedId);
    assert.equal((await req('HEAD',null,null,reservedId)).status,409);
    const response=await req('POST',record,data.writeToken,reservedId);
    assert.equal(response.status,409);
    assert.equal((await response.json()).error,'This URL is already taken');
    assert.equal((await req('GET',null,null,reservedId)).status,404);
  }
  const page=await worker.fetch(new Request('https://test.redacted.local/porno'),{DB:D1});assert.equal(page.status,200);
  assert.deepEqual(parseNotepadAddress('/hitler'),{id:notepadIdForSlug('hitler'),slug:'hitler'});
});
test('Previously created reserved address remains readable, writable and deletable',async()=>{
  const existingId=notepadIdForSlug('admin'),encrypted=seal(key,existingId,1,salt,data);
  const bytes=await crypto.subtle.digest('SHA-256',new TextEncoder().encode('redacted-write-v1:'+data.writeToken));
  const verifier=Buffer.from(bytes).toString('hex');
  db.prepare('INSERT INTO notepads (id,salt,nonce,ciphertext,write_verifier,revision,created_day,updated_at) VALUES (?,?,?,?,?,1,0,0)').run(existingId,encrypted.salt,encrypted.nonce,encrypted.ciphertext,verifier);
  assert.equal((await req('HEAD',null,null,existingId)).status,200);
  assert.deepEqual(unseal(key,existingId,await (await req('GET',null,null,existingId)).json()),data);
  assert.equal((await req('POST',encrypted,data.writeToken,existingId)).status,409);
  assert.equal((await req('PUT',seal(key,existingId,2,salt,data),data.writeToken,existingId)).status,200);
  assert.equal((await req('DELETE',null,data.writeToken,existingId)).status,200);
  assert.equal((await req('HEAD',null,null,existingId)).status,409);
});
test('Domain migration: same-origin Worker, canonical Vercel endpoint',async()=>{
  const config=await import('../dist/vercel/config.mjs');assert.equal(config.API_ORIGIN,'https://redacted.anatole.co');
  const hostedConfig=await worker.fetch(new Request('https://legacy.example/config.mjs'),{DB:D1});assert.match(await hostedConfig.text(),/API_ORIGIN = ''/);
  const hostedHtml=await worker.fetch(new Request('https://legacy.example/'),{DB:D1});assert.match(hostedHtml.headers.get('Content-Security-Policy'),/connect-src 'self';/);assert.match(await hostedHtml.text(),/connect-src 'self';/);
});
test('Brand logo: original bytes, matching dark-mode filter and bounded header size',async()=>{
  const original=readFileSync('web/assets/redacted-logo.webp');
  const rendered=readFileSync('dist/vercel/assets/redacted-logo.webp');
  assert.deepEqual(rendered,original);
  const served=await worker.fetch(new Request('https://test.redacted.local/assets/redacted-logo.webp'),{DB:D1});
  assert.equal(served.status,200);assert.equal(served.headers.get('content-type'),'image/webp');
  assert.deepEqual(Buffer.from(await served.arrayBuffer()),original);
  const head=await worker.fetch(new Request('https://test.redacted.local/assets/redacted-logo.webp',{method:'HEAD'}),{DB:D1});assert.equal(head.status,200);assert.equal(await head.text(),'');
  const html=readFileSync('dist/vercel/index.html','utf8'),css=readFileSync('dist/vercel/style.css','utf8');
  assert.match(html,/class="brand-logo" src="\/assets\/redacted-logo\.webp" width="32" height="32"/);
  assert.match(html,/id="redacted-logo-dark"/);assert.match(css,/\.dark \.brand-logo\{filter:url\(#redacted-logo-dark\)\}/);
});
process.on('exit',()=>{wipe(key);wipe(wrong);db.close();});

test('New passwords: Enclave composition rules, feedback thresholds, and UTF-8 limit',async()=>{
  const {passwordFeedback}=await import('../dist/vercel/password.mjs');
  assert.equal(passwordFeedback('').strength,'empty');
  assert.deepEqual(passwordFeedback('abcdefghijklmnop').rules,{length:true,number:false,uppercase:false,special:false});
  assert.equal(passwordFeedback('abcdefghijklmno1').strength,'weak');
  assert.equal(passwordFeedback('abcdefghijklmnoA1').strength,'fair');
  assert.equal(passwordFeedback('ShortA1!').strength,'fair');
  const strong=passwordFeedback('Long-example-A1!');
  assert.equal(strong.met,4);assert.equal(strong.strength,'strong');assert.equal(strong.valid,true);
  assert.equal(passwordFeedback('Long-example-A1 ').valid,true);
  assert.equal(passwordFeedback('LongExampleAAA1 ').valid,false);
  assert.equal(passwordFeedback('LongExampleAAA1😀').valid,false);
  assert.equal(passwordFeedback('A1!'+ 'é'.repeat(600)).valid,false);
  assert.equal(passwordFeedback('A1!'+ 'a'.repeat(1021)).valid,true);
  assert.equal(passwordFeedback('A1!'+ 'a'.repeat(1022)).valid,false);
  // Existing passwords and backups are not subjected to the new composition rules.
  assert.equal(passwordFeedback(password).valid,false);assert.deepEqual(unseal(key,id,record),data);
});
test('Multiple tabs: encrypted titles and contents survive round-trip and backup',()=>{
  const notes=[{title:'First synthetic tab',html:'<p>First contents</p>'},{title:'Second synthetic tab',html:'<b>Second contents</b>'},{title:'Third synthetic tab',html:''}];
  const multi={...data,notes};const encrypted=seal(key,id,3,salt,multi);
  assert.deepEqual(unseal(key,id,encrypted),multi);
  const restored=parseBackup(serializeBackup(id,encrypted));
  assert.deepEqual(unseal(key,restored.id,restored.record).notes,notes);
  assert(!JSON.stringify(encrypted).includes(notes[0].title));
});
test('Password and tab interface shipped in both builds',async()=>{
  const html=readFileSync('dist/vercel/index.html','utf8');
  assert.match(html,/<title>Redacted —/);assert.doesNotMatch(html,/REDACTED/);
  for(const name of ['length','number','uppercase','special'])assert.match(html,new RegExp('data-password-rule="'+name+'"'));
  assert.match(html,/id="tabs-prev"/);assert.match(html,/id="tabs-next"/);assert.match(html,/id="add-note"/);assert.match(html,/role="tabpanel"/);
  const mod=await worker.fetch(new Request('https://test.redacted.local/password.mjs'),{DB:D1});assert.equal(mod.status,200);assert.equal(await mod.text(),readFileSync('dist/vercel/password.mjs','utf8'));
});

test('FAQ, privacy footer and unlocked-notepad backup banner appear in both builds',async()=>{
  const html=readFileSync('dist/vercel/index.html','utf8');
  assert.match(html,/<strong class="faq-emphasis">No\.<\/strong> The storage provider receives encrypted records and network metadata, not your password or encryption key\. The security of your encrypted data depends on the strength of your password\./);
  assert.match(html,/<strong class="faq-emphasis">There is no password recovery or account\.<\/strong> Save both securely and keep an encrypted backup\. Losing them can permanently prevent access to your notes, that's the whole point of encryption\./);
  assert.match(html,/Libsodium is used with Argon2id for password-based key derivation and XChaCha20-Poly1305 for authenticated encryption\. <a class="faq-emphasis" href="https:\/\/github\.com\/hopeugetherpes\/redacted"[^>]*><strong>All cryptographic algorithms are publicly documented\.<\/strong><\/a>/);
  assert.match(html,/<div><a href="https:\/\/github\.com\/hopeugetherpes\/redacted\/blob\/main\/PRIVACY\.md"[^>]*>Privacy Policy<\/a><\/div><\/footer>/);
  assert.match(html,/<button type="button" class="backup-banner" id="backup-banner" hidden>Back up your notes<\/button><header>/);
  const css=readFileSync('dist/vercel/style.css','utf8');
  assert.match(css,/\.backup-banner\{[^}]*background:#525252;color:#fff;[^}]*font-weight:700/);
  assert.match(css,/\.backup-banner:hover\{background:#404040\}/);
  const app=readFileSync('dist/vercel/app.mjs','utf8');
  assert.match(app,/\$\('backup-banner'\)\.hidden=name!=='workspace'/);
  assert.match(app,/\$\('backup-banner'\)\.addEventListener\('click',downloadBackup\)/);
  assert.match(app,/\$\('backup'\)\.addEventListener\('click',downloadBackup\)/);
  const hosted=await worker.fetch(new Request('https://test.redacted.local/'),{DB:D1});assert.match(await hosted.text(),/id="backup-banner" hidden>Back up your notes/);
});
