import {derive, newSalt, parse, seal, unseal, maxBackup} from './memory.js';

const el = id => document.getElementById(id);
const state = text => { el('state').textContent = text; };
const error = text => { el('error').textContent = text; };
const wait = 5 * 60 * 1000;
let db, stored, backup, session, timer, epoch = 0, expires = 0;
let writing = 0;
const conflict = 'The notebook changed in another tab. Reload before editing.';

// Compare and replace in a single transaction. Never overwrite another tab's edits.
function record(next) {
  return new Promise((resolve, reject) => {
    const read = next === undefined;
    const tx = db.transaction('memory', read ? 'readonly' : 'readwrite');
    const store = tx.objectStore('memory');
    const get = store.get('book');
    let stale = false;
    get.onsuccess = () => {
      if (read) return;
      if (get.result !== stored) { stale = true; tx.abort(); return; }
      if (next === null) store.delete('book');
      else store.put(next, 'book');
    };
    tx.oncomplete = () => resolve(get.result);
    tx.onabort = () => reject(Error(stale ? conflict : 'Local storage unavailable.'));
  });
}

function clearFields() {
  for (const id of ['phrase','confirm','note','file','eraseWord']) el(id).value = '';
  el('erase').disabled = true;
  el('remove').open = false;
}

function locked(message) {
  epoch++;
  clearTimeout(timer);
  session = null;
  clearFields();
  error('');
  const existing = stored !== undefined;
  const creating = !existing && !backup;
  el('gate').hidden = false;
  el('editor').hidden = true;
  el('again').hidden = !creating;
  el('confirm').required = creating;
  el('open').disabled = false;
  el('open').textContent = creating ? 'Create notebook →' : backup ? 'Unlock and restore →' : 'Unlock →';
  el('hint').textContent = creating ? 'Use at least 16 characters, ideally several random words. Never reuse your GitHub password.' : 'Enter the unique phrase used to create this notebook.';
  el('restore').hidden = !creating;
  el('cancel').hidden = !backup;
  el('export').hidden = !existing;
  el('remove').hidden = !existing;
  state(message || (backup ? 'Encrypted backup selected.' : existing ? 'Locked. Your notes are encrypted.' : 'Create a notebook on this device.'));
}

function touch() {
  if (!session) return;
  if (Date.now() >= expires) return endSession();
  expires = Date.now() + wait;
  clearTimeout(timer);
  timer = setTimeout(endSession, wait);
}

function save(current) {
  if (!current.dirty) return current.pending;
  const value = el('note').value;
  current.dirty = false;
  writing++;
  current.pending = current.pending.then(async () => {
    const encrypted = await seal(current.key, current.salt, value);
    await record(encrypted);
    stored = encrypted;
    if (session === current && writing === 1) {
      current.dirty = false;
      state('Saved locally · encrypted');
      error('');
    }
    return true;
  }).catch(reason => {
    current.dirty = true;
    error(reason.message === conflict ? conflict : 'Save failed. Check storage and retry.');
    return false;
  }).finally(() => { writing--; });
  return current.pending;
}

async function endSession() {
  if (!session) return;
  clearTimeout(timer);
  const writing = save(session);
  session = null;
  epoch++;
  clearFields();
  el('editor').hidden = el('export').hidden = true;
  state('Locking…');
  const ok = await writing;
  locked('Locked.');
  if (!ok) error('The latest changes could not be saved. Earlier saves are unchanged.');
}

