import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, readFileSync, rmSync, readdirSync } from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import http from 'node:http';
import { randomUUID } from 'node:crypto';
import { application } from '../server/app.js';
import { issueReset } from '../server/auth.js';
import { fields } from '../web/schema.js';
test('Fluxos acadêmicos — API, banco e controle de acesso', async t => {
  const dir = mkdtempSync(path.join(os.tmpdir(), 'privacidade-'));
  let app, server, base, pgAdmin, pgUrl;
  if (process.env.TEST_DATABASE_URL) {
    const {
      Pool
    } = await import('pg');
    pgAdmin = new Pool({
      connectionString: process.env.TEST_DATABASE_URL
    });
    const schema = 'test_' + randomUUID().replaceAll('-', '');
    await pgAdmin.query('CREATE SCHEMA ' + schema);
    const url = new URL(process.env.TEST_DATABASE_URL);
    url.searchParams.set('options', '-c search_path=' + schema);
    pgUrl = url.toString();
    t.after(async () => {
      await pgAdmin.query('DROP SCHEMA ' + schema + ' CASCADE');
      await pgAdmin.end();
    });
  }
  async function boot() {
    app = await application({
      dir,
      url: pgUrl
    });
    server = http.createServer(app.handle);
    await new Promise(ok => server.listen(0, '127.0.0.1', ok));
    base = 'http://127.0.0.1:' + server.address().port + '/api/';
  }
  async function stop() {
    await new Promise(ok => server.close(ok));
    await app.db.close();
  }
  await boot();
  t.after(async () => {
    await stop();
    rmSync(dir, {
      recursive: true,
      force: true
    });
  });
  const [email, pw] = readFileSync(path.join(dir, 'primeiro-acesso.txt'), 'utf8').trim().split('\n');
  const pass = 'Apenas-ficticia-2026!';
  let admin, viewer, viewerId, rp, co, st, inc, re;
  async function request(p, actor, body, status = 200, nonce = randomUUID()) {
    const res = await fetch(base + p, {
      method: body === undefined ? 'GET' : 'POST',
      headers: {
        cookie: actor || '',
        'Content-Type': 'application/json',
        'X-Central-Request': '1',
        'Idempotency-Key': nonce
      },
      body: body === undefined ? undefined : JSON.stringify(body)
    });
    const data = await res.json();
    assert.equal(res.status, status, p + ' ' + (data.error || ''));
    return {
      data,
      cookie: res.headers.get('set-cookie')?.split(';')[0]
    };
  }
  const get = async (p, s = admin, status) => (await request(p, s, undefined, status)).data;
  const post = async (p, b, s = admin, status, nonce) => (await request(p, s, b, status, nonce)).data;
  const values = kind => Object.fromEntries(fields[kind].map(([k,, type]) => [k, Array.isArray(type) ? type[0] : type === 'date' ? '2025-01-01' : 'Referência fictícia ' + k]));
  async function step(kind, r, action, b) {
    return post(kind + '/' + r.id + '/' + action, {
      ...b,
      version: r.version
    });
  }
  await t.test('QA-03–08 · cadastro, sessão, credenciais e permissões', async () => {
    await get('dashboard', '', 401);
    await get('health', '');
    const bad = await request('auth/login', '', {
      email,
      password: 'incorreta'
    }, 401);
    assert(!bad.cookie);
    admin = (await request('auth/login', '', {
      email,
      password: pw
    })).cookie;
    assert(admin);
    const v = {
      name: 'Consulta fictícia',
      email: 'leitor@example.org',
      password: pass,
      confirm: pass,
      role: 'viewer'
    };
    await post('admin/users', v, '', 401);
    viewerId = (await post('admin/users', v)).id;
    await post('admin/users', {
      ...v,
      email: v.email.toUpperCase()
    }, admin, 409);
    await post('admin/users', {
      ...v,
      password: 'abc'
    }, admin, 422);
    viewer = (await request('auth/login', '', v)).cookie;
    assert.equal((await get('auth/me', viewer)).role, 'viewer');
    for (const kind of Object.keys(fields)) await get(kind, viewer);
    assert.deepEqual(Object.keys((await get('dashboard', viewer)).counts), Object.keys(fields));
    await get('admin/users', viewer, 403);
  });
  await t.test('Cadastro livre abre sessão Usuário e bloqueia escalada de privilégios', async () => {
    const body = { name: 'Cadastro fictício', email: 'novo@example.org', password: pass, confirm: pass };
    const first = await request('auth/register', '', { ...body, role: 'admin', enabled: false });
    assert(first.cookie);
    assert.equal((await get('auth/me', first.cookie)).role, 'viewer');
    const other = 'Senha-diferente!2026';
    await request('auth/register', '', { ...body, email: body.email.toUpperCase(), password: other, confirm: other }, 409);
    await request('auth/register', '', { ...body, email, password: other, confirm: other }, 409);
    assert((await request('auth/login', '', { email, password: pw })).cookie);
    const { rows } = await get('admin/users');
    const account = rows.find(row => row.email === body.email);
    assert.equal(rows.filter(row => row.email === body.email).length, 1);
    assert.equal(account.role, 'viewer');
    assert.equal(account.enabled, true);
    assert.equal(account.pendingApproval, false);
    await get('admin/users', first.cookie, 403);
    for (const kind of Object.keys(fields)) {
      const record = await post(kind, values(kind), first.cookie);
      assert.equal((await get(kind, first.cookie)).total, 1);
      assert.equal((await get(kind + '/' + record.id, first.cookie)).id, record.id);
      assert.equal((await get(kind, viewer)).total, 0);
      await get(kind + '/' + record.id, viewer, 404);
      await post(kind + '/' + record.id + '/delete', {version: 1}, viewer, 404);
      assert.equal((await get('dashboard', first.cookie)).counts[kind], 1);
      assert.equal((await get('dashboard', viewer)).counts[kind], 0);
      let version = 1;
      if (kind === 'ropa') {
        await post(kind + '/' + record.id + '/edit', {...values(kind), version}, viewer, 404);
        const updated = await post(kind + '/' + record.id + '/edit', {...values(kind), purpose: 'Minha finalidade revisada', version}, first.cookie);
        version = updated.version;
        assert.equal((await get(kind + '/' + record.id, first.cookie)).body.purpose, 'Minha finalidade revisada');
      }
      if (kind === 'reports') {
        await post(kind + '/' + record.id + '/export', {}, viewer, 404);
        const preview = await post(kind + '/' + record.id + '/preview', {version}, first.cookie);
        const approved = await post(kind + '/' + record.id + '/approve', {version: preview.version, review: 'Revisão fictícia'}, first.cookie);
        version = approved.version;
        assert.ok((await post(kind + '/' + record.id + '/export', {}, first.cookie)).linhas.length);
      }
      await post(kind + '/' + record.id + '/delete', {version: version + 1}, first.cookie, 409);
      await post(kind + '/' + record.id + '/delete', {version}, first.cookie);
      assert.equal((await get('dashboard', first.cookie)).counts[kind], 0);
      assert.ok((await app.db.tx(q => q('SELECT id FROM history WHERE record_id=?', [record.id]))).length);
      await get(kind + '/' + record.id, first.cookie, 404);
    }
    await request('auth/login', '', { ...body, password: other }, 401);
    assert((await request('auth/login', '', body)).cookie);
    const access = 'admin/users/' + account.id + '/access';
    await post(access, { enabled: false }, first.cookie, 403);
    await post(access, { enabled: false });
    await get('auth/me', first.cookie, 401);
    await request('auth/login', '', body, 401);
    await post(access, { enabled: true });
    assert((await request('auth/login', '', body)).cookie);
  });
  await t.test('QA-11–13/18 · RoPA, repetição segura, edição concorrente e paginação', async () => {
    await post('ropa', {
      ...values('ropa'),
      storage: ''
    }, admin, 422);
    const b = values('ropa'),
      nonce = randomUUID();
    const [a, c] = await Promise.all([post('ropa', b, admin, 200, nonce), post('ropa', b, admin, 200, nonce)]);
    assert.equal(a.id, c.id);
    rp = a;
    await post('ropa', {
      ...b,
      title: 'Outro'
    }, admin, 409, nonce);
    for (let i = 0; i < 29; i++) await post('ropa', {
      ...b,
      title: 'Inventário ' + i
    });
    assert.equal((await get('dashboard')).counts.ropa, 30);
    const first = await get('ropa?q=Invent%C3%A1rio'),
      second = await get('ropa?q=Invent%C3%A1rio&page=2');
    assert.equal(first.total, 29);
    assert.equal(new Set([...first.rows, ...second.rows].map(r => r.id)).size, 20);
    await step('ropa', rp, 'edit', {
      ...b,
      purpose: 'Finalidade revisada'
    });
    await post('ropa/' + rp.id + '/edit', {
      ...b,
      version: 1
    }, admin, 409);
    assert.equal((await get('ropa/' + rp.id)).body.purpose, 'Finalidade revisada');
  });
  await t.test('QA-14–16 · consentimento, histórico, conferência e revogação', async () => {
    await post('consents', {
      ...values('consents'),
      guardian: ''
    }, admin, 422);
    co = await post('consents', values('consents'));
    assert.equal(co.status, 'Pendente');
    co = await step('consents', co, 'verify', {
      proof: 'Conferência fictícia concluída'
    });
    co = await step('consents', co, 'revoke', {
      reason: 'Pedido fictício'
    });
    await step('consents', co, 'revoke', {
      reason: 'Pedido fictício'
    });
    assert.equal((await get('consents/' + co.id)).history.length, 3);
    co = await step('consents', co, 'renew', {
      term: '2',
      evidence: 'Comprovante fictício B',
      authorization: 'Autorização explícita do responsável documentada'
    });
    assert.equal((await get('consents/' + co.id)).history.at(-1).body.term, 'Referência fictícia term');
  });
  await t.test('QA-19–22 · três canais, legitimidade e resposta registrada', async () => {
    await post('requests', {
      ...values('requests'),
      contact: ''
    }, admin, 422);
    for (const channel of ['Presencial', 'Telefônico', 'Digital intermediado']) st = await post('requests', {
      ...values('requests'),
      channel
    });
    await post('requests/' + st.id + '/finish', {
      version: 1,
      returnRecord: 'Teste'
    }, admin, 409);
    await post('requests/' + st.id + '/triage', {
      version: 1,
      assigned: 'Equipe',
      legitimacy: ''
    }, admin, 422);
    st = await step('requests', st, 'triage', {
      assigned: 'Operador fictício',
      legitimacy: 'Aguardando conferência',
      identityStatus: 'Pendente'
    });
    await post('requests/' + st.id + '/reply', {
      version: st.version,
      response: 'Resposta'
    }, admin, 409);
    st = await step('requests', st, 'triage', {
      assigned: 'Operador fictício',
      legitimacy: 'Verificado no atendimento fictício',
      identityStatus: 'Confirmada'
    });
    st = await step('requests', st, 'reply', {
      response: 'Correção registrada para demonstração.'
    });
    st = await step('requests', st, 'finish', {
      returnRecord: 'Retorno presencial registrado'
    });
    assert.equal((await get('requests/' + st.id)).history.length, 5);
  });
  await t.test('QA-23–25 · incidente, medidas cumulativas e decisão interna', async () => {
    inc = await post('incidents', {
      ...values('incidents'),
      occurred: ''
    });
    assert.equal(inc.body.severity, 'Não apurada');
    for (let i = 1; i <= 2; i++) inc = await step('incidents', inc, 'investigate', {
      assessment: 'Avaliação ' + i,
      measure: 'Medida ' + i
    });
    inc = await step('incidents', inc, 'decide', {
      decision: 'Comunicar titulares',
      grounds: 'Justificativa fictícia'
    });
    inc = await step('incidents', inc, 'close', {
      result: 'Apuração encerrada'
    });
    const h = (await get('incidents/' + inc.id)).history;
    assert.equal(h.length, 5);
    assert.equal(h[3].body.measure, 'Medida 1');
  });
  await t.test('QA-26–29 · duas técnicas, fonte permitida e exportação revisada', async () => {
    await post('reports', {
      ...values('reports'),
      dimension: 'Nome'
    }, admin, 422);
    for (const technique of ['Pseudonimização', 'Agregação']) {
      re = await post('reports', {
        ...values('reports'),
        technique
      });
      re = await step('reports', re, 'preview', {});
      await post('reports/' + re.id + '/export', {}, admin, 409);
      const rows = (await get('reports/' + re.id)).body.rows;
      assert(!JSON.stringify(rows).includes('FICT-'));
      if (technique === 'Agregação') assert.equal(rows.reduce((s, r) => s + r.total, 0), 12);
      re = await step('reports', re, 'approve', {
        review: 'Grupos e finalidade conferidos em base sintética.'
      });
      const doc = await post('reports/' + re.id + '/export', {});
      assert.deepEqual(doc.linhas, rows);
      if (technique === 'Agregação' && process.env.EXPORT_EXAMPLE) {
        const {
          writeFileSync
        } = await import('node:fs');
        writeFileSync(process.env.EXPORT_EXAMPLE, JSON.stringify(doc, null, 2));
      }
      await post('reports/' + re.id + '/export', {}, viewer, 404);
    }
  });
  await t.test('Painel usa etapas reais e isola registros do perfil Usuário', async () => {
    const pending = await post('requests', values('requests'));
    const overview = await get('dashboard');
    assert.ok(overview.stages.requests.Recebido >= 1);
    assert.ok(overview.recent.length <= 5);
    assert.ok(overview.recent.some(row => row.id === pending.id && row.status === 'Recebido'));
    const limited = await get('dashboard', viewer);
    assert.deepEqual(Object.keys(limited.stages), Object.keys(fields));
    assert.equal(limited.recent.length, 0);
  });
  await t.test('QA-17 · mudança imediata de perfil e proteção do administrador', async () => {
    await post('admin/users/' + viewerId + '/role', {
      role: 'operator'
    });
    assert.equal((await get('auth/me', viewer)).role, 'operator');
    await get('consents', viewer);
    await post('consents/' + co.id + '/verify', {
      version: co.version,
      proof: 'Teste'
    }, viewer, 403);
    await post('admin/users/' + viewerId + '/role', {
      role: 'viewer'
    });
    await get('consents', viewer);
    await get('consents/' + co.id, viewer, 404);
    await post('admin/users/' + (await get('auth/me')).id + '/role', {
      role: 'viewer'
    }, admin, 409);
  });
  await t.test('QA-30 · falha induzida na auditoria reverte entidade e histórico', {
    skip: !!process.env.TEST_DATABASE_URL
  }, async () => {
    await app.db.tx((q, exec) => exec("CREATE TRIGGER fail_audit BEFORE INSERT ON audit BEGIN SELECT RAISE(ABORT,'teste'); END"));
    await post('ropa', values('ropa'), admin, 503);
    await app.db.tx((q, exec) => exec('DROP TRIGGER fail_audit'));
    assert.equal((await get('dashboard')).counts.ropa, 30);
  });
  await t.test('Contratos HTTP · validação, origem, limites e imutabilidade', async () => {
    await get('ropa/ausente', admin, 404);
    await get('ropa?page=-1', admin, 422);
    const invalid = await fetch(base + 'ropa', {
      method: 'POST',
      headers: {
        Cookie: admin,
        'Content-Type': 'application/json',
        'X-Central-Request': '1',
        Origin: 'https://example.org'
      },
      body: '{}'
    });
    assert.equal(invalid.status, 403);
    await assert.rejects(app.db.tx(q => q('UPDATE history SET action=? WHERE record_id=?', ['indevido', rp.id])));
    await assert.rejects(app.db.tx(q => q('DELETE FROM history WHERE record_id=?', [rp.id])));
    const missing = await fetch(base + 'ropa', {
      method: 'POST',
      headers: {
        Cookie: admin
      },
      body: '{}'
    });
    assert.equal(missing.status, 415);
    const invalidJson = await fetch(base + 'ropa', {
      method: 'POST',
      headers: {
        Cookie: admin,
        'Content-Type': 'application/json',
        'X-Central-Request': '1'
      },
      body: '{'
    });
    assert.equal(invalidJson.status, 400);
  });
  await t.test('QA-07/09 · expiração, recuperação de uso único e logout', async () => {
    const code = await app.db.tx(q => issueReset(q, app.sec, 'leitor@example.org'));
    await post('auth/reset', {
      code,
      password: pass,
      confirm: pass
    }, '');
    await get('auth/me', viewer, 401);
    await post('auth/reset', {
      code,
      password: pass,
      confirm: pass
    }, '', 422);
    viewer = (await request('auth/login', '', {
      email: 'leitor@example.org',
      password: pass
    })).cookie;
    await app.db.tx(q => q('UPDATE sessions SET expires=0 WHERE actor=?', [viewerId]));
    await get('auth/me', viewer, 401);
    await post('auth/logout', {}, admin);
    await get('auth/me', admin, 401);
  });
  await t.test('QA-11/36/38 · reinício completo, conteúdo cifrado e rota privada', async () => {
    await stop();
    await boot();
    admin = (await request('auth/login', '', {
      email,
      password: pw
    })).cookie;
    assert.equal((await get('ropa/' + rp.id)).body.purpose, 'Finalidade revisada');
    assert.equal((await get('requests/' + st.id)).status, 'Encerrado');
    await get('requests', '', 401);
    await get('public', '', 401);
    for (const file of readdirSync(dir).filter(f => f.startsWith('central.sqlite'))) {
      const bytes = readFileSync(path.join(dir, file));
      for (const term of ['Finalidade revisada', 'leitor@example.org', 'Conferência fictícia']) assert(!bytes.includes(Buffer.from(term)));
    }
    assert((await get('admin/audit')).rows.some(e => e.action === 'reports.export'));
  });
});
