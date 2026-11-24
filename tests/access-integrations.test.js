import { test } from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { mkdtempSync, readFileSync, rmSync } from 'node:fs';
import http from 'node:http';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { setTimeout as delay } from 'node:timers/promises';
import { SMTPServer } from 'smtp-server';
import { application } from '../server/app.js';
import { issueReset } from '../server/auth.js';
import { googleProvider, resetMailer } from '../server/integrations.js';

const email = 'admin@example.org';
const initialPassword = 'Senha-fixture-central-24!';

async function fixture(t, options = {}) {
  const dir = mkdtempSync(join(tmpdir(), 'central-access-'));
  const app = await application({ dir, initialEmail: email, initialPassword, ...options });
  const server = http.createServer(app.handle);
  await new Promise(resolve => server.listen(0, '127.0.0.1', resolve));
  t.after(async () => {
    await new Promise(resolve => server.close(resolve));
    await app.db.close();
    rmSync(dir, { recursive: true, force: true });
  });
  const base = 'http://127.0.0.1:' + server.address().port;
  async function call(route, { cookie = '', body, status = 200 } = {}) {
    const res = await fetch(base + '/api/' + route, {
      method: body === undefined ? 'GET' : 'POST',
      redirect: 'manual',
      headers: { Cookie: cookie, 'X-Central-Request': '1', 'Content-Type': 'application/json' },
      body: body === undefined ? undefined : JSON.stringify(body)
    });
    const data = status === 303 ? null : await res.json();
    assert.equal(res.status, status, route + ' ' + (data?.error || ''));
    return {
      data,
      location: res.headers.get('location'),
      cookies: res.headers.getSetCookie().map(value => value.split(';')[0])
    };
  }
  return { app, call };
}

test('Google OAuth oferece OpenID com PKCE, state e nonce', () => {
  const google = googleProvider({
    GOOGLE_CLIENT_ID: 'fixture.apps.googleusercontent.com',
    GOOGLE_CLIENT_SECRET: 'fixture',
    GOOGLE_REDIRECT_URI: 'http://127.0.0.1:4173/api/auth/google/callback'
  });
  const url = new URL(google.authorize({ state: 'state-fixture', nonce: 'nonce-fixture', verifier: 'verifier-fixture' }));
  assert.equal(url.origin, 'https://accounts.google.com');
  assert.equal(url.searchParams.get('scope'), 'openid email');
  assert.equal(url.searchParams.get('code_challenge_method'), 'S256');
  assert.notEqual(url.searchParams.get('code_challenge'), 'verifier-fixture');
  assert.equal(url.searchParams.get('state'), 'state-fixture');
  assert.equal(url.searchParams.get('nonce'), 'nonce-fixture');
});

