// Executa contra um serviço descartável, com dados sintéticos e porta automática.
import { createRequire } from 'node:module';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import http from 'node:http';
import assert from 'node:assert/strict';
import { application } from '../server/app.js';
import { fields, actions } from '../web/schema.js';
const require = createRequire(import.meta.url),
  {
    chromium
  } = require('playwright');
let mailedCode, providerUrl;
const google = {
  authorize({ state }) {
    return providerUrl + '/?state=' + state;
  },
  async identity({ code }) {
    return code === 'identity-fixture' ? 'browser-test-user' : null;
  }
};
const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'central-ui-')),
  app = await application({
    dir,
    built: process.env.WEB_BUILD === 'vite',
    google,
    sendReset: async (_email, code) => { mailedCode = code; }
  });
const server = http.createServer(app.handle);
await new Promise(ok => server.listen(0, '127.0.0.1', ok));
const url = 'http://127.0.0.1:' + server.address().port;
const provider = http.createServer((req, res) => {
  const state = new URL(req.url, 'http://localhost').searchParams.get('state') || '';
  const callback = url + '/api/auth/google/callback?' + new URLSearchParams({ state, code: 'identity-fixture' });
  res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8' });
  res.end('<a href="' + callback.replace('&', '&amp;') + '">Continuar no provedor de teste</a>');
});
await new Promise(ok => provider.listen(0, '127.0.0.1', ok));
providerUrl = 'http://localhost:' + provider.address().port;
const browser = await chromium.launch({
  executablePath: process.env.CHROMIUM_PATH || undefined,
  headless: true
});
const context = await browser.newContext({
  viewport: {
    width: 1280,
    height: 800
  },
  locale: 'pt-BR',
  acceptDownloads: true
});
const page = await context.newPage(),
  errors = [];
