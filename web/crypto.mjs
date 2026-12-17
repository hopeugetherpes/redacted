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
