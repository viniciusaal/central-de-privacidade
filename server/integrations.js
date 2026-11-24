import { createHash, randomBytes } from 'node:crypto';
import { createRequire } from 'node:module';
const require = createRequire(import.meta.url);
import { check } from './domain.js';
import { hash } from './store.js';

export function googleProvider(env) {
  const { GOOGLE_CLIENT_ID: clientId, GOOGLE_CLIENT_SECRET: clientSecret, GOOGLE_REDIRECT_URI: redirectUri } = env;
  if (!clientId && !clientSecret && !redirectUri) return null;
  if (!clientId || !clientSecret || !redirectUri) throw Error('Preencha GOOGLE_CLIENT_ID, GOOGLE_CLIENT_SECRET e GOOGLE_REDIRECT_URI.');
  const redirect = new URL(redirectUri);
  const local = ['localhost', '127.0.0.1', '[::1]'].includes(redirect.hostname);
  if ((redirect.protocol !== 'https:' && !(local && redirect.protocol === 'http:')) ||
      redirect.pathname !== '/api/auth/google/callback' || redirect.search || redirect.hash || redirect.username || redirect.password) {
    throw Error('GOOGLE_REDIRECT_URI precisa apontar para /api/auth/google/callback nesta instalação.');
  }
  const { OAuth2Client } = require('google-auth-library');
  const client = new OAuth2Client({ clientId, clientSecret, redirectUri, transporterOptions: { timeout: 10000 } });
  return {
    authorize({ state, nonce, verifier }) {
      const challenge = createHash('sha256').update(verifier).digest('base64url');
      const url = new URL(client.generateAuthUrl({
        scope: ['openid', 'email'],
        prompt: 'select_account',
        state,
        code_challenge: challenge,
        code_challenge_method: 'S256'
      }));
      url.searchParams.set('nonce', nonce);
      return url.href;
    },
    async identity({ code, nonce, verifier }) {
      const { tokens } = await client.getToken({ code, codeVerifier: verifier });
      if (!tokens.id_token) return null;
      const ticket = await client.verifyIdToken({ idToken: tokens.id_token, audience: clientId });
      const claims = ticket.getPayload();
      return claims?.email_verified === true && claims.nonce === nonce && typeof claims.sub === 'string' && claims.sub ? claims.sub : null;
    }
  };
}

export function resetMailer(env, tlsOptions) {
  const { SMTP_HOST: host, SMTP_PORT, SMTP_SECURE, SMTP_USER: user, SMTP_PASS: pass, SMTP_FROM: from } = env;
  if (!host && !SMTP_PORT && !SMTP_SECURE && !user && !pass && !from) return null;
  const port = Number(SMTP_PORT || 587);
  const secure = SMTP_SECURE === undefined || SMTP_SECURE === '' ? port === 465 : SMTP_SECURE === 'true';
  if (!host || !from || !Number.isInteger(port) || port < 1 || port > 65535 ||
      (SMTP_SECURE && !['true', 'false'].includes(SMTP_SECURE)) || Boolean(user) !== Boolean(pass)) {
    throw Error('Confira SMTP_HOST, SMTP_PORT, SMTP_SECURE, SMTP_FROM e o par SMTP_USER/SMTP_PASS.');
  }
  const nodemailer = require('nodemailer');
  const transport = nodemailer.createTransport({
    host, port, secure,
    requireTLS: !secure,
    auth: user ? { user, pass } : undefined,
    tls: tlsOptions,
    connectionTimeout: 10000,
    greetingTimeout: 10000,
    socketTimeout: 15000,
    disableFileAccess: true,
    disableUrlAccess: true
  });
  return (email, code) => transport.sendMail({
    from, to: { address: email, name: '' },
    subject: 'Central de Privacidade – Código para redefinir sua senha',
    text: 'Seu código de recuperação da Central de Privacidade é:\n\n' + code +
      '\n\nUse-o em até 15 minutos. Se você não solicitou a troca de senha, ignore este e-mail.'
  });
}

export const googleCookie = (value, secure, age) =>
  'central_google=' + value + '; Path=/api/auth/google; HttpOnly; SameSite=Lax; Max-Age=' + age + (secure ? '; Secure' : '');

export async function startGoogle(q, google, sessionKey, headers, secure) {
  check(google, 503, 'Login com Google indisponível nesta instalação.');
  const state = randomBytes(32).toString('hex');
  const browser = randomBytes(32).toString('hex');
  const nonce = randomBytes(32).toString('hex');
  const verifier = randomBytes(48).toString('base64url');
  const now = Date.now();
  await q('DELETE FROM google_flows WHERE expires<=?', [now]);
  await q('INSERT INTO google_flows VALUES(?,?,?,?,?)', [hash(state), hash(browser), sessionKey, JSON.stringify({ nonce, verifier }), now + 600000]);
  headers['Set-Cookie'] = googleCookie(browser, secure, 600);
  return google.authorize({ state, nonce, verifier });
}
