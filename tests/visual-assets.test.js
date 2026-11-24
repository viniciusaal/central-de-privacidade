import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import http from 'node:http';
import { icon } from '../web/icons.js';
import { application } from '../server/app.js';

test('Central de Privacidade · ícones SVG inteiramente locais e restritos a nomes conhecidos', () => {
  for (const name of ['dashboard', 'ropa', 'consents', 'requests', 'incidents', 'reports', 'shield', 'eye', 'eyeOff']) {
    const svg = icon(name);
    assert.match(svg, /^<svg/);
    assert.match(svg, /viewBox="0 0 24 24"/);
    assert.match(svg, /aria-hidden="true"/);
    assert.doesNotMatch(svg, /https?:|<script|onload=/);
  }
  assert.doesNotMatch(icon('<script>alert(1)</script>'), /<script>/);
});

test('Central de Privacidade · tokens, telas responsivas e redução de movimento documentados no CSS', () => {
  const css = fs.readFileSync(new URL('../web/components.css', import.meta.url), 'utf8');
  for (const hex of ['#3659A8', '#4A65C2', '#8298E8', '#227452', '#F3F6FD', '#182847']) assert.ok(css.includes(hex));
  assert.match(css, /prefers-reduced-motion:reduce/);
  assert.match(css, /max-width:620px/);
  assert.match(css, /data-pi-theme="dark"/);
  assert.match(css, /\.se-confirm-backdrop/);
});

test('Central de Privacidade · recursos estáticos permitidos sem liberar caminhos do servidor', async t => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'central-assets-'));
  const app = await application({ dir });
  const server = http.createServer(app.handle);
  await new Promise(ok => server.listen(0, '127.0.0.1', ok));
  t.after(async () => {
    await new Promise(ok => server.close(ok));
    await app.db.close();
    fs.rmSync(dir, { recursive: true, force: true });
  });
  const base = 'http://127.0.0.1:' + server.address().port;
  for (const [file, type] of [
    ['web/components.css', 'text/css'],
    ['web/icons.js', 'text/javascript']
  ]) {
    const r = await fetch(base + '/' + file);
    assert.equal(r.status, 200, file);
    assert.ok(r.headers.get('content-type')?.startsWith(type), file);
  }
  for (const file of ['server/store.js', 'dados/primeiro-acesso.txt', 'web/segredo.js']) {
    assert.equal((await fetch(base + '/' + file)).status, 404, file);
  }
});
