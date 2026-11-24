import { randomUUID } from 'node:crypto';
import { modules, fields, actions, initial, allowed, available, recordTitle } from '../web/schema.js';
export class Problem extends Error {
  constructor(status, message, field) {
    super(message);
    this.status = status;
    this.field = field;
  }
}
export function check(ok, status, message, field) {
  if (!ok) throw new Problem(status, message, field);
}
export function validate(spec, body) {
  const out = {};
  for (const [key, label, type, optional] of spec) {
    let value = body[key];
    if (type === 'list' && Array.isArray(value)) value = value.join(',');
    check(value === undefined || typeof value === 'string', 422, 'Formato inválido em ' + label, key);
    value = (value ?? '').trim();
    check(optional || value.length > 0, 422, 'Preencha o campo ' + label + '.', key);
    check(value.length <= (type === 'long' ? 2400 : 320), 422, 'Texto muito longo em ' + label + '.', key);
    if (Array.isArray(type)) check(type.includes(value), 422, 'Escolha uma opção válida em ' + label + '.', key);
    if (type === 'date' && value) {
      const date = new Date(value + 'T12:00:00Z');
      check(/^\d{4}-\d{2}-\d{2}$/.test(value) && Number.isFinite(+date) && date.toISOString().startsWith(value) && value <= new Date().toISOString().slice(0, 10), 422, 'Informe uma data existente até hoje.', key);
    }
    out[key] = type === 'list' ? [...new Set(value.split(',').map(s => s.trim()).filter(Boolean))] : value;
    if (type === 'list') check(out[key].length > 0, 422, 'Informe ao menos uma categoria.', key);
  }
  return out;
}
export async function audit(q, user, action, target) {
  await q('INSERT INTO audit VALUES(?,?,?,?,?)', [randomUUID(), user?.id ?? null, action, target, new Date().toISOString()]);
}
const prefixes = {
  ropa: 'RP',
  consents: 'CO',
  requests: 'ST',
  incidents: 'IN',
  reports: 'RE'
};
export const fixture = Array.from({
  length: 12
}, (_, i) => ({
  ref: 'FICT-' + (i + 1),
  Canal: ['Presencial', 'Telefônico', 'Digital intermediado'][i % 3],
  'Tipo de pedido': ['Acesso', 'Correção'][i % 2]
}));
function transform(sec, id, b) {
  if (b.technique === 'Agregação') {
    const counts = new Map();
    for (const row of fixture) {
      const key = row[b.dimension];
      counts.set(key, (counts.get(key) || 0) + 1);
    }
    return [...counts].filter(([, n]) => n >= 3).map(([grupo, total]) => ({
      grupo,
      total
    }));
  }
  return fixture.map(row => ({
    pseudonimo: sec.pseudo(id + ':' + row.ref),
    grupo: row[b.dimension]
  }));
}
export async function domain({
  q,
  sec,
  user,
  kind,
  id,
  action,
  method,
  body,
  params
}) {
  const read = method === 'GET';
  check(Object.hasOwn(modules, kind), 404, 'Área inexistente.');
  check(allowed(user.role, kind, action || (read ? 'read' : 'create')), 403, 'Seu perfil não permite esta ação.');
  const now = new Date().toISOString();
  const item = row => ({
    ...row,
    body: sec.open(row.body)
  });
  async function event(r, key) {
    await q('INSERT INTO history VALUES(?,?,?,?,?,?,?)', [randomUUID(), r.id, r.version, key, user.id, now, sec.seal({
      status: r.status,
      body: r.body
    })]);
    await audit(q, user, kind + '.' + key, r.id);
  }
  if (!id && read) {
    const page = Number(params.get('page') || 1),
      term = (params.get('q') || '').trim().toLocaleLowerCase('pt-BR'),
      status = params.get('status') || '';
    check(Number.isSafeInteger(page) && page >= 1, 422, 'Página inválida.');
    const scoped = user.role === 'viewer';
    const rows = await q('SELECT * FROM records WHERE kind=? AND archived=0' + (scoped ? ' AND actor=?' : '') + ' ORDER BY created DESC,id', scoped ? [kind, user.id] : [kind]);
    const list = rows.filter(r => !status || r.status === status).map(item).map(r => ({
      id: r.id,
      title: recordTitle(kind, r.body),
      status: r.status,
      created: r.created
    })).filter(r => (r.id + ' ' + r.title).toLocaleLowerCase('pt-BR').includes(term));
    return {
      rows: list.slice((page - 1) * 10, page * 10),
      total: list.length,
      page
    };
  }
  if (!id && method === 'POST') {
    const data = validate(fields[kind], body);
    if (kind === 'incidents' && data.occurred) check(data.occurred <= data.discovered, 422, 'A ocorrência deve anteceder a descoberta.', 'occurred');
    const r = {
      id: prefixes[kind] + '-' + randomUUID(),
      kind,
      version: 1,
      status: initial[kind],
      body: data,
      created: now
    };
    await q('INSERT INTO records(id,kind,status,version,body,actor,created) VALUES(?,?,?,?,?,?,?)', [r.id, kind, r.status, 1, sec.seal(data), user.id, now]);
    await event(r, 'create');
    return r;
  }
  const row = (await q('SELECT * FROM records WHERE id=? AND kind=? AND archived=0', [id || '', kind]))[0];
  check(row && (user.role !== 'viewer' || row.actor === user.id), 404, 'Registro não encontrado.');
  const r = item(row);
  if (action === 'delete' && method === 'POST') {
    check(row.actor === user.id || user.role === 'admin', 403, 'Somente o responsável ou administrador pode excluir.');
    check(body.version === r.version, 409, 'O registro mudou. Reabra o detalhe antes de continuar.');
    await q('UPDATE records SET archived=1 WHERE id=?', [id]);
    await audit(q, user, kind + '.delete', id);
    return { id, deleted: true };
  }
  if (action === 'export' && method === 'POST' && kind === 'reports') {
    check(r.status === 'Aprovado', 409, 'A revisão deve ser aprovada antes da exportação.');
    const [run] = await q('SELECT dataset,reviewed_by FROM report_runs WHERE config=?', [id]);
    check(run?.reviewed_by, 409, 'Execução ainda não revisada.');
    await audit(q, user, 'reports.export', id);
    return {
      filename: 'relatorio-' + id + '.json',
      document: {
        fonte: r.body.source,
        tecnica: r.body.technique,
        finalidade: r.body.purpose,
        linhas: sec.open(run.dataset)
      }
    };
  }
  if (read && !action) {
    const history = await q('SELECT h.*,u.identity FROM history h JOIN users u ON u.id=h.actor WHERE record_id=? ORDER BY version DESC', [id]);
    return {
      ...r,
      history: history.map(h => ({
        version: h.version,
        action: h.action,
        moment: h.moment,
        actor: sec.open(h.identity).name,
        ...sec.open(h.snapshot)
      }))
    };
  }
  check(method === 'POST' && Object.hasOwn(actions, action), 404, 'Ação inexistente.');
  if (kind === 'consents' && action === 'revoke' && r.status === 'Revogado') return {
    id,
    status: r.status,
    version: r.version
  };
  check(body.version === r.version, 409, 'O registro mudou. Reabra o detalhe antes de continuar.');
  check(available(kind, r.status).includes(action), 409, 'Esta ação não está disponível na etapa atual.');
  const data = validate(actions[action][3], body);
  if (action === 'reply') check(r.body.identityStatus === 'Confirmada', 409, 'Conclua a verificação de legitimidade na triagem.');
  if (action === 'renew') {
    const versions = await q('SELECT snapshot FROM history WHERE record_id=?', [id]);
    check(!versions.some(v => sec.open(v.snapshot).body.term === data.term), 409, 'Essa versão do termo já foi registrada.');
    delete r.body.proof;
    delete r.body.reason;
  }
  if (action === 'preview') {
    data.rows = transform(sec, id, r.body);
    await q('INSERT INTO report_runs(id,config,prepared_by,prepared_at,dataset) VALUES(?,?,?,?,?)', [randomUUID(), id, user.id, now, sec.seal(data.rows)]);
  }
  if (action === 'approve') await q('UPDATE report_runs SET reviewed_by=?,reviewed_at=? WHERE config=?', [user.id, now, id]);
  r.body = {
    ...r.body,
    ...data
  };
  r.status = actions[action][2];
  r.version++;
  await q('UPDATE records SET status=?,version=?,body=? WHERE id=?', [r.status, r.version, sec.seal(r.body), id]);
  await event(r, action);
  return {
    id,
    status: r.status,
    version: r.version
  };
}
