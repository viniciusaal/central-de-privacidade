import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { randomBytes } from 'node:crypto';
import { security, database, hash, password } from './store.js';
import { check, domain, audit } from './domain.js';
import { auth, session, addUser, emailValue, checkPassword, openSession, requestReset } from './auth.js';
import { googleCookie, startGoogle } from './integrations.js';
import { modules, roles, allowed, recordTitle } from '../web/schema.js';
const root = fileURLToPath(new URL('../', import.meta.url));
export async function application({
  dir,
  url,
  secure = false,
  built = false,
  google = null,
  sendReset = null,
  initialEmail = 'admin@example.org',
  initialPassword
}) {
  const sec = security(dir),
    db = await database(dir, url),
    limits = new Map();
  await db.tx(async q => {
    const [existing] = await q('SELECT identity FROM users LIMIT 1');
    if (existing) {
      try {
        sec.open(existing.identity);
      } catch {
        throw Error('As chaves da instalação não correspondem ao banco. Restaure o conjunto correto.');
      }
      return;
    }
    const pw = initialPassword || randomBytes(18).toString('base64url'),
      email = emailValue({ email: initialEmail });
    const user = await addUser(q, sec, {
      name: 'Administrador PI',
      email,
      password: pw,
      confirm: pw
    }, 'admin');
    if (!initialPassword) fs.writeFileSync(path.join(dir, 'primeiro-acesso.txt'), email + '\n' + pw + '\n', {
      mode: 0o600
    });
    await audit(q, user, 'setup.admin', user.id);
  });
  function rate(address) {
    const now = Date.now();
    for (const [key, bucket] of limits) if (bucket.until <= now) limits.delete(key);
    const bucket = limits.get(address) || {
      count: 0,
      until: now + 60000
    };
    bucket.count++;
    limits.set(address, bucket);
    check(bucket.count <= 30, 429, 'Muitas tentativas. Aguarde um minuto.');
  }
  function googleBrowser(request) {
    return (request.headers.cookie || '').match(/(?:^|; *)central_google=([a-f0-9]{64})(?:;|$)/)?.[1];
  }
  async function dispatch(c) {
    const {
      q,
      user,
      path: p,
      method: m,
      body
    } = c;
    if (p === 'health' && m === 'GET') {
      await q('SELECT 1');
      return {
        status: 'ok'
      };
    }
    if (p === 'auth/options' && m === 'GET') return { google: Boolean(google), resetEmail: Boolean(sendReset) };
    if (p === 'auth/google/link' && m === 'POST') {
      check(user, 401, 'Entre com sua senha antes de vincular uma conta Google.');
      check(!(await q('SELECT actor FROM google_links WHERE actor=?', [user.id])).length, 409, 'Desvincule a conta Google atual antes de vincular outra.');
      await confirmPassword(q, user, body.password);
      return { url: await startGoogle(q, google, hash(c.token), c.headers, secure) };
    }
    if (p === 'auth/google/confirm' && m === 'POST') {
      check(user, 401, 'Entre novamente para continuar.');
      const browserKey = hash(c.googleBrowser || '');
      const sessionKey = hash(c.token);
      const [pending] = await q('SELECT subject_key FROM google_link_confirmations WHERE browser_key=? AND session_key=? AND expires>?', [
        browserKey, sessionKey, Date.now()
      ]);
      check(pending, 422, 'A confirmação expirou ou já foi usada. Inicie o vínculo novamente.');
      await q('DELETE FROM google_link_confirmations WHERE browser_key=?', [browserKey]);
      const [link] = await q('INSERT INTO google_links VALUES(?,?) ON CONFLICT DO NOTHING RETURNING actor', [user.id, pending.subject_key]);
      c.headers['Set-Cookie'] = googleCookie('', secure, 0);
      if (link) await audit(q, user, 'auth.google-link', user.id);
      return { linked: Boolean(link) };
    }
    if (p === 'auth/google/unlink' && m === 'POST') {
      check(user, 401, 'Entre novamente para continuar.');
      await confirmPassword(q, user, body.password);
      await q('DELETE FROM google_links WHERE actor=?', [user.id]);
      await revokeSessions(q, user.id);
      c.headers['Set-Cookie'] = 'central=; Path=/; HttpOnly; SameSite=Strict; Max-Age=0' + (secure ? '; Secure' : '');
      await audit(q, user, 'auth.google-unlink', user.id);
      return {};
    }
    if (p === 'auth/google/status' && m === 'GET') {
      check(user, 401, 'Entre novamente para continuar.');
      const [link] = await q('SELECT actor FROM google_links WHERE actor=?', [user.id]);
      return { available: Boolean(google), linked: Boolean(link) };
    }
    if (p === 'auth/reset-request' && m === 'POST') {
      check(sendReset, 503, 'Envio por e-mail indisponível. Solicite um código à administração.');
      return { resetMail: await requestReset(q, sec, emailValue(body)) };
    }
    if (p === 'auth/preferences') {
      check(user, 401, 'Entre para continuar.');
      const defaults = {theme:'light', motion:'auto', palette:'forest', density:'comfortable', font:'normal', corners:'soft'};
      const choices = {theme:['light','dark'], motion:['auto','reduce','full'], palette:['forest','ocean','violet','graphite'], density:['comfortable','compact'], font:['normal','large'], corners:['soft','sharp']};
      if (m === 'GET') {
        const [row] = await q('SELECT settings FROM preferences WHERE actor=?', [user.id]);
        return row ? {...defaults,...JSON.parse(row.settings)} : defaults;
      }
      check(m === 'POST' && Object.keys(body).length === Object.keys(defaults).length && Object.keys(defaults).every(k => choices[k].includes(body[k])), 422, 'Preferências inválidas.');
      await q('INSERT INTO preferences(actor,settings) VALUES(?,?) ON CONFLICT(actor) DO UPDATE SET settings=excluded.settings', [user.id,JSON.stringify(body)]);
      return body;
    }
    if (p === 'auth/profile' && m === 'POST') {
      check(user,401,'Entre para continuar.');
      check(typeof body.name === 'string' && body.name.trim().length >= 3 && body.name.trim().length <= 160,422,'Informe um nome de 3 a 160 caracteres.','name');
      await q('UPDATE users SET identity=? WHERE id=?',[sec.seal({name:body.name.trim(),email:user.email}),user.id]);
      await audit(q,user,'auth.profile',user.id);
      return {};
    }
    if (p === 'auth/password' && m === 'POST') {
      check(user,401,'Entre para continuar.');
      await confirmPassword(q,user,body.current);
      check(typeof body.password === 'string' && body.password.length >= 10 && body.password.length <= 128 && body.password === body.confirm,422,'Use 10 a 128 caracteres e confirme a nova senha.','password');
      await q('UPDATE users SET password=? WHERE id=?',[password(body.password),user.id]);
      await q('DELETE FROM resets WHERE actor=?',[user.id]);
      await revokeSessions(q,user.id);
      await openSession(q,user,c.token,c.headers,secure,'auth.password');
      return {};
    }
    if (p.startsWith('auth/')) return auth(c);
    check(user, 401, 'Sua sessão terminou. Entre novamente.');
    if (p === 'dashboard' && m === 'GET') {
      const readable = Object.keys(modules).filter(kind => allowed(user.role, kind));
      const counts = Object.fromEntries(readable.map(kind => [kind, 0]));
      const stages = Object.fromEntries(readable.map(kind => [kind, {}]));
      const clause = readable.map(() => '?').join(',');
      const scope = ' AND archived=0' + (user.role === 'viewer' ? ' AND actor=?' : '');
      const args = user.role === 'viewer' ? [...readable, user.id] : readable;
      if (!readable.length) return { counts, stages, recent: [] };
      const totals = await q('SELECT kind,status,COUNT(*) AS n FROM records WHERE kind IN (' + clause + ')' + scope + ' GROUP BY kind,status', args);
      for (const { kind, status, n } of totals) {
        stages[kind][status] = Number(n);
        counts[kind] += Number(n);
      }
      const rows = await q('SELECT id,kind,status,created,body FROM records WHERE kind IN (' + clause + ')' + scope + ' ORDER BY created DESC,id LIMIT 5', args);
      const recent = rows.map(({ id, kind, status, created, body }) => ({
        id, kind, status, created, title: recordTitle(kind, sec.open(body))
      }));
      return { counts, stages, recent };
    }
    if (p.startsWith('admin/')) {
      check(user.role === 'admin', 403, 'Apenas a administração pode gerenciar acessos.');
      if (p === 'admin/users' && m === 'GET') return {
        rows: (await q('SELECT id,identity,role,enabled,pending_approval FROM users ORDER BY pending_approval DESC,id')).map(u => ({
          id: u.id,
          ...sec.open(u.identity),
          role: u.role,
          enabled: u.enabled === 1,
          pendingApproval: u.pending_approval === 1
        }))
      };
      if (p === 'admin/users' && m === 'POST') {
        const u = await addUser(q, sec, body, body.role);
        await audit(q, user, 'admin.create', u.id);
        return u;
      }
      const access = p.match(/^admin\/users\/([\w-]+)\/access$/);
      if (access && m === 'POST') {
        const id = access[1];
        check(typeof body.enabled === 'boolean', 422, 'Informe o estado do acesso.');
        check(user.id !== id, 409, 'Seu próprio acesso deve ser mantido.');
        const [target] = await q('SELECT id,enabled,pending_approval FROM users WHERE id=?', [id]);
        check(target, 404, 'Conta inexistente.');
        if (Boolean(target.enabled) === body.enabled) return {};
        await q('UPDATE users SET enabled=?,pending_approval=0 WHERE id=?', [Number(body.enabled), id]);
        if (!body.enabled) {
          await revokeSessions(q, id);
          await q('DELETE FROM resets WHERE actor=?', [id]);
        }
        await audit(q, user, target.pending_approval === 1 ? 'admin.approve' : body.enabled ? 'admin.enable' : 'admin.disable', id);
        return {};
      }
      const match = p.match(/^admin\/users\/([\w-]+)\/role$/);
      if (match && m === 'POST') {
        check(user.id !== match[1], 409, 'Seu próprio perfil deve ser mantido.');
        check(Object.hasOwn(roles, body.role), 422, 'Perfil inválido.');
        check((await q('SELECT id FROM users WHERE id=?', [match[1]])).length, 404, 'Conta inexistente.');
        await q('UPDATE users SET role=? WHERE id=?', [body.role, match[1]]);
        await audit(q, user, 'admin.role.' + body.role, match[1]);
        return {};
      }
      if (p === 'admin/audit' && m === 'GET') return {
        rows: await q('SELECT action,target,moment FROM audit ORDER BY moment DESC LIMIT 100')
      };
      check(false, 404, 'Rota inexistente.');
    }
    const parts = p.split('/'),
      [kind, id, action] = parts;
    check(parts.length <= 3, 404, 'Rota inexistente.');
    const run = () => domain({
      ...c,
      kind,
      id,
      action
    });
    if (m !== 'POST' || action === 'export') return run();
    check(allowed(user.role, kind, action || 'create'), 403, 'Seu perfil não permite esta ação.');
    const nonce = c.nonce;
    check(typeof nonce === 'string' && /^[\w-]{12,80}$/.test(nonce), 422, 'Identificador de envio inválido.');
    const digest = hash(p + '\n' + JSON.stringify(body));
    const old = (await q('SELECT * FROM receipts WHERE actor=? AND nonce=?', [user.id, nonce]))[0];
    if (old) {
      check(old.digest === digest, 409, 'Este envio já foi utilizado.');
      return sec.open(old.result);
    }
    const result = await run();
    await q('INSERT INTO receipts VALUES(?,?,?,?)', [user.id, nonce, digest, sec.seal(result)]);
    return result;
  }
  async function confirmPassword(q, user, input) {
    try {
      await checkPassword(q, sec, user.email, input);
    } catch (error) {
      if (error.status === 401) check(false, 422, 'Senha atual incorreta.', 'password');
      throw error;
    }
  }
  async function revokeSessions(q, actor) {
    await q('DELETE FROM google_flows WHERE session_key IN (SELECT token FROM sessions WHERE actor=?)', [actor]);
    await q('DELETE FROM sessions WHERE actor=?', [actor]);
  }
  function redirect(res, headers, location) {
    res.writeHead(303, { ...headers, Location: location });
    res.end();
  }
  async function googleCallback(req, res, headers, params, token) {
    const state = params.get('state') || '';
    const browser = googleBrowser(req);
    const clear = googleCookie('', secure, 0);
    headers['Set-Cookie'] = clear;
    let flow;
    try {
      if (!google || !browser || !/^[a-f0-9]{64}$/.test(state)) return redirect(res, headers, '/#login?google=failed');
      flow = await db.tx(async q => {
        const [row] = await q('SELECT * FROM google_flows WHERE state_key=? AND browser_key=? AND expires>?', [hash(state), hash(browser), Date.now()]);
        if (row) await q('DELETE FROM google_flows WHERE state_key=?', [hash(state)]);
        return row;
      });
      const code = params.get('code');
      if (!flow || !code || code.length > 2048 || params.has('error')) throw Error('Retorno OAuth inválido.');
      const subject = await google.identity({ code, ...JSON.parse(flow.verifier) });
      if (!subject) throw Error('Identidade Google não validada.');
      const subjectKey = sec.email('google:' + subject);
      const destination = await db.tx(async q => {
        if (flow.session_key) {
          const now = Date.now();
          const [active] = await q('SELECT token FROM sessions WHERE token=? AND expires>?', [flow.session_key, now]);
          if (!active) return '/#login?google=failed';
          await q('DELETE FROM google_link_confirmations WHERE expires<=?', [now]);
          await q('INSERT INTO google_link_confirmations VALUES(?,?,?,?)', [hash(browser), flow.session_key, subjectKey, now + 120000]);
          headers['Set-Cookie'] = googleCookie(browser, secure, 120);
          return '/#account?google=confirm';
        }
        const [linked] = await q('SELECT u.id FROM google_links g JOIN users u ON u.id=g.actor WHERE g.subject_key=? AND u.enabled=1', [subjectKey]);
        if (!linked) return '/#login?google=restricted';
        await openSession(q, linked, token, headers, secure, 'auth.google-login');
        headers['Set-Cookie'] = [headers['Set-Cookie'], clear];
        return '/#dashboard';
      });
      return redirect(res, headers, destination);
    } catch {
      headers['Set-Cookie'] = clear;
      return redirect(res, headers, flow?.session_key ? '/#account?google=failed' : '/#login?google=failed');
    }
  }
  async function handle(req, res) {
    const headers = {
      'Cache-Control': 'no-store',
      'X-Content-Type-Options': 'nosniff',
      'Referrer-Policy': 'no-referrer',
      'Content-Security-Policy': "default-src 'self'; style-src 'self'; script-src 'self'; connect-src 'self'; frame-ancestors 'none'; base-uri 'none'; form-action 'self'"
    };
    headers['X-Frame-Options'] = 'DENY';
    headers['Permissions-Policy'] = 'camera=(), microphone=(), geolocation=()';
    if (secure) headers['Strict-Transport-Security'] = 'max-age=31536000';
    try {
      const url = new URL(req.url, 'http://localhost'),
        m = req.method;
      if (!url.pathname.startsWith('/api/')) {
        const file = url.pathname === '/' ? built ? 'dist/index.html' : 'web/index.html' : url.pathname.slice(1);
        const assets = /^assets\/[\w.-]+\.(js|css)$/.test(file);
        check(m === 'GET' && (['web/base.css', 'web/style.css', 'web/components.css', 'web/pi.css', 'web/theme-init.js', 'web/schema.js', 'web/icons.js', 'web/ui.js', 'web/index.html', 'dist/index.html'].includes(file) || assets), 404, 'Página inexistente.');
        const data = fs.readFileSync(path.join(root, assets ? 'dist' : '', file));
        res.writeHead(200, {
          ...headers,
          'Content-Type': {
            'js': 'text/javascript',
            'css': 'text/css',
            'html': 'text/html'
          }[file.split('.').pop()] + '; charset=utf-8'
        });
        return res.end(data);
      }
      const p = url.pathname.slice(5);
      const token = (req.headers.cookie || '').match(/(?:^|; *)central=([a-f0-9]{64})(?:;|$)/)?.[1] || '';
      if (m === 'GET' && p === 'auth/google/start') {
        rate(req.socket.remoteAddress + ':google');
        if (!google) return redirect(res, headers, '/#login?google=failed');
        const location = await db.tx(q => startGoogle(q, google, null, headers, secure));
        return redirect(res, headers, location);
      }
      if (m === 'GET' && p === 'auth/google/callback') {
        rate(req.socket.remoteAddress + ':google-callback');
        return await googleCallback(req, res, headers, url.searchParams, token);
      }
      let body = {};
      if (m !== 'GET') {
        check(m === 'POST', 405, 'Método inválido.');
        const origin = req.headers.origin;
        check(!origin || origin === (secure ? 'https://' : 'http://') + req.headers.host, 403, 'Origem não permitida.');
        check(req.headers['x-central-request'] === '1' && req.headers['content-type']?.split(';')[0] === 'application/json', 415, 'Envie JSON pela interface da aplicação.');
        let length = 0;
        const parts = [];
        for await (const chunk of req) {
          length += chunk.length;
          check(length <= 32000, 413, 'Formulário muito grande.');
          parts.push(chunk);
        }
        try {
          body = JSON.parse(Buffer.concat(parts).toString());
        } catch {
          check(false, 400, 'JSON inválido.');
        }
        check(body && typeof body === 'object' && !Array.isArray(body), 400, 'Formulário inválido.');
        if (['auth/login', 'auth/register', 'auth/reset', 'auth/reset-request', 'auth/google/link', 'auth/google/unlink', 'auth/google/confirm', 'auth/password'].includes(p)) rate(req.socket.remoteAddress + ':' + p);
      }
      const result = await db.tx(async q => dispatch({
        q,
        sec,
        user: token ? await session(q, sec, token) : null,
        token,
        googleBrowser: googleBrowser(req),
        method: m,
        body,
        path: p,
        params: url.searchParams,
        headers,
        secure,
        nonce: req.headers['idempotency-key']
      }));
      if (result.filename) {
        headers['Content-Disposition'] = 'attachment; filename="' + result.filename + '"';
      }
      res.writeHead(200, {
        ...headers,
        'Content-Type': 'application/json; charset=utf-8'
      });
      if (p === 'auth/reset-request') {
        res.end(JSON.stringify({}));
        if (result.resetMail) {
          const { email, code } = result.resetMail;
          setImmediate(() => Promise.resolve().then(() => sendReset(email, code)).catch(() => {
            console.error('Falha no envio SMTP da recuperação.');
          }));
        }
        return;
      }
      res.end(JSON.stringify(result.document ?? result));
    } catch (error) {
      delete headers['Set-Cookie'];
      res.writeHead(error.status || 503, {
        ...headers,
        'Content-Type': 'application/json; charset=utf-8'
      });
      res.end(JSON.stringify({
        error: error.status ? error.message : 'Serviço indisponível. Tente novamente.',
        field: error.field
      }));
    }
  }
  return {
    handle,
    db,
    sec
  };
}
