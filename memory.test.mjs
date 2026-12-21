// Run with Node 22+ using node --test memory.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import {newSalt, derive, seal, unseal, parse, maxBackup, limit} from './memory.js';

test('A portable record requires the same phrase and rejects modified data', async () => {
  const phrase = 'unit test only · これはテスト';
  const note = 'My private local text 🌌\n<em>plain text</em>';
  const salt = newSalt();
  assert.notDeepEqual(salt, newSalt());
  const key = await derive(phrase, salt);
  assert.equal(key.extractable, false);
  const serialized = await seal(key, salt, note);
  assert.ok(!serialized.includes(note) && !serialized.includes(phrase));
  const record = parse(serialized);
  assert.notDeepEqual(record.iv, parse(await seal(key, salt, note)).iv);
  const imported = await derive(phrase, record.salt);
  assert.equal(await unseal(imported, record), note);
  await assert.rejects(unseal(await derive('irrelevant test value', record.salt), record));
  record.body[0] ^= 1;
  await assert.rejects(unseal(imported, record));
});

test('Handles empty and full notebooks and blocks invalid imports', async () => {
  const salt = newSalt(), key = await derive('local test material only', salt);
  for (const note of ['', '空'.repeat(limit)]) {
    assert.equal(await unseal(key, parse(await seal(key, salt, note))), note);
  }
  await assert.rejects(seal(key, salt, 'a'.repeat(limit + 1)));
  const valid = JSON.parse(await seal(key, salt, 'sample'));
  for (const change of [{format:'unknown'}, {iv:'AA=='}, {salt:0}, {body:'bad'}, {cost:1}]) {
    assert.throws(() => parse(JSON.stringify({...valid,...change})));
  }
  for (const text of ['null', '', '{}', 'a'.repeat(maxBackup + 1)]) assert.throws(() => parse(text));
});