page.setDefaultTimeout(8000);
page.on('pageerror', e => errors.push(e.message));
page.on('dialog', d => d.accept());
let [email, password] = fs.readFileSync(path.join(dir, 'primeiro-acesso.txt'), 'utf8').trim().split('\n');
const evidence = process.env.EVIDENCE_DIR;
if (evidence) fs.mkdirSync(evidence, {
  recursive: true
});
async function shot(name) {
  if (evidence) await page.screenshot({
    path: path.join(evidence, name + '.png')
  });
}
async function go(hash) {
  await page.goto(url + '/#' + hash);
  await page.waitForFunction(() => !document.querySelector('.loading'));
}
async function fill(spec, overrides = {}) {
  for (const [key,, type, optional] of spec) {
    const inp = page.locator('[name="' + key + '"]');
    const value = overrides[key] ?? (Array.isArray(type) ? type[0] : type === 'date' ? '2025-01-01' : optional ? '' : 'Exemplo fictício ' + key);
    if (Array.isArray(type)) await inp.selectOption(value);else await inp.fill(value);
  }
}
async function login(e, p) {
  await go('login');
  const form = page.locator('[data-op="login"]');
  await form.locator('[name="email"]').fill(e);
  await form.locator('[name="password"]').fill(p);
  await form.getByRole('button', { name: 'Entrar', exact: true }).click();
  await page.getByRole('heading', {
    name: 'Visão geral'
  }).waitFor();
}
async function openModule(kind) {
  await go('dashboard');
  await page.locator('.se-stat[href="#' + kind + '"]').click();
  await page.locator('.se-list-card .se-card-top a[href$="/new"]').click();
}
const ids = {};
async function create(kind) {
  await openModule(kind);
  await fill(fields[kind]);
  if (kind === 'ropa') {
    await page.route('**/api/ropa', r => r.abort());
    await page.getByRole('button', {
      name: 'Salvar registro'
    }).click();
    await page.getByText('Falha de conexão.', {
      exact: false
    }).waitFor();
    assert.equal(await page.locator('[name="title"]').inputValue(), 'Exemplo fictício title');
    await page.unroute('**/api/ropa');
  }
  await page.getByRole('button', {
    name: 'Salvar registro'
  }).click();
  await page.getByRole('heading', {
    name: 'Histórico'
  }).waitFor();
  ids[kind] = page.url().split('#')[1];
  await page.reload();
  await page.getByRole('heading', {
    name: 'Histórico'
  }).waitFor();
}
async function move(action, overrides = {}) {
  await page.getByRole('link', {
    name: actions[action][0],
    exact: true
  }).click();
  await fill(actions[action][3], overrides);
  await page.getByRole('button', {
    name: 'Confirmar',
    exact: true
  }).click();
  const confirmation = ['verify', 'revoke', 'finish', 'decide', 'close', 'approve'].includes(action);
  if (confirmation) await page.getByRole('dialog').getByRole('button', { name: 'Confirmar' }).click();
  await page.getByRole('heading', {
    name: 'Histórico'
  }).waitFor();
}
try {
  for (const width of [320, 390, 768, 1280]) {
    await page.setViewportSize({ width, height: 800 });
    await go('login');
    await page.getByRole('link', { name: 'Entrar com Google' }).waitFor();
    await page.getByRole('link', { name: 'Criar conta', exact: true }).waitFor();
    const toggle = page.getByRole('button', { name: 'Mostrar senha' });
    await toggle.click();
    assert.equal(await page.locator('[name=password]').getAttribute('type'), 'text');
    await page.getByRole('button', { name: 'Ocultar senha' }).click();
    if (width === 320 || width === 1280) await shot('login-' + width);
    await page.getByRole('link', { name: 'Esqueceu a senha?' }).click();
    await page.getByRole('heading', { name: 'Recuperar senha' }).waitFor();
    assert(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
    await shot('recuperacao-' + width);
  }
  await page.locator('[name=email]').fill(email);
  await page.getByRole('button', { name: 'Enviar código' }).click();
  await page.getByRole('heading', { name: 'Redefinir senha' }).waitFor();
  assert(mailedCode);
  password = 'Senha-alterada-no-navegador-24!';
  await page.locator('[name=code]').fill(mailedCode);
  await page.locator('[name=password]').fill(password);
  await page.locator('[name=confirm]').fill(password);
  await page.getByRole('button', { name: 'Salvar nova senha' }).click();
  await page.getByRole('heading', { name: 'Entrar', exact: true }).waitFor();
  const signup = { name: 'Pessoa cadastrada', email: 'pendente@example.org', password: 'Senha-cadastro!2026' };
  await page.getByRole('link', { name: 'Criar conta', exact: true }).click();
  await page.getByRole('heading', { name: 'Criar conta', exact: true }).waitFor();
  for (const [key, value] of Object.entries({ ...signup, confirm: signup.password })) {
    await page.locator('[name=' + key + ']').fill(value);
  }
  await page.getByRole('button', { name: 'Criar minha conta' }).click();
  await page.getByRole('heading', { name: 'Visão geral', exact: true }).waitFor();
  await page.getByText(/Seu espaço é individual/).waitFor();
  await page.getByRole('button', { name: 'Sair da conta' }).click();
  await page.getByRole('link', { name: 'Entrar com Google' }).click();
  await page.getByRole('link', { name: 'Continuar no provedor de teste' }).click();
  await page.getByRole('alert').filter({ hasText: 'ainda não está vinculada' }).waitFor();
  await login(email, password);
  await go('account');
  await page.locator('[name=password]').fill(password);
  await page.getByRole('button', { name: 'Vincular conta Google', exact: true }).click();
  await page.getByRole('link', { name: 'Continuar no provedor de teste' }).click();
  await page.getByRole('button', { name: 'Confirmar vínculo' }).click();
  await page.getByText('Conta Google vinculada.', { exact: false }).waitFor();
  await page.getByRole('button', { name: 'Sair da conta' }).click();
  await page.getByRole('link', { name: 'Entrar com Google' }).click();
  await page.getByRole('link', { name: 'Continuar no provedor de teste' }).click();
  await page.getByRole('heading', { name: 'Visão geral', exact: true }).waitFor();
  for (const [name, theme] of [['Tema escuro', 'dark'], ['Tema claro', 'light']]) {
    await page.getByRole('button', { name }).click();
    assert.equal(await page.locator('html').getAttribute('data-pi-theme'), theme);
  }
  console.log('PASSOU · Login, recuperação e vínculo Google simulado; fluxo em 320, 390, 768 e 1280 px.');

  await create('ropa');
  await move('edit', {
    title: 'Inventário da oficina'
  });
  await page.getByRole('link', {
    name: 'Voltar à lista'
  }).click();
  await page.getByRole('textbox', { name: 'Buscar operações' }).fill('oficina');
  await page.getByRole('button', {
    name: 'Buscar',
    exact: true
  }).click();
  await page.getByText('Inventário da oficina', {
    exact: true
  }).click();
  await create('consents');
  await move('verify');
  await move('revoke');
  await move('renew', {
    term: 'Versão B'
  });
  await move('verify');
  await create('requests');
  await go('dashboard');
  const queue = page.getByRole('link', { name: 'Solicitações para triagem' });
  await queue.waitFor();
  await shot('painel-com-fila');
  await queue.click();
  await page.locator('.pi-list-results a').first().waitFor();
  assert.equal(await page.getByLabel('Situação').inputValue(), 'Recebido');
  await go(ids.requests);
  await move('triage');
  await move('reply');
  await move('finish');
  await create('incidents');
  await move('investigate');
  await move('decide');
  await move('close');
  await create('reports');
  await move('preview');
  await move('approve');
  const download = page.waitForEvent('download');
  await page.getByRole('button', {
    name: 'Exportar JSON'
  }).click();
  await page.getByRole('dialog').getByRole('button', { name: 'Confirmar' }).click();
  const file = await download,
    output = JSON.parse(fs.readFileSync(await file.path()));
  assert.equal(output.linhas.length, 3);
  if (evidence) fs.writeFileSync(path.join(evidence, 'exportacao-ficticia.json'), JSON.stringify(output, null, 2));
  await shot('revisao-relatorio');
  await go('dashboard');
  await page.locator('.se-stat').first().waitFor();
  await shot('painel');
  console.log('PASSOU · S01–S16 · criação, transições, reload, filtros, prévia e download. Falha de rede preservou o formulário.');
  for (const width of [320, 375, 390, 768]) {
    await page.setViewportSize({
      width,
      height: 800
    });
    await go('dashboard');
    assert(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
    await page.getByRole('button', {
      name: 'Abrir navegação',
      exact: true
    }).click();
    await page.locator('#menu a[href="#requests"]').click();
    await page.locator('.se-list-card .se-card-top a[href$="/new"]').click();
    await fill(fields.requests);
    await page.getByRole('button', {
      name: 'Salvar registro'
    }).click();
    await page.getByRole('heading', {
      name: 'Histórico'
    }).waitFor();
    assert(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
    await go('ropa/new');
    await page.getByRole('link', {
      name: 'Cancelar'
    }).click();
    await page.getByRole('button', {
      name: 'Buscar',
      exact: true
    }).focus();
    await page.keyboard.press('Enter');
    if (width === 375) {
      await page.getByText('Inventário da oficina', {
        exact: true
      }).waitFor();
      await shot('lista-mobile');
    }
    await page.getByRole('button', {
      name: 'Abrir navegação',
      exact: true
    }).click();
    await page.keyboard.press('Escape');
    assert.equal(await page.locator('#menu').isVisible(), false);
  }
  await page.setViewportSize({
    width: 1280,
    height: 800
  });
  await go('admin');
  const pending = page.locator('article').filter({ hasText: signup.name });
  await pending.getByText('Acesso ativo').waitFor();
  await page.locator('form[data-op=adduser]').waitFor();
  const account = page.locator('form[data-op=adduser]');
  const pw = 'Conta-ficticia-navegador!';
  for (const [k, v] of Object.entries({
    name: 'Pessoa fictícia',
    email: 'consulta@example.org',
    password: pw,
    confirm: pw
  })) await account.locator('[name=' + k + ']').fill(v);
  await account.locator('select').selectOption('operator');
  await account.getByRole('button', { name: 'Criar usuário' }).click();
  await page.getByText('Pessoa fictícia', {
    exact: true
  }).waitFor();
  const roleForm = page.locator('article').filter({
    hasText: 'Pessoa fictícia'
  });
  await roleForm.locator('select').selectOption('viewer');
  await roleForm.getByRole('button', { name: 'Alterar perfil' }).click();
  await page.getByRole('dialog').getByRole('button', { name: 'Confirmar' }).click();
  await page.getByText('Acesso atualizado.', { exact: true }).waitFor();
  await roleForm.getByRole('button', { name: 'Suspender acesso' }).click();
  await page.getByRole('dialog').getByRole('button', { name: 'Confirmar' }).click();
  await roleForm.getByText('Acesso suspenso', { exact: true }).waitFor();
  await roleForm.getByRole('button', { name: 'Reativar acesso' }).click();
  await page.getByRole('dialog').getByRole('button', { name: 'Confirmar' }).click();
  await roleForm.getByText('Acesso ativo', { exact: true }).waitFor();
  await page.getByRole('button', {
    name: 'Sair da conta'
  }).click();
  await login('consulta@example.org', pw);
  await go('incidents');
  await page.getByRole('heading', {name: 'Incidentes', exact: true}).waitFor();
  await go(ids.ropa);
  await page.getByText('Página não encontrada.', {exact:true}).waitFor();
  assert.equal(await page.getByRole('link', {
    name: 'Editar operação'
  }).count(), 0);
  await page.getByRole('button', { name: 'Sair da conta' }).click();
  await login(signup.email, signup.password);
  await page.getByText(/Seu espaço é individual/).waitFor();
  console.log('PASSOU · Cadastro pela tela de login, acesso imediato com perfil Usuário.');
  assert.deepEqual(errors, []);
  console.log('PASSOU · S17/S18 · perfil alterado, novo login, acesso negado e leitura persistida.');
  console.log('PASSOU · 320, 375, 390 e 768 px · menu, gravação, cancelar, pesquisa e Escape. Sem exceções JavaScript.');
} finally {
  await browser.close();
  await Promise.all([new Promise(ok => server.close(ok)), new Promise(ok => provider.close(ok))]);
  await app.db.close();
  fs.rmSync(dir, {
    recursive: true,
    force: true
  });
}
