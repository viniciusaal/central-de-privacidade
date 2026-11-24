// PM02 — testes sem navegador para contratos de apresentação e isolamento do domínio.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import { allowed, modules } from '../web/schema.js';
const root = path.resolve(import.meta.dirname, '..');
const source = path => fs.readFileSync(`${root}/${path}`, 'utf8');

test('PM02 · primeiro uso inicia no tema claro e restaura somente preferência visual', () => {
  const script = source('web/theme-init.js');
  for (const [stored, expected] of [[null,'light'],['dark','dark'],['light','light'],['invalid','light']]) {
    const dataset={};
    const accessed=[];
    vm.runInNewContext(script, { document:{documentElement:{dataset}}, localStorage:{getItem:key=>{accessed.push(key);return stored}}, console });
    assert.equal(dataset.piTheme, expected);
    assert(accessed.every(x=>x.startsWith('pi-')));
  }
});

test('PM02 · nome do produto nas entradas na interface funcional', () => {
  const page=source('web/index.html');
  const ui=source('web/ui.js');
  assert.match(page, /<title>Central de Privacidade<\/title>/);
  assert.match(ui, /class="pi-auth-identity"/);
  assert.match(ui, /Central de Privacidade/);
});

test('PM02 · CSS define o canvas e mantém o menu móvel oculto quando fechado', () => {
  const css=source('web/pi.css');
  assert.match(css,/--pi-canvas:\s*#f4f3ee/i);
  assert.match(css,/\.se-app \.se-sidebar\s*\{[^}]*display:\s*none/);
  assert.match(css,/\.se-app \.se-sidebar\.open\s*\{[^}]*display:\s*flex/);
  assert.match(css,/prefers-reduced-motion:\s*reduce/);
  assert.match(css,/data-pi-theme="dark"/);
});

test('PM02 · perfis de consulta e administrador mantêm autorização do schema', () => {
  assert.equal(Object.keys(modules).length,5);
  for (const key of Object.keys(modules)) {
    assert.equal(allowed('admin',key,'read'),true);
    assert.equal(allowed('admin',key,'create'),true);
    assert.equal(allowed('viewer',key,'create'),true);
    assert.equal(allowed('viewer',key,'read'),true);
  }
});
