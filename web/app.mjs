import {API_ORIGIN} from './config.mjs';
import {passwordFeedback} from './password.mjs';
import {ready,random,derive,seal,unseal,wipe,BACKUP_FILENAME,BACKUP_MAX_BYTES,createBackup,parseBackup,isSlugSyntax,isReservedSlug,notepadIdForSlug,parseNotepadAddress} from './crypto.mjs';
const $=id=>document.getElementById(id);
const api=(id)=>`${API_ORIGIN}/api/notepads/${id}`;
let gateMode='unlock', pendingId='', pendingSlug='', checkedSlug='', session=null, dirty=false, edit=0, busy=false, conflict=false, timer, idleTimer, lastActivity=0, active=0, initialized=false, restoreData=null;
const screen=name=>{for(const n of ['home','choose','gate','workspace'])$(n).hidden=n!==name;$('backup-banner').hidden=name!=='workspace';};
function status(id,message,error=false){$(id).textContent=message;$(id).classList.toggle('error',error);}
function addressPath(id,slug=''){return slug?`/${slug}`:id?`/#${id}`:'/';}
function setRoute(id,slug=''){history.replaceState(null,'',addressPath(id,slug));}
// Bound the entire request, including response consumption, so an unavailable backend
// does not indefinitely retain an unlocked, busy session.
const API_TIMEOUT_MS=20000, RESPONSE_MAX_BYTES=350000;
async function withDeadline(operation){
  const controller=new AbortController(),timeout=setTimeout(()=>controller.abort(),API_TIMEOUT_MS);
  try{return await operation(controller.signal);}
  catch(e){if(controller.signal.aborted)throw Error('Storage request timed out. Try again.');throw e;}
  finally{clearTimeout(timeout);}
}
async function exists(id){return withDeadline(async signal=>{
  const r=await fetch(api(id),{method:'HEAD',signal,cache:'no-store',credentials:'omit',referrerPolicy:'no-referrer',redirect:'error'});
  if(r.status===404)return false;if(r.status===409)throw Error('This URL is already taken');if(r.ok)return true;throw Error('Storage service is unavailable. Try again.');
});}
async function readResponse(r){
  const reader=r.body?.getReader();if(!reader)throw Error('Storage service is unavailable.');
  const bytes=new Uint8Array(RESPONSE_MAX_BYTES);let length=0;
  try{
    while(true){
      const {done,value}=await reader.read();if(done)break;
      if(length+value.length>bytes.length){await reader.cancel();throw Error('Storage response is too large.');}
      bytes.set(value,length);length+=value.length;
    }
  }finally{reader.releaseLock();}
  return JSON.parse(new TextDecoder('utf-8',{fatal:true}).decode(bytes.subarray(0,length)));
}
async function request(id,method='GET',record,token){return withDeadline(async signal=>{
  const headers={};if(record)headers['Content-Type']='application/json';if(token)headers.Authorization=`Bearer ${token}`;
  const r=await fetch(api(id),{method,signal,headers,body:record?JSON.stringify(record):undefined,cache:'no-store',credentials:'omit',referrerPolicy:'no-referrer',redirect:'error'});
  let j;try{j=await readResponse(r);}catch{throw Error('Storage service is unavailable.');}
  if(!r.ok){const e=Error(j.error||'Storage request failed.');e.code=r.status;throw e;}return j;
});}
function resetSession(){clearTimeout(timer);clearTimeout(idleTimer);if(session)wipe(session.key);session=null;dirty=false;conflict=false;busy=false;active=0;lastActivity=0;$('editor').replaceChildren();$('count').textContent='0 words';$('note-title').value='';$('tabs').replaceChildren();$('save-status').textContent='';}
function updatePasswordFeedback(){
  const input=$('password'), creating=gateMode==='create';
  if(!creating){delete input.dataset.strength;input.removeAttribute('aria-describedby');$('gate-submit').disabled=busy;return;}
  input.setAttribute('aria-describedby','password-hint');
  const result=passwordFeedback(input.value);
  input.dataset.strength=result.strength;
  for(const item of $('password-hint').querySelectorAll('[data-password-rule]')){
    const met=result.rules[item.dataset.passwordRule];
    item.classList.toggle('met',met);
    item.querySelector('span').textContent=met?'✓':'○';
    item.setAttribute('aria-label',item.textContent.slice(2).trim()+(met?' — met':' — not met'));
  }
  $('password-feedback').textContent=!result.withinLimit?'Password exceeds 1024 UTF-8 bytes.':result.valid?'All four requirements met.':result.met+' of 4 requirements met.';
  $('gate-submit').disabled=busy||!result.valid;
}
function showGate(mode,id,slug='',updateRoute=true){resetSession();gateMode=mode;pendingId=id;pendingSlug=slug;if(updateRoute)setRoute(mode==='unlock'?id:'',slug);screen('gate');$('gate-title').textContent=mode==='create'?'Create your notepad':mode==='restore'?'Restore encrypted backup':'Unlock your notepad';$('gate-desc').textContent=mode==='create'?(slug?'This address is available. Choose a password to create your notepad. There is no password recovery.':'Choose a password. We will generate a unique link. There is no password recovery.'):mode==='restore'?'Enter the original password. A new notepad and link will be created from the backup.':'Enter your password to decrypt this notepad on your device.';$('gate-address').hidden=!slug;$('gate-address').textContent=slug?location.origin+'/'+slug:'';$('confirm-wrap').hidden=mode!=='create';$('password-hint').hidden=mode!=='create';$('password-confirm').required=mode==='create';$('gate-submit').textContent=mode==='create'?'Create':mode==='restore'?'Restore':'Unlock';$('password').value='';$('password-confirm').value='';status('gate-status','');$('password').autocomplete=mode==='create'?'new-password':'off';updatePasswordFeedback();if(updateRoute)$('password').focus();}
function home(){restoreData=null;$('backup-file').value='';$('open-id').value='';resetSession();pendingId='';pendingSlug='';checkedSlug='';setRoute('');screen('home');$('password').value='';$('password-confirm').value='';}
function showChoose(slug=''){restoreData=null;$('backup-file').value='';resetSession();pendingId='';pendingSlug='';checkedSlug='';setRoute('');screen('choose');$('slug-origin').textContent=location.origin+'/';$('slug').value=slug;$('slug-open').hidden=true;$('slug-submit').disabled=false;$('slug-cancel').disabled=false;$('random-link').disabled=false;status('slug-status','');$('slug').focus();}
async function checkChosenSlug(slug){
  if(busy)return;if(!isSlugSyntax(slug)){status('slug-status','Choose 3–64 letters, numbers, hyphens or underscores.',true);return;}
  if(isReservedSlug(slug)){checkedSlug='';$('slug-open').hidden=true;status('slug-status','This URL is already taken',true);return;}
  const id=notepadIdForSlug(slug);busy=true;checkedSlug='';$('slug-open').hidden=true;for(const name of ['slug','slug-submit','slug-cancel','random-link'])$(name).disabled=true;
  status('slug-status','Checking availability…');try{const taken=await exists(id);if(taken){checkedSlug=slug;$('slug-open').hidden=false;status('slug-status','This URL is already taken',true);}else showGate('create',id,slug);}catch(e){status('slug-status',e.message||'Unable to check this address.',true);}finally{busy=false;for(const name of ['slug','slug-submit','slug-cancel','random-link'])$(name).disabled=false;}
}
async function openAddress(address){
  if(!address||busy)return;
  if(!address.slug){showGate('unlock',address.id);return;}
  resetSession();pendingId=address.id;pendingSlug=address.slug;setRoute(address.id,address.slug);screen('home');busy=true;status('home-status','Checking notepad address…');try{const taken=await exists(address.id);if(!taken&&isReservedSlug(address.slug))throw Error('This URL is already taken');showGate(taken?'unlock':'create',address.id,address.slug);status('home-status','');}catch(e){status('home-status',e.message||'Unable to open this address.',true);}finally{busy=false;}
}
function currentAddress(){return parseNotepadAddress(location.href);}

