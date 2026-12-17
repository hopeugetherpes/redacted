import sodium from './sodium/libsodium-wrappers.mjs';
export const ready = sodium.ready;
export const MAX_PLAINTEXT = 250_000;
const B64 = () => sodium.base64_variants.URLSAFE_NO_PADDING;
export const encode = bytes => sodium.to_base64(bytes,B64());
export const decode = (value, length) => {
  if(typeof value !== 'string' || !/^[A-Za-z0-9_-]+$/.test(value)) throw new Error('Invalid encoded data.');
  const data=sodium.from_base64(value,B64());
  if((length!==undefined && data.length!==length)||encode(data)!==value) throw new Error('Invalid encoded data.');
  return data;
};
export const random = n => encode(sodium.randombytes_buf(n));
export const wipe = value => {if(value instanceof Uint8Array) sodium.memzero(value);};
export function derive(password,salt) {
  if(typeof password!=='string'||new TextEncoder().encode(password).length>1024) throw new Error('Password is too long.');
  const p=sodium.from_string(password);
  try {return sodium.crypto_pwhash(32,p,decode(salt,16),3,64*1024*1024,sodium.crypto_pwhash_ALG_ARGON2ID13);}
  finally {wipe(p);}
}
function aad(id,revision,salt){return sodium.from_string(`REDACTED-v1|${id}|${revision}|${salt}`);}
export function seal(key,id,revision,salt,value){
  const bytes=sodium.from_string(JSON.stringify(value));
  try {if(bytes.length>MAX_PLAINTEXT) throw new Error('Notebook exceeds the 250 KB plaintext limit.');
    const nonce=sodium.randombytes_buf(24);
    const ciphertext=sodium.crypto_aead_xchacha20poly1305_ietf_encrypt(bytes,aad(id,revision,salt),null,nonce,key);
    return {salt,nonce:encode(nonce),ciphertext:encode(ciphertext),revision};
  } finally {wipe(bytes);}
}
export function unseal(key,id,record){
  if(!Number.isSafeInteger(record.revision)||record.revision<1||record.ciphertext.length>340000) throw new Error('Invalid encrypted notebook.');
  const plain=sodium.crypto_aead_xchacha20poly1305_ietf_decrypt(null,decode(record.ciphertext),aad(id,record.revision,record.salt),decode(record.nonce,24),key);
  try {const data=JSON.parse(sodium.to_string(plain));
    if(data?.version!==1||typeof data.writeToken!=='string'||!Array.isArray(data.notes)||data.notes.length<1||data.notes.length>100) throw new Error('Invalid notebook data.');
    decode(data.writeToken,32);
    for(const n of data.notes) if(typeof n.title!=='string'||n.title.length>150||typeof n.html!=='string') throw new Error('Invalid note.');
    return data;
  } finally {wipe(plain);}
}

// The filename extension is independent of the authenticated v1 backup envelope.
export const BACKUP_FILENAME = 'redacted-notepad.encrypted';
export const BACKUP_MAX_BYTES = 350_000;
export function serializeBackup(id,record){
  return JSON.stringify({format:'REDACTED-backup-v1',id,record});
}
export function parseBackup(text){
  if(typeof text!=='string'||new TextEncoder().encode(text).length>BACKUP_MAX_BYTES) throw new Error('Backup is too large.');
  let value;try{value=JSON.parse(text);}catch{throw new Error('Invalid REDACTED backup.');}
  if(value?.format!=='REDACTED-backup-v1'||!value.record||typeof value.record!=='object') throw new Error('Invalid REDACTED backup.');
  const {id,record}=value;
  try{decode(id,16);decode(record.salt,16);decode(record.nonce,24);
    if(!Number.isSafeInteger(record.revision)||record.revision<1||typeof record.ciphertext!=='string'||record.ciphertext.length>340000||decode(record.ciphertext).length<16) throw new Error();
  }catch{throw new Error('Invalid REDACTED backup.');}
  return {format:value.format,id,record};
}

// Public address-to-record mapping. The slug is not an encryption secret.
const RESERVED_SLUGS=new Set(['api','sodium','assets','index','favicon','robots','manifest','health']);
export function isCustomSlug(value){return typeof value==='string'&&/^[A-Za-z0-9_-]{3,64}$/.test(value)&&!RESERVED_SLUGS.has(value.toLowerCase());}
export function notepadIdForSlug(slug){
  if(!isCustomSlug(slug))throw new Error('Invalid notepad address.');
  return encode(sodium.crypto_generichash(16,sodium.from_string('REDACTED-public-address-v1:'+slug.toLowerCase())));
}
export function parseNotepadAddress(value){
  if(typeof value!=='string')return null;
  value=value.trim();const idPattern=/^[A-Za-z0-9_-]{22}$/;
  if(idPattern.test(value))return {id:value,slug:''};
  if(isCustomSlug(value))return {id:notepadIdForSlug(value),slug:value};
  try{const u=value.startsWith('/')&&!value.startsWith('//')?new URL(value,'https://redacted.invalid'):new URL(value);
    if(!['http:','https:'].includes(u.protocol))return null;
    if(u.pathname==='/'&&idPattern.test(u.hash.slice(1)))return {id:u.hash.slice(1),slug:''};
    const slug=u.pathname.slice(1);return isCustomSlug(slug)?{id:notepadIdForSlug(slug),slug}:null;
  }catch{return null;}
}