el('gate').onsubmit = async event => {
  event.preventDefault();
  if (el('open').disabled || session) return;
  const token = ++epoch;
  error('');
  const phrase = el('phrase').value.normalize('NFC');
  const creating = stored === undefined && !backup;
  if (creating && Array.from(phrase.trim()).length < 16) return error('Choose at least 16 characters.');
  if (creating && phrase !== el('confirm').value.normalize('NFC')) return error('The two phrases do not match.');
  clearFields();
  el('open').disabled = true;
  el('remove').hidden = el('restore').hidden = el('cancel').hidden = true;
  state('Opening…');
  try {
    const envelope = creating ? null : parse(backup || stored);
    const salt = creating ? newSalt() : envelope.salt;
    const key = await derive(phrase, salt);
    const note = creating ? '' : await unseal(key, envelope);
    if (token !== epoch) return;
    if (creating || backup) {
      const encrypted = await seal(key, salt, note);
      if (token !== epoch) return;
      await record(encrypted);
      stored = encrypted;
    } else if (await record() !== stored) throw Error(conflict);
    if (token !== epoch) return;
    backup = null;
    session = {key, salt, dirty:false, pending:Promise.resolve(true)};
    el('gate').hidden = true;
    el('export').hidden = el('editor').hidden = false;
    el('note').value = note;
    el('note').focus();
    state('Unlocked · only on this device');
    expires = Date.now() + wait;
    touch();
  } catch (reason) {
    if (token !== epoch) return;
    locked();
    error(reason.message === conflict ? conflict : creating ? 'Could not create notebook. Check storage permissions.' : 'Cannot open this notebook. Check the phrase and file.');
  }
};

el('note').oninput = () => {
  if (!session) return;
  session.dirty = true;
  state('Saving…');
  save(session);
};
el('save').onclick = () => {
  if (session) { session.dirty = true; save(session); }
};
el('lock').onclick = endSession;
el('restore').onclick = () => el('file').click();
el('file').onchange = async () => {
  const file = el('file').files[0];
  if (!file || stored !== undefined) return;
  const token = ++epoch;
  try {
    if (file.size > maxBackup) throw Error();
    const text = await file.text();
    if (token !== epoch) return;
    parse(text);
    backup = text;
    locked();
  } catch {
    el('file').value = '';
    error('Choose an encrypted Wakura backup.');
  }
};
el('cancel').onclick = () => { backup = null; locked(); };
el('export').onclick = async () => {
  if (session && !await save(session)) return;
  if (!stored) return;
  const url = URL.createObjectURL(new Blob([stored], {type:'application/json'}));
  const link = document.createElement('a');
  link.href = url;
  link.download = 'wakura-memory.json';
  link.click();
  setTimeout(() => URL.revokeObjectURL(url), 30000);
};
el('eraseWord').oninput = () => { el('erase').disabled = el('eraseWord').value !== 'ERASE'; };
el('erase').onclick = async () => {
  if (session || el('eraseWord').value !== 'ERASE') return;
  el('open').disabled = el('erase').disabled = true;
  try {
    await record(null);
    stored = undefined;
    locked('Local notebook deleted.');
  } catch (reason) {
    locked();
    error(reason.message === conflict ? conflict : 'Could not erase the notebook.');
  }
};

for (const name of ['keydown', 'pointerdown', 'input']) document.addEventListener(name, touch, true);
document.addEventListener('visibilitychange', () => {
  if (session && Date.now() >= expires) endSession();
});
window.addEventListener('beforeunload', event => {
  if (writing || session?.dirty) {
    event.preventDefault();
    event.returnValue = true;
  }
});
window.addEventListener('pagehide', () => {
  epoch++;
  clearTimeout(timer);
  session = backup = null;
  clearFields();
});
window.addEventListener('pageshow', event => { if (event.persisted) location.reload(); });

function init() {
  if (!window.isSecureContext || !crypto.subtle || window.top !== window.self) {
    state('Open this page directly in a secure browser window.');
    return;
  }
  const unavailable = () => state('Local storage unavailable. Allow site storage and reload.');
  try {
    const request = indexedDB.open('wakura-blog-memory', 1);
    request.onupgradeneeded = () => request.result.createObjectStore('memory');
    request.onerror = request.onblocked = unavailable;
    request.onsuccess = async () => {
      db = request.result;
      db.onversionchange = () => { db.close(); location.reload(); };
      try {
        stored = await record();
        locked();
      } catch { unavailable(); }
    };
  } catch { unavailable(); }
}
init();
