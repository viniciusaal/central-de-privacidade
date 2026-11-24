import {test} from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import http from 'node:http';
import {application} from '../server/app.js';
test('Estúdio: persistência, isolamento, validação e segurança do perfil',async t=>{
 const dir=fs.mkdtempSync(path.join(os.tmpdir(),'studio-'));const app=await application({dir});const server=http.createServer(app.handle);await new Promise(r=>server.listen(0,'127.0.0.1',r));t.after(async()=>{await new Promise(r=>server.close(r));await app.db.close();fs.rmSync(dir,{recursive:true,force:true});});
 const base=`http://127.0.0.1:${server.address().port}/api/`;
 async function req(p,cookie='',body,status=200){const r=await fetch(base+p,{method:body===undefined?'GET':'POST',headers:{cookie,'Content-Type':'application/json','X-Central-Request':'1'},body:body===undefined?undefined:JSON.stringify(body)});const data=await r.json();assert.equal(r.status,status,JSON.stringify(data));return {data,cookie:r.headers.get('set-cookie')?.split(';')[0]};}
 const pw='Senha-ficticia-123';const register=async n=>(await req('auth/register','',{name:'Pessoa '+n,email:n+'@example.org',password:pw,confirm:pw})).cookie;
 const a=await register('alpha'),b=await register('beta');const initial=(await req('auth/preferences',a)).data;const settings={...initial,palette:'violet',theme:'dark',density:'compact',font:'large',corners:'sharp'};
 await req('auth/preferences',a,settings);assert.deepEqual((await req('auth/preferences',a)).data,settings);assert.deepEqual((await req('auth/preferences',b)).data,initial);await req('auth/preferences',a,{...settings,palette:'invalid'},422);await req('auth/preferences','',undefined,401);
 await req('auth/profile',a,{name:'Novo nome',role:'admin'});const me=(await req('auth/me',a)).data;assert.equal(me.name,'Novo nome');assert.equal(me.role,'viewer');await req('auth/password',a,{current:'errada',password:'Nova-senha-123',confirm:'Nova-senha-123'},422);
 const extra=(await req('auth/login','',{email:'alpha@example.org',password:pw})).cookie;const changed=await req('auth/password',a,{current:pw,password:'Nova-senha-123',confirm:'Nova-senha-123'});await req('auth/me',extra,undefined,401);await req('auth/me',changed.cookie);await req('auth/login','',{email:'alpha@example.org',password:pw},401);assert.deepEqual((await req('auth/preferences',changed.cookie)).data,settings);
});