test('Vínculo Google exige sessão e senha, rejeita estado inválido/reuso e preserva perfis', async t => {
  const flows = new Map();
  const google = {
    authorize(flow) {
      flows.set(flow.state, flow);
      return 'https://accounts.google.com/?state=' + flow.state;
    },
    async identity({ code, nonce, verifier }) {
      const flow = flows.get(code);
      return flow?.nonce === nonce && flow?.verifier === verifier ? 'google-fixture-subject' : null;
    }
  };
  const { app, call } = await fixture(t, { google });
  const start = () => call('auth/google/start', { status: 303 });
  const finish = (flow, cookie = flow.cookies[0], code, state) => {
    const expected = new URL(flow.location || flow.data.url).searchParams.get('state');
    return call('auth/google/callback?' + new URLSearchParams({ code: code ?? expected, state: state ?? expected }), { cookie, status: 303 });
  };

  const options = await call('auth/options');
  assert.deepEqual(options.data, { google: true, resetEmail: false });
  await call('auth/google/link', { body: {}, status: 401 });
  assert.equal((await finish(await start())).location, '/#login?google=restricted');
  const attempt = await start();
  assert.equal((await finish(attempt, '')).location, '/#login?google=failed');
  assert.equal((await finish(attempt, attempt.cookies[0], 'bad')).location, '/#login?google=failed');
  assert.equal((await finish(attempt)).location, '/#login?google=failed');
  const expired = await start();
  await app.db.tx(q => q('UPDATE google_flows SET expires=0'));
  assert.equal((await finish(expired)).location, '/#login?google=failed');

  const admin = (await call('auth/login', { body: { email, password: initialPassword } })).cookies[0];
  const viewerEmail = 'consulta@example.org';
  const viewerAccount = (await call('admin/users', {
    cookie: admin, body: { email: viewerEmail, name: 'Consulta teste', password: initialPassword, confirm: initialPassword, role: 'viewer' }
  })).data;
  const loginViewer = async () =>
    (await call('auth/login', { body: { email: viewerEmail, password: initialPassword } })).cookies[0];
  let viewer = await loginViewer();
  await call('auth/google/link', { cookie: viewer, body: { password: 'incorreta' }, status: 422 });
  const link = cookie => call('auth/google/link', { cookie, body: { password: initialPassword } });
  const stale = await link(viewer);
  await call('auth/logout', { cookie: viewer, body: {} });
  assert.equal((await finish(stale)).location, '/#login?google=failed');
  viewer = await loginViewer();
  const linking = await link(viewer);
  const pending = await finish(linking);
  assert.equal(pending.location, '/#account?google=confirm');
  assert.equal((await call('auth/google/status', { cookie: viewer })).data.linked, false);
  const confirm = (session, flow, status = 200) => call('auth/google/confirm', {
    cookie: [session, flow.cookies[0]].filter(Boolean).join('; '), body: {}, status
  });
  await confirm(admin, pending, 422);
  await confirm(viewer, { cookies: [] }, 422);
  assert.equal((await confirm(viewer, pending)).data.linked, true);
  await confirm(viewer, pending, 422);
  assert.equal((await finish(linking)).location, '/#login?google=failed');
  assert.equal((await confirm(admin, await finish(await link(admin)))).data.linked, false);
  const access = await finish(await start());
  assert.equal(access.location, '/#dashboard');
  const session = access.cookies.find(value => value.startsWith('central='));
  assert.equal((await call('auth/me', { cookie: session })).data.role, 'viewer');
  await call('admin/users', { cookie: session, status: 403 });

  const accessRoute = 'admin/users/' + viewerAccount.id + '/access';
  await call(accessRoute, { cookie: session, body: { enabled: false }, status: 403 });
  const oldReset = await app.db.tx(q => issueReset(q, app.sec, viewerEmail));
  await call(accessRoute, { cookie: admin, body: { enabled: false } });
  await call('auth/me', { cookie: session, status: 401 });
  await call('auth/login', { body: { email: viewerEmail, password: initialPassword }, status: 401 });
  assert.equal((await finish(await start())).location, '/#login?google=restricted');
  await call(accessRoute, { cookie: admin, body: { enabled: true } });
  await call('auth/reset', { body: { code: oldReset, password: initialPassword, confirm: initialPassword }, status: 422 });
  await call('auth/me', { cookie: session, status: 401 });
  const restored = (await finish(await start())).cookies.find(value => value.startsWith('central='));
  await call('auth/google/unlink', { cookie: restored, body: { password: 'incorreta' }, status: 422 });
  await call('auth/google/unlink', { cookie: restored, body: { password: initialPassword } });
  await call('auth/me', { cookie: restored, status: 401 });
  assert.equal((await finish(await start())).location, '/#login?google=restricted');
});