const IDLE_MS=15*60*1000;
function checkIdle(){
  clearTimeout(idleTimer);if(!session)return;
  const remaining=IDLE_MS-(Date.now()-lastActivity);
  if(remaining>0){idleTimer=setTimeout(checkIdle,remaining);return;}
  if(!dirty&&!busy){showGate('unlock',session.id,session.slug);return;}
  // Never discard unsaved notes, but retry instead of permanently disabling the lock.
  if(!busy)status('save-status','Unsaved edits — save or lock manually.',true);
  idleTimer=setTimeout(checkIdle,15000);
}
function onActivity(){if(session){lastActivity=Date.now();checkIdle();}}
window.addEventListener('pageshow',checkIdle);
document.addEventListener('visibilitychange',()=>{if(!document.hidden)checkIdle();});
// Prevent an already-saved, unlocked document from being restored via the back/forward cache.
window.addEventListener('pagehide',()=>{$('password').value='';$('password-confirm').value='';$('open-id').value='';if(session&&!dirty&&!busy)showGate('unlock',session.id,session.slug,false);else if(!$('gate').hidden)updatePasswordFeedback();});
const allowed=new Set(['P','DIV','BR','B','STRONG','I','EM','U','S','STRIKE','H1','H2','H3','H4','UL','OL','LI','BLOCKQUOTE','PRE','CODE']);
const blocked=new Set(['SCRIPT','STYLE','SVG','MATH','IFRAME','OBJECT','EMBED','IMG','VIDEO','AUDIO','LINK','META','TEMPLATE','FORM','INPUT','BUTTON']);
function cleanHtml(html){
  const t=document.createElement('template');t.innerHTML=html;const out=document.createDocumentFragment();
  // Walk iteratively, construct only fresh HTML elements, never preserve attributes,
  // and do not traverse SVG/MathML or active/embedded elements.
  const stack=[{children:t.content.childNodes,index:0,dst:out}];
  while(stack.length){
    const frame=stack.at(-1);
    if(frame.index>=frame.children.length){stack.pop();continue;}
    const node=frame.children[frame.index++];
    if(node.nodeType===3){frame.dst.append(document.createTextNode(node.nodeValue));continue;}
    if(node.nodeType!==1||node.namespaceURI!=='http://www.w3.org/1999/xhtml'||blocked.has(node.tagName))continue;
    let dst=frame.dst;
    if(allowed.has(node.tagName)){dst=document.createElement(node.tagName.toLowerCase());frame.dst.append(dst);}
    stack.push({children:node.childNodes,index:0,dst});
  }
  return out;
}
function sanitized(html){const d=document.createElement('div');d.append(cleanHtml(html));return d.innerHTML;}
function snapshot(){if(!session)return;const note=session.data.notes[active];note.title=$('note-title').value;note.html=sanitized($('editor').innerHTML);}
function updateTabScroll(){
  const list=$('tabs');
  $('tabs-prev').disabled=list.scrollLeft<=1;
  $('tabs-next').disabled=list.scrollLeft+list.clientWidth>=list.scrollWidth-1;
}
function revealActiveTab(){
  const list=$('tabs'),tab=$('note-tab-'+active)?.parentElement;
  if(!tab)return;
  const bounds=list.getBoundingClientRect(), item=tab.getBoundingClientRect();
  if(item.left<bounds.left)list.scrollLeft-=bounds.left-item.left;
  else if(item.right>bounds.right)list.scrollLeft+=item.right-bounds.right;
  updateTabScroll();
}
function selectNote(i,focus=false){
  if(!session||i<0||i>=session.data.notes.length)return;
  snapshot();active=i;render();if(focus)$('note-tab-'+i)?.focus();
}
function deleteNote(i){
  if(!session||session.data.notes.length<=1||!confirm('Delete this note?'))return;
  snapshot();session.data.notes.splice(i,1);
  if(i<active)active--;else if(i===active)active=Math.min(active,session.data.notes.length-1);
  render();change();$('note-tab-'+active)?.focus();
}
function tabs(){
  const list=$('tabs'),previousScroll=list.scrollLeft;
  list.replaceChildren();
  session.data.notes.forEach((note,i)=>{
    const item=document.createElement('div');item.className='note-tab';item.setAttribute('role','presentation');item.classList.toggle('active',i===active);
    const b=document.createElement('button');b.type='button';b.id='note-tab-'+i;b.setAttribute('role','tab');b.setAttribute('aria-selected',String(i===active));b.setAttribute('aria-controls','note-panel');b.tabIndex=i===active?0:-1;b.textContent=note.title||'Untitled note';b.title=b.textContent;
    b.addEventListener('click',()=>selectNote(i,true));
    b.addEventListener('keydown',e=>{
      const n=session.data.notes.length;
      const next=e.key==='ArrowLeft'?(i+n-1)%n:e.key==='ArrowRight'?(i+1)%n:e.key==='Home'?0:e.key==='End'?n-1:null;
      if(next!==null){e.preventDefault();selectNote(next,true);}
      else if(e.key==='Delete'){e.preventDefault();deleteNote(i);}
    });
    const close=document.createElement('button');close.type='button';close.className='tab-close';close.textContent='×';close.title='Delete note';close.setAttribute('aria-label','Delete note: '+b.textContent);close.disabled=session.data.notes.length<=1;close.tabIndex=i===active?0:-1;close.addEventListener('click',()=>deleteNote(i));
    item.append(b,close);list.append(item);
  });
  list.scrollLeft=previousScroll;
  $('note-panel').setAttribute('aria-labelledby','note-tab-'+active);
  $('add-note').disabled=session.data.notes.length>=100;
  updateTabScroll();
}
function count(){const n=$('editor').innerText.trim().split(/\s+/).filter(Boolean).length;$('count').textContent=`${n} ${n===1?'word':'words'}`;}
function render(){tabs();const note=session.data.notes[active];$('note-title').value=note.title;$('editor').replaceChildren(cleanHtml(note.html));count();revealActiveTab();}
function workspace(){screen('workspace');setRoute(session.id,session.slug);$('link-label').textContent='Encrypted • link and password required';render();status('save-status','Saved');onActivity();}
function change(){if(!session)return;dirty=true;edit++;count();onActivity();status('save-status',conflict?'Conflict — download a backup before refreshing.':'Unsaved changes',conflict);clearTimeout(timer);if(!conflict)timer=setTimeout(save,1800);}
async function save(){
  if(!session||!dirty||busy||conflict)return;
  clearTimeout(timer);busy=true;$('save').disabled=true;
  const s=session,generation=edit;let retry=false;
  status('save-status','Encrypting and saving…');
  try{
    snapshot();const record=seal(s.key,s.id,s.revision+1,s.salt,s.data);
    const res=await request(s.id,'PUT',record,s.data.writeToken);
    if(session!==s)return;
    if(res.revision!==record.revision)throw Error('Invalid storage revision. Refresh before retrying.');
    s.revision=res.revision;s.record=record;dirty=generation!==edit;
    status('save-status',dirty?'Unsaved changes':'Saved');retry=dirty;
  }catch(e){
    if(session!==s)return;conflict=e.code===409;status('save-status',e.message||'Save failed. Try again.',true);
    retry=!conflict&&(generation!==edit); // only auto-retry a newer edit, not an endless failed request
  }finally{
    busy=false;$('save').disabled=false;
    if(session===s&&retry){clearTimeout(timer);timer=setTimeout(save,1800);}
    checkIdle();
  }
}
function mayDiscard(){return !busy&&(!dirty||confirm('Unsaved edits will be lost. Continue? Download an encrypted backup first if needed.'));}
function downloadBackup(){if(!session)return;try{snapshot();const encrypted=createBackup(session.key,session.salt,session.data.notes);const blob=new Blob([encrypted],{type:'application/json'});const url=URL.createObjectURL(blob);const a=document.createElement('a');a.href=url;a.download=BACKUP_FILENAME;a.click();setTimeout(()=>URL.revokeObjectURL(url),2000);status('save-status','Encrypted backup downloaded.');}catch(e){status('save-status',e.message,true);}}
$('new-notepad').addEventListener('click',()=>{if(initialized&&!busy)showChoose();});
$('slug-form').addEventListener('submit',e=>{e.preventDefault();if(initialized)checkChosenSlug($('slug').value.trim());});
$('slug').addEventListener('input',()=>{checkedSlug='';$('slug-open').hidden=true;status('slug-status','');});
$('slug-open').addEventListener('click',()=>{if(checkedSlug&&!busy)showGate('unlock',notepadIdForSlug(checkedSlug),checkedSlug);});
$('random-link').addEventListener('click',()=>{if(!busy)showGate('create','');});$('slug-cancel').addEventListener('click',home);
$('open-form').addEventListener('submit',e=>{e.preventDefault();if(!initialized||busy)return;const address=parseNotepadAddress($('open-id').value);if(!address){status('home-status','Paste a valid Redacted link, address or 22-character ID.',true);return;}$('open-id').value='';openAddress(address);});$('cancel').addEventListener('click',()=>{if(gateMode==='create')showChoose(pendingSlug);else home();});
$('restore').addEventListener('click',()=>{if(busy)return;$('backup-file').value='';$('backup-file').click();});$('backup-file').addEventListener('change',async()=>{if(!initialized||busy)return;try{const file=$('backup-file').files?.[0];if(!file)return;busy=true;if(file.size>BACKUP_MAX_BYTES)throw Error('Backup is too large.');restoreData=parseBackup(await file.text());showGate('restore','');}catch(e){status('home-status',e.message,true);}finally{busy=false;$('backup-file').value='';}});
$('password').addEventListener('input',()=>{status('gate-status','');updatePasswordFeedback();});$('password-confirm').addEventListener('input',()=>status('gate-status',''));
$('gate-form').addEventListener('submit',async e=>{e.preventDefault();if(!initialized||busy)return;let password=$('password').value;if(gateMode==='create'&&(!passwordFeedback(password).valid||password!==$('password-confirm').value)){status('gate-status',!passwordFeedback(password).valid?'Meet all four password requirements and the byte limit.':'Passwords do not match.',true);return;}busy=true;$('gate-submit').disabled=true;$('cancel').disabled=true;$('password').value='';$('password-confirm').value='';$('password').disabled=true;$('password-confirm').disabled=true;status('gate-status','Deriving encryption key…');let key;try{await new Promise(r=>setTimeout(r,30));if(gateMode==='create'){const slug=pendingSlug,id=slug?notepadIdForSlug(slug):random(16),salt=random(16),data={version:1,writeToken:random(32),notes:[{title:'Untitled note',html:''}]};key=derive(password,salt);password='';$('password').value='';$('password-confirm').value='';const record=seal(key,id,1,salt,data);await request(id,'POST',record,data.writeToken);session={id,slug,salt,key,data,revision:1,record};}else if(gateMode==='restore'){if(!restoreData)throw Error('Missing backup.');let oldKey;let oldData;try{oldKey=derive(password,restoreData.record.salt);oldData=unseal(oldKey,restoreData.id,restoreData.record);}catch{throw Error('Incorrect password or damaged backup.');}finally{wipe(oldKey);}const id=random(16),salt=random(16),data={version:1,writeToken:random(32),notes:oldData.notes};key=derive(password,salt);password='';$('password').value='';const record=seal(key,id,1,salt,data);await request(id,'POST',record,data.writeToken);session={id,slug:'',salt,key,data,revision:1,record};restoreData=null;}else{const record=await request(pendingId);key=derive(password,record.salt);password='';$('password').value='';let data;try{data=unseal(key,pendingId,record);}catch{throw Error('Incorrect password or damaged encrypted data.');}session={id:pendingId,slug:pendingSlug,salt:record.salt,key,data,revision:record.revision,record};}key=null;workspace();}catch(e){wipe(key);status('gate-status',e.message||'Unable to unlock.',true);}finally{password='';$('password').value='';$('password-confirm').value='';busy=false;$('password').disabled=false;$('password-confirm').disabled=false;updatePasswordFeedback();$('cancel').disabled=false;}});
$('note-title').addEventListener('input',()=>{snapshot();tabs();change();});$('editor').addEventListener('input',change);$('editor').addEventListener('paste',e=>{e.preventDefault();const text=e.clipboardData?.getData('text/plain')||'';document.execCommand('insertText',false,text);change();});$('editor').addEventListener('drop',e=>e.preventDefault());
for(const btn of document.querySelectorAll('[data-cmd]')){btn.addEventListener('mousedown',e=>e.preventDefault());btn.addEventListener('click',()=>{$('editor').focus();document.execCommand('styleWithCSS',false,false);document.execCommand(btn.dataset.cmd,false,btn.dataset.value||null);change();});}
$('tabs').addEventListener('scroll',updateTabScroll,{passive:true});window.addEventListener('resize',updateTabScroll);
for(const [id,direction] of [['tabs-prev',-1],['tabs-next',1]]){$(id).addEventListener('click',()=>{const list=$('tabs');list.scrollLeft+=direction*Math.max(120,list.clientWidth*.75);updateTabScroll();});}
$('add-note').addEventListener('click',()=>{if(!session||session.data.notes.length>=100){status('save-status','Maximum 100 notes.',true);return;}snapshot();session.data.notes.push({title:'Untitled note',html:''});active=session.data.notes.length-1;render();change();$('note-title').focus();});$('save').addEventListener('click',save);$('backup').addEventListener('click',downloadBackup);$('backup-banner').addEventListener('click',downloadBackup);
$('copy-link').addEventListener('click',async()=>{if(!session)return;const url=location.origin+addressPath(session.id,session.slug);try{await navigator.clipboard.writeText(url);status('save-status','Notepad link copied. Keep it safe.');}catch{prompt('Copy your notepad link:',url);}});
$('lock').addEventListener('click',()=>{if(session&&mayDiscard())showGate('unlock',session.id,session.slug);});$('refresh').addEventListener('click',async()=>{if(!session||!mayDiscard())return;const s=session, generation=edit;busy=true;clearTimeout(timer);try{const record=await request(s.id);if(generation!==edit)throw Error('Notes were edited during refresh; refresh canceled.');const data=unseal(s.key,s.id,record);s.data=data;s.record=record;s.revision=record.revision;active=0;dirty=false;conflict=false;render();status('save-status','Refreshed');}catch(e){status('save-status',e.message,true);}finally{busy=false;if(session===s&&dirty&&!conflict){clearTimeout(timer);timer=setTimeout(save,1800);}checkIdle();}});
$('delete-notepad').addEventListener('click',async()=>{if(!session||busy||!confirm('Permanently delete this encrypted notepad from the active database? This cannot be undone.'))return;busy=true;$('workspace').inert=true;clearTimeout(timer);try{await request(session.id,'DELETE',null,session.data.writeToken);home();status('home-status','Notepad deleted. Provider backups may retain ciphertext temporarily.');}catch(e){status('save-status',e.message,true);}finally{busy=false;$('workspace').inert=false;checkIdle();}});
$('brand').addEventListener('click',e=>{e.preventDefault();if(mayDiscard())home();});function setTheme(dark){document.body.classList.toggle('dark',dark);const label=dark?'Switch to light mode':'Switch to dark mode';$('theme').setAttribute('aria-label',label);$('theme').title=label;}let darkDefault=true;try{darkDefault=localStorage.getItem('redacted-theme')!=='light';}catch{}setTheme(darkDefault);$('theme').addEventListener('click',()=>{const dark=!document.body.classList.contains('dark');setTheme(dark);try{localStorage.setItem('redacted-theme',dark?'dark':'light');}catch{}});
window.addEventListener('beforeunload',e=>{if(dirty||busy){e.preventDefault();e.returnValue='';}});function routeChanged(){if(!initialized)return;const address=currentAddress();if(session&&address?.id===session.id)return;if(busy&&address?.id===pendingId&&address?.slug===pendingSlug)return;if(!mayDiscard()){setRoute(session?.id||pendingId,session?.slug||pendingSlug);return;}if(address)openAddress(address);else home();}window.addEventListener('hashchange',routeChanged);window.addEventListener('popstate',routeChanged);for(const ev of ['pointerdown','keydown'])window.addEventListener(ev,onActivity,{passive:true});
$('new-notepad').disabled=true;try{if(!window.isSecureContext)throw Error('Secure context required.');await ready;initialized=true;$('new-notepad').disabled=false;status('home-status','');const address=currentAddress();if(address)await openAddress(address);else if(location.hash||location.pathname!=='/')status('home-status','Invalid notepad link.',true);}catch{status('home-status','Local encryption could not initialize. Use an up-to-date browser over HTTPS.',true);$('new-notepad').disabled=true;}
