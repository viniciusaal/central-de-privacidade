/** Prepara uma instalação local e isolada. Sem modificação de papéis existentes. */
import path from 'node:path';
import fs from 'node:fs';
import { application } from '../server/app.js';
const dir = path.resolve(process.env.DATA_DIR || 'dados-apresentacao');
// Nunca sobrescrever dados nem credenciais preexistentes.
fs.mkdirSync(dir,{recursive:true,mode:0o700});
const app = await application({dir});
await app.db.close();
const first=path.join(dir,'primeiro-acesso.txt');
console.log('Instalação de apresentação preparada em: '+dir);
if (fs.existsSync(first)) console.log('As credenciais da conta Administrador estão em: '+first+' (abra privadamente).');
else console.log('A base já existe. Use a conta administrativa da apresentação; para recuperação consulte o README.');
