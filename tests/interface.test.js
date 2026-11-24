// Contratos da interface com API HTTP real. O adaptador simula navegação,
// formulários e sessão; layout e interação nativa são cobertos por browser.mjs.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import os from 'node:os';
import http from 'node:http';
import { application } from '../server/app.js';
import { fields, actions } from '../web/schema.js';
test('Interface e API · 18 superfícies, cinco jornadas e falha de conexão', async t => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'central-interface-')),
    app = await application({
      dir
    });
  const server = http.createServer(app.handle);
  await new Promise(ok => server.listen(0, '127.0.0.1', ok));
  t.after(async () => {
    await new Promise(ok => server.close(ok));
    await app.db.close();
    fs.rmSync(dir, {
      recursive: true,
      force: true
    });
  });
  const base = 'http://127.0.0.1:' + server.address().port,
    nativeFetch = fetch,
    events = {},
    page = {
      innerHTML: '',
      append() {},
      querySelector() {
        return null;
      }
    };
  let cookie = '',
    failNext = false;
  globalThis.window = {
    addEventListener: (k, fn) => events[k] = fn,
    scrollTo() {}
  };
  globalThis.document = {
    querySelector: () => null,
    getElementById: () => page,
    addEventListener: (k, fn) => events[k] = fn,
    createElement: () => ({
      setAttribute() {},
      remove() {}
    })
  };
  let fragment = '#login';
  globalThis.location = {
    get hash() {
      return fragment;
    },
    set hash(v) {
      fragment = '#' + v.replace(/^#/, '');
    },
    replace(v) {
      this.hash = v;
    }
  };
  globalThis.confirm = () => true;
  globalThis.fetch = async (p, opts) => {
    if (failNext) {
      failNext = false;
      throw Error('Offline');
    }
    const res = await nativeFetch(base + p, {
      ...opts,
      headers: {
        ...opts.headers,
        Cookie: cookie
      }
    });
    if (res.headers.has('Set-Cookie')) cookie = res.headers.get('Set-Cookie').split(';')[0];
    return res;
  };
  class Form {
    constructor(op, values) {
      this.values = values;
      this.dataset = {
        op
      };
      this.elements = {
        namedItem: () => null
      };
      this.error = {};
      this.submit = {};
    }
    querySelector(s) {
      return s === '.error' ? this.error : this.submit;
    }
  }
  globalThis.HTMLFormElement = Form;
  globalThis.FormData = class {
    constructor(f) {
      return Object.entries(f.values);
    }
  };
  const {
    start
  } = await import('../web/ui.js');
  start();
  async function go(route) {
    location.hash = '#' + route;
    await events.hashchange();
    return page.innerHTML;
  }
  async function submit(op, data, f = new Form(op, data)) {
    await events.submit({
      target: f,
      preventDefault() {}
    });
    if (f.error.textContent) throw Error(f.error.textContent);
    await events.hashchange();
    return page.innerHTML;
  }
  const [email, password] = fs.readFileSync(path.join(dir, 'primeiro-acesso.txt'), 'utf8').trim().split('\n');
  assert.match(await submit('login', {
    email,
    password
  }), /Visão geral/);
  const ids = {};
  const content = spec => Object.fromEntries(spec.map(([key,, type]) => [key, Array.isArray(type) ? type[0] : type === 'date' ? '2025-01-01' : 'Referência fictícia ' + key]));
  for (const [kind, sequence] of Object.entries({
    ropa: ['edit'],
    consents: ['verify', 'revoke', 'renew'],
    requests: ['triage', 'reply', 'finish'],
    incidents: ['investigate', 'decide', 'close'],
    reports: ['preview', 'approve']
  })) {
    assert.match(await go(kind), /Ainda não há registros por aqui/);
    assert.match(await go(kind + '/new'), /Salvar registro/);
    const values = content(fields[kind]);
    if (kind === 'ropa') {
      values.title = 'Oficina <fictícia>';
      const same = new Form('create', values);
      failNext = true;
      await events.submit({
        target: same,
        preventDefault() {}
      });
      assert.match(same.error.textContent, /Falha de conexão/);
      assert.deepEqual(same.values, values);
      await submit('create', values, same);
    } else await submit('create', values);
    assert.match(page.innerHTML, /Histórico/);
    const id = location.hash.replace(/^#?/, '');
    ids[kind] = id;
    for (const action of sequence) {
      assert.match(await go(id + '/' + action), /Confirmar/);
      const data = content(actions[action][3]);
      if (action === 'renew') data.term = 'Nova versão';
      await submit('action', data);
      assert.match(page.innerHTML, /Histórico/);
    }
    assert.match(await go(id), /revisão 1/);
  }
  assert.match(await go(ids.reports), /Exportar JSON/);
  assert.match(await go('admin'), /Usuários e perfis/);
  assert.match(await go('audit'), /reports.approve/);
  await go('admin');
  const pw = 'Senha-testes-leitor';
  await submit('adduser', {
    name: 'Leitor fictício',
    email: 'consulta@example.org',
    password: pw,
    role: 'viewer',
    confirm: pw
  });
  await submit('login', {
    email: 'consulta@example.org',
    password: pw
  });
  assert.match(await go('incidents'), /Incidentes/);
  assert.match(await go(ids.ropa), /não encontrada/i);
});
