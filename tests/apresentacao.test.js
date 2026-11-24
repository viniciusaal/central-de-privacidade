import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, readFileSync, rmSync, existsSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { spawnSync } from 'node:child_process';
import http from 'node:http';
import { application } from '../server/app.js';
import { modules, allowed } from '../web/schema.js';

const root=dirname(dirname(fileURLToPath(import.meta.url)));
const read=p=>readFileSync(join(root,p),'utf8');

test('Apresentação · inicialização isolada mantém credenciais, banco e papéis legítimos', async t => {
  const dir=mkdtempSync(join(tmpdir(),'pi-apresentacao-'));
  t.after(()=>rmSync(dir,{recursive:true,force:true}));
  const env={...process.env,DATA_DIR:dir};
  const prep=()=>spawnSync(process.execPath,[join(root,'scripts/preparar-apresentacao.mjs')],{cwd:root,env,encoding:'utf8',timeout:12000});
  const one=prep();
  assert.equal(one.status,0,one.stderr);
  assert(existsSync(join(dir,'central.sqlite')));
  assert(existsSync(join(dir,'keys.json')));
  const first=readFileSync(join(dir,'primeiro-acesso.txt'),'utf8');
  const two=prep();
  assert.equal(two.status,0,two.stderr);
  assert.equal(readFileSync(join(dir,'primeiro-acesso.txt'),'utf8'),first,'Relançar não altera a senha inicial');
  const [email,password]=first.trim().split('\n');
  const app=await application({dir});
  const server=http.createServer(app.handle);
  await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));
  t.after(async()=>{await new Promise(resolve=>server.close(resolve));await app.db.close();});
  const base='http://127.0.0.1:'+server.address().port+'/api/';
  const call=async(p,cookie,body)=>{
    const result=await fetch(base+p,{method:body===undefined?'GET':'POST',headers:{'X-Central-Request':'1','Content-Type':'application/json','Idempotency-Key':crypto.randomUUID(),...(cookie?{Cookie:cookie}:{})},body:body===undefined?undefined:JSON.stringify(body)});
    return {status:result.status,cookie:result.headers.get('set-cookie')?.split(';')[0],data:await result.json()};
  };
  const auth=await call('auth/login',null,{email,password});
  assert.equal(auth.status,200);
  const me=await call('auth/me',auth.cookie);
  assert.equal(me.data.role,'admin');
  for(const kind of Object.keys(modules)){
    assert.equal(allowed(me.data.role,kind,'create'),true);
    assert.equal((await call(kind,auth.cookie)).status,200,kind+' must open to admin');
  }
  assert.deepEqual(Object.keys((await call('dashboard',auth.cookie)).data.counts).sort(),Object.keys(modules).sort());
  const viewer=await call('admin/users',auth.cookie,{name:'Pessoa de teste',email:'pessoa@example.org',password:'teste12345678',confirm:'teste12345678',role:'viewer'});
  assert.equal(viewer.status,200);
  const viewLogin=await call('auth/login',null,{email:'pessoa@example.org',password:'teste12345678'});
  assert.equal((await call('auth/me',viewLogin.cookie)).data.role,'viewer');
  assert.equal((await call('incidents',viewLogin.cookie)).status,200);
  assert.equal((await call('admin/users',viewLogin.cookie)).status,403);
  assert.equal((await call('incidents')).status,401);
});

test('Apresentação · cadeados orientam troca de conta sem abrir a API',()=>{
 const ui=read('web/ui.js'),css=read('web/pi.css'),windows=read('Apresentar-Windows.cmd');
 assert.match(ui,/href="#access\/\$\{esc\(k\)\}"/);
 assert.match(ui,/Acesso e permissões|ACESSO E PERMISSÕES/);
 assert.match(ui,/data-switch-account/);
 assert.match(ui,/await api\('auth\/logout', \{\}\)/);
 assert.match(ui,/\$\{folder\}\/primeiro-acesso\.txt/);
 assert.match(css,/\.pi-access-panel/);
 assert.match(windows,/PORT=4174/);
 assert.match(windows,/dados-apresentacao/);
 assert.doesNotMatch(read('server/auth.js'),/addUser\(q, sec, body, 'admin'\)/);
});
