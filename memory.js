// The format fixes KDF parameters. Imported files cannot raise or lower the cost.
const encoder = new TextEncoder();
const format = 'wakura-memory-v1';
const context = encoder.encode(format);
export const limit = 32000;
export const maxBackup = 300000;

function pack(bytes) {
  let binary = '';
  for (const byte of bytes) binary += String.fromCharCode(byte);
  return btoa(binary);
}

function unpack(text) {
  if (typeof text !== 'string') throw Error('Bad encoding');
  const bytes = Uint8Array.from(atob(text), c => c.charCodeAt(0));
  if (pack(bytes) !== text) throw Error('Non-canonical data');
  return bytes;
}

export function parse(text) {
  if (typeof text !== 'string' || text.length > maxBackup) throw Error('Invalid size');
  const data = JSON.parse(text);
  if (data.format !== format || Object.keys(data).length !== 4) throw Error('Unknown format');
  const salt = unpack(data.salt), iv = unpack(data.iv), body = unpack(data.body);
  if (salt.length !== 16 || iv.length !== 12 || body.length < 16) throw Error('Bad record');
  return { salt, iv, body };
}

export function newSalt() {
  return crypto.getRandomValues(new Uint8Array(16));
}

export async function derive(phrase, salt) {
  const material = encoder.encode(phrase.normalize('NFC'));
  try {
    const source = await crypto.subtle.importKey('raw', material, 'PBKDF2', false, ['deriveKey']);
    return await crypto.subtle.deriveKey(
      {name: 'PBKDF2', hash: 'SHA-256', salt, iterations: 800000},
      source, {name: 'AES-GCM', length: 256}, false, ['encrypt', 'decrypt']
    );
  } finally { material.fill(0); }
}

export async function seal(key, salt, note) {
  if (typeof note !== 'string' || note.length > limit) throw Error('Invalid note');
  const iv = crypto.getRandomValues(new Uint8Array(12));
  const clear = encoder.encode(note);
  try {
    const sealed = await crypto.subtle.encrypt({name: 'AES-GCM', iv, additionalData: context}, key, clear);
    return JSON.stringify({format, salt: pack(salt), iv: pack(iv), body: pack(new Uint8Array(sealed))});
  } finally { clear.fill(0); }
}

export async function unseal(key, record) {
  const clear = new Uint8Array(await crypto.subtle.decrypt(
    {name: 'AES-GCM', iv: record.iv, additionalData: context}, key, record.body
  ));
  try {
    const note = new TextDecoder('utf-8', {fatal:true, ignoreBOM:true}).decode(clear);
    if (note.length > limit) throw Error('Invalid note');
    return note;
  } finally { clear.fill(0); }
}
