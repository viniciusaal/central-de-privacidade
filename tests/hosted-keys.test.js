import { test } from 'node:test';
import assert from 'node:assert/strict';
import { randomBytes } from 'node:crypto';
import { mkdtempSync, rmSync, existsSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { security } from '../server/store.js';

test('Chaves externas preservam leitura e identificação entre instalações efêmeras', () => {
  const a = mkdtempSync(join(tmpdir(), 'central-key-a-'));
  const b = mkdtempSync(join(tmpdir(), 'central-key-b-'));
  const previous = process.env.CENTRAL_KEYS_JSON;
  try {
    process.env.CENTRAL_KEYS_JSON = JSON.stringify(Array.from({length:3}, () => randomBytes(32).toString('hex')));
    const x = security(a), y = security(b);
    assert.deepEqual(y.open(x.seal({name:'Teste'})), {name:'Teste'});
    assert.equal(x.email('teste@example.org'), y.email('teste@example.org'));
    assert.equal(existsSync(join(a,'keys.json')), false);
    process.env.CENTRAL_KEYS_JSON = '["invalid"]';
    assert.throws(() => security(b), /Chaves da Central inválidas/);
  } finally {
    if (previous === undefined) delete process.env.CENTRAL_KEYS_JSON;
    else process.env.CENTRAL_KEYS_JSON = previous;
    rmSync(a,{recursive:true,force:true}); rmSync(b,{recursive:true,force:true});
  }
});
