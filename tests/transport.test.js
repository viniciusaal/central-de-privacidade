import { test } from 'node:test';
import assert from 'node:assert/strict';
import { spawn, execFileSync } from 'node:child_process';
import { once } from 'node:events';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import https from 'node:https';
test('QA-35/36 · TLS com certificado local, cookie seguro e logs mínimos', async t => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'tls-central-')),
    cert = path.join(dir, 'cert.pem'),
    key = path.join(dir, 'key.pem');
  t.after(() => fs.rmSync(dir, {
    recursive: true,
    force: true
  }));
  try {
    execFileSync('openssl', ['version']);
  } catch {
    t.skip('OpenSSL indisponível');
    return;
  }
  execFileSync('openssl', ['req', '-x509', '-newkey', 'rsa:2048', '-nodes', '-days', '1', '-subj', '/CN=localhost', '-addext', 'subjectAltName=IP:127.0.0.1', '-keyout', key, '-out', cert], {
    stdio: 'ignore'
  });
  const child = spawn(process.execPath, ['server/start.js'], {
    env: {
      ...process.env,
      HOST: '127.0.0.1',
      PORT: '0',
      DATA_DIR: dir,
      TLS_KEY: key,
      TLS_CERT: cert,
      DATABASE_URL: '',
      HTTP_ENGINE: '',
      WEB_BUILD: ''
    }
  });
  let logs = '';
  child.stderr.on('data', c => {
    logs += c;
  });
  child.stdout.on('data', c => {
    logs += c;
  });
  t.after(async () => {
    if (child.exitCode === null) {
      const done = once(child, 'exit');
      child.kill();
      await done;
    }
  });
  const [line] = await once(child.stdout, 'data'),
    port = String(line).match(/127.0.0.1:(\d+)/)[1];
  const [email, password] = fs.readFileSync(path.join(dir, 'primeiro-acesso.txt'), 'utf8').trim().split('\n');
  const result = await new Promise((ok, fail) => {
    const req = https.request({
      host: '127.0.0.1',
      port,
      path: '/api/auth/login',
      method: 'POST',
      ca: fs.readFileSync(cert),
      headers: {
        'Content-Type': 'application/json',
        'X-Central-Request': '1'
      }
    }, res => {
      res.resume();
      ok({
        status: res.statusCode,
        headers: res.headers,
        protocol: res.socket.getProtocol()
      });
    });
    req.on('error', fail);
    req.end(JSON.stringify({
      email,
      password
    }));
  });
  assert.equal(result.status, 200);
  assert.match(result.protocol, /TLSv1\.[23]/);
  const cookie = result.headers['set-cookie'][0];
  for (const s of ['Secure', 'HttpOnly', 'SameSite=Strict']) assert(cookie.includes(s));
  assert(!logs.includes(password) && !logs.includes(email) && !logs.includes(cookie.split(';')[0]));
});