test('Recuperação entrega código via SMTP autenticado com STARTTLS e encerra sessões', async t => {
  const dir = mkdtempSync(join(tmpdir(), 'central-smtp-'));
  t.after(() => rmSync(dir, { recursive: true, force: true }));
  try {
    execFileSync('openssl', ['version']);
  } catch {
    t.skip('OpenSSL indisponível');
    return;
  }
  execFileSync('openssl', ['req', '-x509', '-newkey', 'rsa:2048', '-nodes', '-days', '1',
    '-subj', '/CN=localhost', '-addext', 'subjectAltName=IP:127.0.0.1',
    '-keyout', join(dir, 'key.pem'), '-out', join(dir, 'cert.pem')], { stdio: 'ignore' });
  const cert = readFileSync(join(dir, 'cert.pem'));
  const received = [];
  const smtp = new SMTPServer({
    cert, key: readFileSync(join(dir, 'key.pem')),
    onAuth(auth, session, callback) {
      assert(session.secure, 'A autenticação deve ocorrer depois do STARTTLS');
      assert.equal(auth.username, 'smtp-test');
      assert.equal(auth.password, 'smtp-password');
      callback(null, { user: auth.username });
    },
    onData(stream, session, callback) {
      let message = '';
      stream.setEncoding('utf8').on('data', chunk => { message += chunk; });
      stream.on('end', () => {
        received.push({ message, to: session.envelope.rcptTo[0].address, secure: session.secure });
        callback(null);
      });
    }
  });
  await new Promise(resolve => smtp.listen(0, '127.0.0.1', resolve));
  t.after(() => new Promise(resolve => smtp.close(resolve)));
  const sendReset = resetMailer({
    SMTP_HOST: '127.0.0.1', SMTP_PORT: String(smtp.server.address().port), SMTP_SECURE: 'false',
    SMTP_USER: 'smtp-test', SMTP_PASS: 'smtp-password', SMTP_FROM: 'central@example.org'
  }, { ca: cert, servername: 'localhost' });
  const { app, call } = await fixture(t, { sendReset });
  const request = email => call('auth/reset-request', { body: { email } });
  const prior = (await call('auth/login', { body: { email, password: initialPassword } })).cookies[0];
  const [known, unknown, duplicate] = await Promise.all([request(email), request('unknown@example.org'), request(email)]);
  assert.deepEqual(known.data, {});
  assert.deepEqual(known.data, unknown.data);
  assert.deepEqual(known.data, duplicate.data);
  async function codeFromDelivery(index) {
    for (let i = 0; i < 150 && !received[index]; i++) await delay(20);
    assert.equal(received.length, index + 1);
    assert.equal(received[index].to, email);
    assert.equal(received[index].secure, true);
    const code = received[index].message.match(/^([\w-]{32})\r?$/m)?.[1];
    assert.ok(code);
    return code;
  }
  const expired = await codeFromDelivery(0);
  await app.db.tx(q => q('UPDATE resets SET expires=0'));
  const password = 'Senha-alterada-central-25!';
  const reset = (code, status = 200) => call('auth/reset', { body: { code, password, confirm: password }, status });
  await reset(expired, 422);
  await app.db.tx(q => q('UPDATE reset_request_limits SET last_request=0'));
  await request(email);
  const code = await codeFromDelivery(1);
  assert.notEqual(code, expired);
  await reset('A'.repeat(32), 422);
  await reset(code);
  await reset(code, 422);
  await call('auth/me', { cookie: prior, status: 401 });
  await call('auth/login', { body: { email, password: initialPassword }, status: 401 });
  const admin = (await call('auth/login', { body: { email, password } })).cookies[0];
  const currentAdmin = (await call('auth/me', { cookie: admin })).data;
  await call('admin/users/' + currentAdmin.id + '/access', { cookie: admin, body: { enabled: false }, status: 409 });

  await app.db.tx(q => q('UPDATE reset_request_limits SET last_request=0, requests=5'));
  assert.deepEqual((await request(email)).data, {});
  assert.deepEqual((await request('unknown@example.org')).data, {});
  assert.equal(await app.db.tx(q => q('SELECT count(*) AS total FROM resets')).then(rows => rows[0].total), 0);
});
