import { randomBytes, randomUUID } from 'node:crypto';
import { hash, password, matches } from './store.js';
import { check, audit } from './domain.js';
import { roles } from '../web/schema.js';
const dummy = password(randomBytes(24).toString('hex'));
export function emailValue(body) {
  check(typeof body.email === 'string', 422, 'Informe um e-mail válido.', 'email');
  const email = body.email.trim().toLowerCase();
  check(email.length <= 254 && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email), 422, 'Informe um e-mail válido.', 'email');
  return email;
}
function newPassword(body) {
  check(typeof body.password === 'string' && body.password.length >= 10 && body.password.length <= 128, 422, 'Use uma senha com 10 a 128 caracteres.', 'password');
  check(body.confirm === body.password, 422, 'A confirmação precisa coincidir com a senha.', 'confirm');
  return password(body.password);
}
export async function addUser(q, sec, body, role, { pendingApproval = false } = {}) {
  const email = emailValue(body);
  check(typeof body.name === 'string', 422, 'Informe seu nome.', 'name');
  const name = body.name.trim();
  check(name.length >= 3 && name.length <= 160, 422, 'Informe um nome de 3 a 160 caracteres.', 'name');
  check(Object.hasOwn(roles, role), 422, 'Perfil inválido.');
  const pass = newPassword(body),
    key = sec.email(email);
  const id = randomUUID();
  const [created] = await q(`
    INSERT INTO users (id,email_key,identity,password,role,enabled,pending_approval)
    VALUES(?,?,?,?,?,?,?)
    ON CONFLICT(email_key) DO NOTHING RETURNING id
  `, [id, key, sec.seal({ email, name }), pass, role, Number(!pendingApproval), Number(pendingApproval)]);
  if (!created && pendingApproval) return null;
  check(created, 409, 'E-mail já cadastrado. Entre com sua conta.');
  return {
    id,
    name,
    role
  };
}
export async function session(q, sec, token) {
  return sessionByKey(q, sec, hash(token));
}
export async function sessionByKey(q, sec, key) {
  const u = (await q('SELECT u.* FROM sessions s JOIN users u ON u.id=s.actor WHERE s.token=? AND s.expires>? AND u.enabled=1', [key, Date.now()]))[0];
  return u && {
    id: u.id,
    role: u.role,
    ...sec.open(u.identity)
  };
}
export async function auth({
  q,
  sec,
  user,
  token,
  body,
  path,
  method,
  headers,
  secure
}) {
  if (path === 'auth/me' && method === 'GET') {
    check(user, 401, 'Entre para continuar.');
    return user;
  }
  check(method === 'POST', 404, 'Rota inexistente.');
  if (path === 'auth/register') {
    const account = await addUser(q, sec, body, 'viewer');
    await audit(q, account, 'auth.register', account.id);
    await openSession(q, account, token, headers, secure, 'auth.login');
    return { id: account.id };
  }
  if (path === 'auth/login') {
    const row = await checkPassword(q, sec, emailValue(body), body.password);
    await openSession(q, row, token, headers, secure, 'auth.login');
    return { id: row.id };
  }
  if (path === 'auth/logout') {
    await q('DELETE FROM sessions WHERE token=?', [hash(token)]);
    headers['Set-Cookie'] = 'central=; Path=/; HttpOnly; SameSite=Strict; Max-Age=0' + (secure ? '; Secure' : '');
    return {};
  }
  if (path === 'auth/reset') {
    check(typeof body.code === 'string' && /^[\w-]{32}$/.test(body.code.trim()), 422, 'Código inválido ou expirado.', 'code');
    const key = hash(body.code.trim()),
      r = (await q('SELECT r.* FROM resets r JOIN users u ON u.id=r.actor WHERE r.token=? AND r.expires>? AND u.enabled=1', [key, Date.now()]))[0];
    check(r, 422, 'Código inválido ou expirado.', 'code');
    await q('UPDATE users SET password=? WHERE id=?', [newPassword(body), r.actor]);
    await q('DELETE FROM resets WHERE actor=?', [r.actor]);
    await q('DELETE FROM sessions WHERE actor=?', [r.actor]);
    await audit(q, {
      id: r.actor
    }, 'auth.reset', r.actor);
    return {};
  }
  check(false, 404, 'Rota inexistente.');
}
export async function checkPassword(q, sec, email, input) {
  check(typeof input === 'string' && input.length > 0 && input.length <= 128, 422, 'Informe a senha.', 'password');
  const [row] = await q('SELECT * FROM users WHERE email_key=?', [sec.email(email)]);
  check(matches(input, row?.password || dummy) && row?.enabled === 1, 401, 'E-mail ou senha incorretos.', 'password');
  return row;
}

export async function openSession(q, row, token, headers, secure, action) {
  const value = randomBytes(32).toString('hex');
  await q('DELETE FROM sessions WHERE token=? OR expires<=?', [hash(token), Date.now()]);
  await q('INSERT INTO sessions VALUES(?,?,?)', [hash(value), row.id, Date.now() + 8 * 3600000]);
  headers['Set-Cookie'] = 'central=' + value + '; Path=/; HttpOnly; SameSite=Strict; Max-Age=28800' + (secure ? '; Secure' : '');
  await audit(q, row, action, row.id);
}

export async function requestReset(q, sec, email) {
  const emailKey = sec.email(email);
  const now = Date.now();
  await q('DELETE FROM reset_request_limits WHERE window_end<=?', [now]);
  const [accepted] = await q(`
    INSERT INTO reset_request_limits VALUES(?,?,?,1)
    ON CONFLICT(email_key) DO UPDATE SET
      last_request=excluded.last_request, requests=reset_request_limits.requests+1
    WHERE reset_request_limits.last_request<=? AND reset_request_limits.requests<5
    RETURNING email_key
  `, [emailKey, now, now + 3600000, now - 60000]);
  if (!accepted) return null;
  const [row] = await q('SELECT id,identity FROM users WHERE email_key=? AND enabled=1', [emailKey]);
  if (!row) return null;
  return { email: sec.open(row.identity).email, code: await issueCode(q, row.id) };
}

export async function issueReset(q, sec, email) {
  const [row] = await q('SELECT id FROM users WHERE email_key=? AND enabled=1', [sec.email(emailValue({ email }))]);
  check(row, 404, 'Conta não encontrada.');
  return issueCode(q, row.id);
}

async function issueCode(q, actor) {
  const code = randomBytes(24).toString('base64url');
  await q('DELETE FROM resets WHERE actor=? OR expires<=?', [actor, Date.now()]);
  await q('INSERT INTO resets VALUES(?,?,?)', [hash(code), actor, Date.now() + 900000]);
  await audit(q, null, 'auth.reset-issued', actor);
  return code;
}
