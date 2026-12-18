import sodium from './sodium/libsodium-wrappers.mjs';
import {isSlugSyntax,isReservedSlug,publicSlugId} from './reserved-slugs.mjs';
export {isSlugSyntax,isReservedSlug} from './reserved-slugs.mjs';
export const ready = sodium.ready;
export const MAX_PLAINTEXT = 250_000;
const MAX_CIPHERTEXT_BYTES = MAX_PLAINTEXT + 16;
const MAX_CIPHERTEXT_CHARS = Math.ceil(MAX_CIPHERTEXT_BYTES * 4 / 3);
const B64 = () => sodium.base64_variants.URLSAFE_NO_PADDING;
export const encode = bytes => sodium.to_base64(bytes,B64());
export const decode = (value, length) => {
  if(typeof value !== 'string' || !/^[A-Za-z0-9_-]+(?![\s\S])/.test(value)) throw new Error('Invalid encoded data.');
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
function validateRecord(id,record){
  decode(id,16);
  if(!record||typeof record!=='object'||Array.isArray(record)||!Number.isSafeInteger(record.revision)||record.revision<1||
    typeof record.ciphertext!=='string'||record.ciphertext.length>MAX_CIPHERTEXT_CHARS)throw Error('Invalid encrypted notebook.');
  decode(record.salt,16);
  const nonce=decode(record.nonce,24),ciphertext=decode(record.ciphertext);
  if(ciphertext.length<16||ciphertext.length>MAX_CIPHERTEXT_BYTES)throw Error('Invalid encrypted notebook.');
  return {nonce,ciphertext};
}
function aad(id,revision,salt){return sodium.from_string(`REDACTED-v1|${id}|${revision}|${salt}`);}
export function seal(key,id,revision,salt,value){
  decode(id,16);decode(salt,16);if(!Number.isSafeInteger(revision)||revision<1)throw Error('Invalid revision.');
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
    for(const n of data.notes) if(!n||typeof n.title!=='string'||n.title.length>150||typeof n.html!=='string') throw new Error('Invalid note.');
    return data;
  } finally {wipe(plain);}
}

// The filename extension is independent of the authenticated v1 backup envelope.
export const BACKUP_FILENAME = 'redacted-notepad.encrypted';
export const BACKUP_MAX_BYTES = 350_000;
// A portable backup does not need the live notebook ID or live write capability.
// Keep the original KDF salt so the same password unlocks it, without retaining a password in memory.
export function createBackup(key,salt,notes){
  const id=random(16),data={version:1,writeToken:random(32),notes};
  return serializeBackup(id,seal(key,id,1,salt,data));
}
export function serializeBackup(id,record){
  return JSON.stringify({format:'REDACTED-backup-v1',id,record});
}
export function parseBackup(text){
  if(typeof text!=='string'||new TextEncoder().encode(text).length>BACKUP_MAX_BYTES) throw new Error('Backup is too large.');
  let value;try{value=JSON.parse(text);}catch{throw new Error('Invalid Redacted backup.');}
  if(value?.format!=='REDACTED-backup-v1'||!value.record||typeof value.record!=='object') throw new Error('Invalid Redacted backup.');
  const {id,record}=value;
  try{validateRecord(id,record);}catch{throw new Error('Invalid Redacted backup.');}
  return {format:value.format,id,record:{salt:record.salt,nonce:record.nonce,ciphertext:record.ciphertext,revision:record.revision}};
}

// Public address-to-record mapping. The slug is not an encryption secret.
export function isCustomSlug(value){return isSlugSyntax(value)&&!isReservedSlug(value);}
export function notepadIdForSlug(slug){return publicSlugId(sodium,slug);}
export function parseNotepadAddress(value){
  if(typeof value!=='string')return null;
  value=value.trim();const idPattern=/^[A-Za-z0-9_-]{21}[AQgw](?![\s\S])/;
  if(idPattern.test(value))return {id:value,slug:''};
  if(isSlugSyntax(value))return {id:notepadIdForSlug(value),slug:value};
  try{const u=value.startsWith('/')&&!value.startsWith('//')?new URL(value,'https://redacted.invalid'):new URL(value);
    if(!['http:','https:'].includes(u.protocol))return null;
    if(u.pathname==='/'&&idPattern.test(u.hash.slice(1)))return {id:u.hash.slice(1),slug:''};
    const slug=u.pathname.slice(1);return isSlugSyntax(slug)?{id:notepadIdForSlug(slug),slug}:null;
  }catch{return null;}
}
