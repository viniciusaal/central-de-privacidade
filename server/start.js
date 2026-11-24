import fs from 'node:fs';
import path from 'node:path';
import http from 'node:http';
import https from 'node:https';
import { application } from './app.js';
import { googleProvider, resetMailer } from './integrations.js';
const dir = path.resolve(process.env.DATA_DIR || 'dados'),
  host = process.env.HOST || '127.0.0.1';
const directTLS = Boolean(process.env.TLS_CERT && process.env.TLS_KEY);
const proxyTLS = process.env.TRUST_HTTPS_PROXY === 'true';
const secure = directTLS || proxyTLS;
if (proxyTLS && (!process.env.INITIAL_ADMIN_PASSWORD || !process.env.INITIAL_ADMIN_EMAIL)) throw Error('Configure as credenciais administrativas iniciais para hospedagem.');
if (proxyTLS && !(process.env.DATABASE_URL && process.env.CENTRAL_KEYS_JSON) && !process.env.DATA_DIR) throw Error('Configure DATA_DIR persistente ou DATABASE_URL com CENTRAL_KEYS_JSON.');
if (!secure && (!['127.0.0.1', '::1', 'localhost'].includes(host) || process.env.NODE_ENV === 'production')) throw Error('Configure TLS_CERT e TLS_KEY para acesso externo ou produção.');
if (Boolean(process.env.TLS_CERT) !== Boolean(process.env.TLS_KEY)) throw Error('Informe certificado e chave TLS juntos.');
const app = await application({
  dir,
  url: process.env.DATABASE_URL,
  secure,
  built: process.env.WEB_BUILD === 'vite',
  google: googleProvider(process.env),
  sendReset: resetMailer(process.env),
  initialEmail: process.env.INITIAL_ADMIN_EMAIL,
  initialPassword: process.env.INITIAL_ADMIN_PASSWORD
});
let handler = app.handle;
if (process.env.HTTP_ENGINE === 'express') {
  const {
    default: express
  } = await import('express');
  const adapter = express();
  adapter.disable('x-powered-by');
  adapter.use(handler);
  handler = adapter;
}
const server = directTLS ? https.createServer({
  cert: fs.readFileSync(process.env.TLS_CERT),
  key: fs.readFileSync(process.env.TLS_KEY),
  minVersion: 'TLSv1.2'
}, handler) : http.createServer(handler);
server.listen(Number(process.env.PORT || 4173), host, () => console.log('Central disponível em ' + (directTLS ? 'https' : 'http') + '://' + host + ':' + server.address().port));
for (const signal of ['SIGTERM', 'SIGINT']) process.on(signal, () => server.close(async () => {
  await app.db.close();
  process.exit(0);
}));
