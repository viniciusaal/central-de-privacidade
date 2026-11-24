import fs from 'node:fs';
import path from 'node:path';
import { database, security } from './store.js';
import { issueReset } from './auth.js';

const dir = path.resolve(process.env.DATA_DIR || 'dados');
const url = process.env.DATABASE_URL;
const email = process.argv[2];

if (!email) {
  console.error('Informe o e-mail da conta: npm run recover -- admin@example.org');
  process.exitCode = 1;
} else if ((!process.env.CENTRAL_KEYS_JSON && !fs.existsSync(path.join(dir, 'keys.json'))) ||
    (!url && !fs.existsSync(path.join(dir, 'central.sqlite')))) {
  console.error('Base não encontrada em ' + dir + '. Abra o terminal na pasta da instalação usada ou confira DATA_DIR.');
  process.exitCode = 1;
} else {
  try {
    const sec = security(dir);
    const db = await database(dir, url);
    try {
      const code = await db.tx(q => issueReset(q, sec, email));
      console.log('Código de uso único (15 minutos): ' + code);
    } finally {
      await db.close();
    }
  } catch (error) {
    console.error(error.status === 404 ? 'Conta ativa não encontrada nessa instalação. Confira o e-mail e a base usada.'
      : error.status === 422 ? error.message : 'Não foi possível abrir a base de recuperação. Confira a instalação e suas chaves.');
    process.exitCode = 1;
  }
}
