// PM03 · regressão da terceira rodada.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { fileURLToPath } from 'node:url';
import path from 'node:path';
import { allowed } from '../web/schema.js';
const here=path.dirname(fileURLToPath(import.meta.url));
const read=file=>fs.readFileSync(path.join(here,'..',file),'utf8');

test('PM03 · um seletor de tema na sidebar e nenhum footer residual',()=>{
 const ui=read('web/ui.js');
 assert.match(ui,/class="pi-rail-footer">\$\{themeButtons\}/);
 assert.doesNotMatch(ui,/class="se-topbar-user">\$\{themeButtons\}/);
 assert.doesNotMatch(ui,/<footer class="se-app-footer">/);
 assert.doesNotMatch(ui,/PI · Governança de dados/);
 assert.doesNotMatch(ui,/Informações protegidas por perfil de acesso/);
});

test('PM03 · acesso do apresentador exige papel admin real, cadastro público nasce ativo',()=>{
 const auth=read('server/auth.js'), app=read('server/app.js'), ui=read('web/ui.js');
 assert.match(auth, /addUser\(q, sec, body, 'viewer'\)/);
 assert.match(app,/user\.role === 'admin'/);
 assert.match(app,/admin\.role\./);
 assert.match(ui,/data-current-role/);
 for (const key of ['ropa','consents','requests','incidents','reports']) {
  assert.equal(allowed('admin',key,'create'),true);
  assert.equal(allowed('viewer',key,'create'),true);
 }
});

test('PM03 · tema claro inicial e preferências persistidas por conta',()=>{
 const init=read('web/theme-init.js'),ui=read('web/ui.js'),css=read('web/pi.css');
 assert.match(init,/['"]light['"]/);
 assert.match(ui,/api\('auth\/preferences',readPrefs\(\)\)/);
 assert.match(ui,/applyPrefs\(\)/);
 assert.match(css,/--pi-canvas:\s*#f4f3ee/i);
 assert.match(css,/\.pi-theme-switch button\s*\{\s*min-width:\s*44px/);
});

test('PM03 · cinco módulos e botões de criação permanecem ligados à autorização',()=>{
 const ui=read('web/ui.js');
 assert.match(ui,/const canCreate\s*=\s*allowed\(user\.role,\s*k,\s*'create'\)/);
 assert.match(ui,/allowed\(user\.role,\s*k,\s*'create'\)/);
 assert.match(ui,/api\('dashboard'\)/);
 assert.match(ui,/api\('auth\/me'\)/);
 assert.match(ui,/if \(error\.status === 409 && op !== 'register'\)/);
});
