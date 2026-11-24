import { actions, allowed, available, fields, flows, modules, roles, recordTitle } from './schema.js';
import { icon } from './icons.js';
const root = () => document.getElementById('root');
const esc = v => String(v ?? '').replace(/[&<>"']/g, c => ({
  '&': '&amp;',
  '<': '&lt;',
  '>': '&gt;',
  '"': '&quot;',
  "'": '&#39;'
})[c]);
const fmt = v => new Date(v).toLocaleString('pt-BR');
const button = s => '<button class="se-primary" type="submit">' + icon('check', 18) + esc(s) + '</button>';
const link = (p, s, cl = 'se-secondary') => '<a class="' + cl + '" href="#' + esc(p) + '">' + esc(s) + '</a>';
let user,
  epoch = 0,
  notice = '',
  started = false;
function field([k, label, type, optional], values = {}) {
  const raw = values[k] ?? '';
  const value = esc(Array.isArray(raw) ? raw.join(', ') : raw);
  const id = 'f-' + k;
  const attributes = `id="${id}" name="${k}"${optional ? '' : ' required'}`;
  let control;
  if (Array.isArray(type)) {
    const options = type.map(option => `<option${option === raw ? ' selected' : ''}>${esc(option)}</option>`).join('');
    control = `<select ${attributes}><option value="">Selecione</option>${options}</select>`;
  } else if (type === 'long') {
    control = `<textarea ${attributes} rows="4" maxlength="2400">${value}</textarea>`;
  } else {
    const inputType = ['password', 'email', 'date'].includes(type) ? type : 'text';
    const currentPassword = ['login', 'account'].includes(route().parts[0]);
    let hints = '';
    if (type === 'email') hints = ' autocomplete="email" autocapitalize="off"';
    if (k === 'code') hints = ' autocomplete="one-time-code" autocapitalize="off" spellcheck="false"';
    if (type === 'password') hints = currentPassword ? ' autocomplete="current-password"' : ' minlength="10" autocomplete="new-password"';
    control = `<input ${attributes} type="${inputType}" maxlength="${type === 'password' ? 128 : 320}" value="${value}"${hints}>`;
    if (type === 'password') control = `<span class="se-password-wrap">${control}<button type="button" class="se-password-toggle" data-password aria-pressed="false" aria-label="Mostrar senha">${icon('eye', 19)}</button></span>`;
  }
  const marker = optional ? ' <span class="se-optional">(opcional)</span>' : ' <span class="se-required" aria-hidden="true">*</span>';
  return `<label for="${id}"><span class="se-label-text">${esc(label)}${marker}</span>${control}</label>`;
}
const sectionGroups = {
  ropa: [['Identificação',['title','system']],['Finalidade e dados',['purpose','categories','subjects','basis']],['Armazenamento e compartilhamento',['storage','retention','recipients']],['Responsável',['owner']]],
  consents: [['Titular e responsável',['subject','guardian','relation']],['Autorização e evidências',['purpose','term','evidence','authorization']]],
  requests: [['Titular e contato',['subject','contact']],['Canal e solicitação',['channel','type','description']]],
  incidents: [['Ocorrência',['description','discovered','occurred','system']],['Dados e medidas',['categories','severity','initial']]],
  reports: [['Configuração do relatório',['source','purpose','dimension','technique']]]
};
function form(spec, operation, caption, values = {}, extra = '') {
  const key = route().parts[0];
  const grouped = (operation === 'create' || route().parts[2] === 'edit') && Object.hasOwn(sectionGroups,key);
  const content = grouped ? sectionGroups[key].map(([heading, names],i)=>{
    const group=spec.filter(([name])=>names.includes(name));
    return group.length?`<section class="pi-form-section"><div class="pi-form-section-head"><span>${i+1}</span><h3>${esc(heading)}</h3></div><div class="se-fields">${group.map(f=>field(f,values)).join('')}</div></section>`:'';
  }).join('') : `<div class="se-fields">${spec.map(f=>field(f,values)).join('')}</div>`;
  return '<form data-op="' + operation + '">' + content + extra + '<p role="alert" aria-live="assertive" class="error"></p><div class="se-form-actions">' + button(caption) + '</div></form>';
}

async function api(p, body, nonce, download = false) {
  const opts = body === undefined ? {} : {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'X-Central-Request': '1',
      'Idempotency-Key': nonce || crypto.randomUUID()
    },
    body: JSON.stringify(body)
  };
  let r;
  try {
    r = await fetch('/api/' + p, {
      ...opts,
      cache: 'no-store'
    });
  } catch {
    throw Error('Falha de conexão. Verifique a conexão e tente novamente.');
  }
  if (download && r.ok) return {
    file: await r.blob(),
    filename: r.headers.get('Content-Disposition')?.match(/filename="([\w.-]+)"/)?.[1] || 'relatorio.json'
  };
  const data = await r.json();
  if (!r.ok) throw Object.assign(Error(data.error), {
    status: r.status,
    field: data.field
  });
  return data;
}
const definitions = [...Object.values(fields).flat(), ...Object.values(actions).flatMap(a => a[3])];
const labels = Object.fromEntries(definitions.map(([k, v]) => [k, v]));
function pairs(data) {
  return '<dl class="se-pairs">' + Object.entries(data).filter(([k]) => k !== 'rows').map(([k, v]) => '<div><dt>' + esc(labels[k] || k) + '</dt><dd>' + esc(Array.isArray(v) ? v.join(', ') : v || 'Não informado') + '</dd></div>').join('') + '</dl>';
}
const moduleIcons = { ropa:'ropa', consents:'consents', requests:'requests', incidents:'incidents', reports:'reports' };
const descriptions = {ropa:'Inventarie finalidades, bases informadas e responsáveis pelo tratamento.',consents:'Registre, confira e acompanhe autorizações e seus históricos.',requests:'Acompanhe solicitações recebidas pelos canais institucionais.',incidents:'Documente investigações, medidas e decisões de comunicação.',reports:'Configure, revise e exporte relatórios com proteção.'};
function statusClass(status) {
  if (/Vigente|Aprovado|Encerrado|Registrada/.test(status)) return 'good';
  if (/Revogado|Crítica/.test(status)) return 'bad';
  return 'pending';
}
const googleMessages = {
  failed: 'Não foi possível concluir o acesso pelo Google. Tente novamente.',
  restricted: 'Esta conta Google ainda não está vinculada a um usuário do PI. Entre com e-mail e senha para vinculá-la.',
  'in-use': 'Já existe um vínculo com esta conta Google ou com seu usuário do PI.',
  linked: 'Conta Google vinculada. Você já pode usá-la para entrar.'
};

function googleNotice(params) {
  const code = params.get('google');
  if (!Object.hasOwn(googleMessages, code)) return '';
  return `<p class="pi-auth-message" role="${code === 'linked' ? 'status' : 'alert'}">${googleMessages[code]}</p>`;
}

function authPage(view, options, params) {
  const content = {
    login: ['Entrar', 'Use o e-mail e a senha da sua conta.', [
      ['email', 'E-mail', 'email'], ['password', 'Senha', 'password']
    ], 'Entrar'],
    register: ['Criar conta', 'Crie sua conta e explore os cinco módulos em seu espaço de trabalho.', [
      ['name', 'Nome'], ['email', 'E-mail', 'email'], ['password', 'Senha (mínimo de 10 caracteres)', 'password'],
      ['confirm', 'Confirme a senha', 'password']
    ], 'Criar minha conta'],
    'reset-request': ['Recuperar senha', options.resetEmail
      ? 'Informe o e-mail cadastrado para receber seu código.'
      : 'O envio por e-mail não está configurado. Use um código emitido pelo responsável pela instalação.', [
      ['email', 'E-mail', 'email']
    ], 'Enviar código'],
    reset: ['Redefinir senha', 'Cole o código de recuperação e escolha uma nova senha.', [
      ['code', 'Código de recuperação'], ['password', 'Nova senha (mínimo de 10 caracteres)', 'password'],
      ['confirm', 'Confirme a nova senha', 'password']
    ], 'Salvar nova senha']
  };
  const [title, description, spec, caption] = content[view];
  const login = view === 'login';
  const local = ['localhost', '127.0.0.1', '[::1]'].includes(location.hostname);
  const presentation = location.port === '4174';
  const folder = presentation ? 'dados-apresentacao' : 'dados';
  const google = login && options.google ? `<div class="pi-auth-divider">ou</div>
    <a href="/api/auth/google/start" class="se-secondary pi-google-button">Entrar com Google</a>` : '';
  const links = login
    ? link('register', 'Criar conta', 'se-secondary') + link('reset-request', 'Esqueceu a senha?', 'pi-text-link')
    : link('login', 'Voltar ao login', 'pi-text-link') + ({
      'reset-request': link('reset', 'Já tenho o código', 'se-secondary'),
      reset: link('reset-request', 'Solicitar outro código', 'pi-text-link')
    }[view] || '');
  const localHelp = local && view === 'reset-request' && !options.resetEmail
    ? `<div class="pi-local-help"><p>Abra o CMD na pasta do projeto e rode o comando com o e-mail da conta. Depois clique em <strong>Já tenho o código</strong>.</p>
      ${presentation ? '<code>set "DATA_DIR=dados-apresentacao"</code>' : ''}
      <code>npm run recover -- admin@example.org</code></div>` : '';
  return `<div class="se-auth pi-auth">
    <section class="pi-auth-side" aria-label="Central de Privacidade">
      <div class="pi-auth-identity"><span class="pi-brand-icon">${icon('shield', 24)}</span><span>Central de Privacidade</span></div>
      <div class="pi-auth-art" aria-hidden="true"><span></span><span></span><span></span><div>${icon('lock', 70)}</div></div>
      <div class="pi-auth-story"><p>Governança de dados</p><strong>Gestão e proteção<br>de dados pessoais.</strong></div>
    </section>
    <main class="pi-auth-main"><div class="se-auth-form">
      <div class="pi-auth-title"><h1 tabindex="-1">${title}</h1><p>${description}</p></div>
      ${googleNotice(params)}
      ${view === 'register' ? `<div class="pi-signup-note">${icon('shield', 22)}<div><strong>Acesso imediato · Perfil Usuário</strong><p>Sem código por e-mail ou aprovação. Seus registros ficam separados dos demais usuários.</p></div></div>` : ''}
      ${view !== 'reset-request' || options.resetEmail ? form(spec, view, caption, {}, view === 'register' ? '<p class="pi-password-hint">Use pelo menos 10 caracteres e uma senha exclusiva.</p>' : '') : localHelp}
      ${google}
      <div class="pi-auth-links">${links}</div>
      ${login && local ? `<details class="pi-first-access"><summary>Onde encontro meu acesso local?</summary>
        <p>Na pasta em que você iniciou o programa, abra <code>${folder}/primeiro-acesso.txt</code>. Use as duas linhas do arquivo para entrar.</p>
        <p>Se a senha já foi alterada, use a senha atual ou abra <strong>Esqueceu a senha?</strong>.</p></details>` : ''}
    </div></main></div>`;
}

function accountPage(status, params) {
  const completing = params.get('google') === 'confirm';
  const action = completing ? form([], 'google-confirm', 'Confirmar vínculo') : status.linked ? form([['password', 'Senha atual', 'password']], 'google-unlink', 'Desvincular conta Google')
    : status.available ? form([['password', 'Senha atual', 'password']], 'google-link', 'Vincular conta Google') : '';
  return `<section class="pi-studio-hero"><div><span class="pi-studio-kicker">IDENTIDADE • SEGURANÇA</span><h2>Seu espaço, suas regras.</h2><p>Gerencie sua identidade e proteja o acesso à Central.</p></div><span class="pi-profile-orb">${esc(user.name.slice(0,2).toUpperCase())}</span></section><div class="pi-studio-grid"><section class="se-card"><span class="se-kicker">PERFIL</span><h2>Informações pessoais</h2><p>${esc(user.email)} · ${esc(roles[user.role])}</p>${form([['name','Nome de exibição','text']], 'profile','Salvar perfil',{name:user.name})}</section><section class="se-card"><span class="se-kicker">SEGURANÇA</span><h2>Alterar senha</h2>${form([['current','Senha atual','password'],['password','Nova senha','password'],['confirm','Confirmar nova senha','password']], 'password-change','Atualizar senha')}<p>As outras sessões serão encerradas.</p></section></div><section class="se-card"><h2>Personalize sua experiência</h2><p>Escolha cores, contraste, tamanho do texto e densidade da interface.</p>${link('preferences','Abrir estúdio de aparência','se-primary')}</section><section class="se-card pi-account-card"><h2>Login com Google</h2>
    <p>${completing ? 'Confirme que quer usar a conta Google selecionada para entrar no PI.' : status.linked ? 'Sua conta Google está vinculada ao PI.' : status.available
      ? 'Confirme sua senha do PI e escolha a conta Google que você quer usar para entrar.'
      : 'A administração ainda precisa configurar a integração com o Google.'}</p>
    ${googleNotice(params)}${action}
  </section>`;
}
function shell(active, title, content) {
  const groups = [
    ['Registro e acompanhamento', [['dashboard', 'Visão geral'], ...Object.entries(modules)]],
    ['Configurações', [['admin', 'Administração'], ['audit', 'Auditoria'], ['account', 'Minha conta'], ['preferences', 'Aparência']]]
  ];
  const nav = groups.map(([heading, entries]) => {
    const links = entries.filter(([k]) => !['admin', 'audit'].includes(k) || user.role === 'admin').map(([k, label]) => {
      const enabled = !Object.hasOwn(modules, k) || allowed(user.role, k);
      const current = active === k;
      const iconName = moduleIcons[k] || ({ preferences: 'settings', account: 'lock' })[k] || k;
      if (!enabled) return `<a class="pi-nav-locked" href="#access/${esc(k)}" aria-label="${esc(label)}: acesso restrito">${icon(iconName, 19)}<span>${esc(label)}</span>${icon('lock', 13)}</a>`;
      return `<a href="#${k}"${current ? ' aria-current="page"' : ''}>${icon(iconName, 19)}<span>${esc(label)}</span></a>`;
    }).join('');
    return `<div class="pi-nav-group"><p>${heading}</p>${links}</div>`;
  }).join('');
  const initials = user.name.trim().split(/\s+/).slice(0, 2).map(word => word[0]).join('').toUpperCase();
  const theme = readPrefs().theme;
  const themeButtons = `<div class="pi-theme-switch" role="group" aria-label="Tema visual"><button type="button" data-theme="light" aria-label="Tema claro" aria-pressed="${theme === 'light'}">${icon('sun', 18)}</button><button type="button" data-theme="dark" aria-label="Tema escuro" aria-pressed="${theme === 'dark'}">${icon('moon', 18)}</button></div>`;
  return `<div class="se-app pi-app">
    <a class="pi-skip" href="#conteudo" data-skip>Ir para o conteúdo</a>
    <button type="button" class="se-menu-backdrop" data-menu-close aria-label="Fechar navegação" tabindex="-1"></button>
    <aside class="se-sidebar" id="menu" aria-label="Navegação lateral">
      <a class="se-brand" href="#dashboard"><span class="pi-brand-icon">${icon('shield', 24)}</span><span>Central de<br>Privacidade</span></a>
      <nav aria-label="Módulos">${nav}</nav>
      <div class="pi-rail-footer">${themeButtons}<button class="pi-rail-exit" data-logout type="button" aria-label="Sair da conta">${icon('exit', 19)}<span>Sair</span></button></div>
    </aside>
    <div class="se-body">
      <header class="se-topbar">
        <div><button data-menu type="button" aria-label="Abrir navegação" aria-expanded="false" aria-controls="menu" class="se-hamburger">${icon('menu')}</button>
        <span class="se-topbar-path">${esc(modules[active] || 'Central de Privacidade')}</span></div>
        <a href="#account" class="se-topbar-user" aria-label="Minha conta"><span class="pi-user-avatar" aria-hidden="true">${esc(initials)}</span>
          <span class="pi-user-meta"><b>${esc(user.name)}</b><small>${esc(roles[user.role])}</small></span></a>
      </header>
      <main class="se-content${active === 'dashboard' ? ' pi-home' : ''}" id="conteudo" tabindex="-1">
        ${active === 'dashboard' ? '' : `<div class="se-heading"><h1 tabindex="-1">${esc(title)}</h1>${title === modules[active] ? `<p>${esc(descriptions[active])}</p>` : ''}</div>`}
        ${content}
      </main>
    </div></div>`;
}

function accessPage(kind) {
  if (!kind) return `<section class="se-card pi-access-panel"><h2>Permissões do seu perfil</h2><p>Seu acesso atual é <strong>${esc(roles[user.role])}</strong>. A administração controla alterações de perfil.</p><ul class="pi-permissions-list">${Object.entries(modules).map(([key,label]) => `<li><strong>${esc(label)}</strong><span>${allowed(user.role,key,'create') ? 'Consulta e registro' : allowed(user.role,key) ? 'Somente consulta' : 'Restrito'}</span></li>`).join('')}</ul>${link('dashboard','Voltar à visão geral','se-primary')}</section>`;
  const label = Object.hasOwn(modules, kind) ? modules[kind] : 'esta área';
  if (Object.hasOwn(modules, kind) && allowed(user.role, kind)) {
    return `<section class="se-card pi-access-panel"><h2>Acesso autorizado</h2><p>Seu perfil permite consultar ${esc(label)}.</p>${link(kind, 'Abrir módulo', 'se-primary')}</section>`;
  }
  return `<section class="se-card pi-access-panel"><span class="pi-access-symbol">${icon('lock', 25)}</span>
    <h2>Acesso restrito</h2><p>Seu perfil <strong>${esc(roles[user.role])}</strong> não tem permissão para acessar <strong>${esc(label)}</strong>.</p>
    <p>Se você precisa trabalhar nesse módulo, peça à administração que revise seu perfil.</p>
    <div class="pi-access-actions"><button type="button" class="se-secondary" data-switch-account>${icon('exit', 18)} Trocar de conta</button>${link('dashboard', 'Voltar à visão geral', 'se-primary')}</div></section>`;
}

const createLabels = {
  ropa: 'Nova operação', consents: 'Registrar consentimento', requests: 'Nova solicitação',
  incidents: 'Registrar incidente', reports: 'Configurar relatório'
};

const workStages = [
  ['requests', 'Recebido', 'triage', 'Solicitações para triagem'],
  ['incidents', 'Aberto', 'investigate', 'Incidentes para investigar'],
  ['consents', 'Pendente', 'verify', 'Consentimentos para validar'],
  ['requests', 'Em análise', 'reply', 'Solicitações em análise'],
  ['incidents', 'Em investigação', 'decide', 'Incidentes em investigação'],
  ['reports', 'Em revisão', 'approve', 'Relatórios para revisar'],
  ['requests', 'Respondido', 'finish', 'Solicitações para encerrar'],
  ['incidents', 'Decisão registrada', 'close', 'Incidentes para encerrar'],
  ['reports', 'Configurado', 'preview', 'Relatórios para gerar prévia']
];

function dashboard(data) {
  const permitted = Object.entries(data.counts).filter(([k]) => allowed(user.role, k));
  const quick = Object.keys(modules).filter(k => allowed(user.role, k, 'create'));
  const tasks = workStages.filter(([kind, stage, action]) =>
    allowed(user.role, kind, action) && data.stages?.[kind]?.[stage]);
  const day = new Intl.DateTimeFormat('pt-BR', { dateStyle: 'long' }).format(new Date());
  const recent = (data.recent || []).filter(r => allowed(user.role, r.kind));
  const taskRows = tasks.map(([kind, stage, , title]) =>
    `<a href="#${kind}?${new URLSearchParams({ status: stage })}"><span>${icon(moduleIcons[kind], 17)}${title}</span>
    <strong>${data.stages[kind][stage]}</strong></a>`).join('');
  return `<section class="pi-hero">
      <div><p class="pi-hero-date">${day}</p><h1 tabindex="-1">Visão geral</h1>
      <p>${user.role === 'viewer' ? 'Explore os cinco módulos e gerencie seus próprios registros.' : 'Acompanhe registros e dê andamento aos casos da sua área.'}</p></div>
      ${quick.length ? link(quick.includes('requests') ? 'requests/new' : quick[0] + '/new', quick.includes('requests') ? 'Nova solicitação' : createLabels[quick[0]], 'se-primary') : link('ropa', 'Consultar operações', 'se-primary')}
    </section>
    <div class="pi-welcome"><div><span class="pi-kicker">SEU ESPAÇO DE TRABALHO</span><h2>Olá, ${esc(user.name)}!</h2><p>Você está conectado com o perfil ${esc(roles[user.role])}.</p></div>${link('preferences', 'Personalizar ambiente')}</div>
    <section class="pi-metrics" aria-label="Registros por módulo">${permitted.map(([k, total]) =>
      `<a class="se-stat pi-stat" href="#${k}"><span class="pi-metric-icon">${icon(moduleIcons[k], 20)}</span>
      <strong>${Number(total)}</strong>${icon('arrow', 16)}<span class="pi-metric-text">${esc(modules[k])}</span></a>`).join('')}</section>
    <div class="pi-workspace${quick.length ? ' has-queue' : ''}">
      <section class="se-card pi-recent"><div class="pi-panel-head"><h2>Registros recentes</h2><p>Últimos registros criados nos módulos que você pode consultar.</p></div>
        ${recent.length ? `<ul class="pi-recent-list">${recent.map(r => `<li><a href="#${r.kind}/${esc(r.id)}">
          <span class="pi-metric-icon">${icon(moduleIcons[r.kind], 18)}</span>
          <span class="pi-recent-label"><b>${esc(r.title)}</b><small>${esc(modules[r.kind])}</small></span>
          <span class="se-status ${statusClass(r.status)}">${esc(r.status)}</span>${icon('arrow', 16)}</a></li>`).join('')}</ul>`
          : '<p class="pi-panel-empty">Os registros aparecerão aqui assim que forem criados.</p>'}
      </section>
      ${quick.length ? `<aside class="se-card pi-queue"><div class="pi-panel-head"><h2>Fila de trabalho</h2><p>Abra uma fila para ver os registros que pedem ação do seu perfil.</p></div>
      ${tasks.length ? `<div class="pi-queue-list">${taskRows}</div>` : '<p class="pi-panel-empty">Nenhuma fila com registros no momento.</p>'}</aside>` : ''}
    </div>
    ${quick.length ? `<section class="pi-shortcuts"><h2>Criar registro</h2><div>${quick.map(k =>
      `<a href="#${k}/new">${icon('plus', 16)}${esc(createLabels[k])}</a>`).join('')}</div></section>` : ''}
    ${user.role === 'viewer' ? `<p class="pi-role-note">${icon('shield', 16)} Seu espaço é individual: você pode criar e acompanhar registros nos cinco módulos.</p>` : ''}`;
}
function list(k, data, params) {
  const query = params.get('q') || '';
  const status = params.get('status') || '';
  const filtered = Boolean(query || status);
  const states = [...new Set(flows[k].flatMap(a => [actions[a][1], actions[a][2]].flat()))];
  const navPage = n => {
    const p = new URLSearchParams(params);
    p.set('page', n);
    return k + '?' + p;
  };
  const canCreate = allowed(user.role, k, 'create');
  const total = Number(data.total);
  const page = Number(data.page);
  const pages = Math.max(1, Math.ceil(total / 10));
  const date = new Intl.DateTimeFormat('pt-BR', { dateStyle: 'short' });
  return `<section class="se-card se-list-card pi-list-card">
    <div class="se-card-top"><h2>${total} ${total === 1 ? 'registro' : 'registros'}</h2>
      ${canCreate ? `<a class="se-primary" href="#${k}/new">${icon('plus', 18)} ${k === 'ropa' ? 'Novo registro' : 'Registrar novo'}</a>` : ''}</div>
    <form data-op="filter" class="filters se-filters">
      <label class="se-filter-query">Buscar ${k === 'ropa' ? 'operações' : 'registros'}<input name="q" value="${esc(query)}" placeholder="Nome ou protocolo"></label>
      <label>Situação<select name="status"><option value="">Todas</option>${states.map(s => `<option${s === status ? ' selected' : ''}>${esc(s)}</option>`).join('')}</select></label>
      <button class="se-secondary" type="submit">${icon('search', 17)} Buscar</button>${filtered ? link(k, 'Limpar filtros', 'pi-text-link') : ''}
    </form>
    ${data.rows.length ? `<div class="pi-list-columns" aria-hidden="true"><span>Registro</span><span>Situação</span><span>Criado em</span></div>
      <div class="rows pi-list-results">${data.rows.map(r => `<a href="#${k}/${esc(r.id)}">
        <span class="se-row-content"><b>${esc(r.title)}</b><small>${esc(r.id)}</small></span>
        <span class="se-status ${statusClass(r.status)}">${esc(r.status)}</span>
        <time datetime="${esc(r.created)}">${esc(date.format(new Date(r.created)))}</time>${icon('arrow', 16)}</a>`).join('')}</div>`
      : `<div class="se-empty">${icon('search', 27)}<h3>${total ? 'Não há registros nesta página.' : filtered ? 'Nenhum resultado para os filtros selecionados.' : 'Ainda não há registros por aqui.'}</h3>
        ${filtered ? link(k, 'Limpar filtros') : !total && canCreate ? link(k + '/new', createLabels[k], 'se-primary') : ''}</div>`}
    ${pages > 1 || page > 1 ? `<div class="se-list-foot"><span>Página ${page} de ${pages}</span><div>
      ${page > 1 ? link(navPage(Math.min(page - 1, pages)), 'Anterior') : ''}
      ${page < pages ? link(navPage(page + 1), 'Próxima') : ''}</div></div>` : ''}
  </section>`;
}

function reportRows(rows) {
  return `<section class="se-protected-preview"><h3>${icon('shield',20)} Prévia protegida</h3><p>Fonte selecionada · ${rows.length} linha(s). A pseudonimização continua sendo tratamento de dados pessoais.</p><div class="se-table-scroll"><table><thead><tr>${Object.keys(rows[0]||{}).map(k=>'<th>'+esc(k)+'</th>').join('')}</tr></thead><tbody>${rows.map(r=>'<tr>'+Object.values(r).map(v=>'<td>'+esc(v)+'</td>').join('')+'</tr>').join('')}</tbody></table></div></section>`;
}
function detail(k, record) {
  const href = k + '/' + record.id;
  const options = available(k, record.status).filter(action => allowed(user.role, k, action));
  const canExport = k === 'reports' && record.status === 'Aprovado';
  const canDelete = allowed(user.role, k, 'delete') && (user.role === 'admin' || record.actor === user.id);
  return `<div class="se-detail-return">${link(k, 'Voltar à lista', 'pi-text-link')}</div>
    <div class="se-detail-grid">
      <section class="se-card se-record-card">
        <div class="se-record-head"><div>
          <h2>${esc(recordTitle(k, record.body))}</h2><p class="protocol">${esc(record.id)}</p></div>
          <span class="se-status ${statusClass(record.status)}">${esc(record.status)}</span>
        </div>
        ${options.length || canExport ? `<div class="se-record-actions"><h3>Próximas ações</h3><div class="links">
          ${options.map(action => link(href + '/' + action, actions[action][0], 'se-primary')).join('')}
          ${canExport ? '<button type="button" class="se-primary" data-export>Exportar JSON</button>' : ''}
        </div></div>` : ''}
        ${canDelete ? `<form data-op="delete" class="se-form-actions"><button type="submit" class="se-secondary">Excluir registro</button><p class="error" role="alert"></p></form>` : ''}
        <div class="pi-record-fields"><h3>Informações cadastradas</h3>${pairs(record.body)}</div>
        ${record.body.rows ? reportRows(record.body.rows) : ''}
      </section>
      <aside class="se-card se-history"><div class="se-history-head">${icon('audit', 23)}<h2>Histórico</h2></div>
        ${record.history.map(event => `<details class="se-timeline">
          <summary>${esc(actions[event.action]?.[0] || 'Registro criado')}</summary>
          <small>${esc(fmt(event.moment))} · ${esc(event.actor)} · revisão ${event.version}</small>
          <b>${esc(event.status)}</b>${pairs(event.body)}
        </details>`).join('')}
      </aside>
    </div>`;
}
function permissionMatrix() {
  const permissions = [['ropa', 'read', 'Consultar RoPA'], ['ropa', 'create', 'Cadastrar e editar RoPA'], ['consents', 'create', 'Registrar e revogar consentimento'], ['consents', 'verify', 'Validar vínculo'], ['requests', 'create', 'Atender titular'], ['incidents', 'decide', 'Investigar e decidir comunicação'], ['reports', 'approve', 'Revisar e exportar relatório']];
  return '<section class="se-card"><h2>Permissões por perfil</h2><div class="matrix"><table><thead><tr><th>Ação</th>' + Object.values(roles).map(label => '<th>' + label + '</th>').join('') + '</tr></thead><tbody>' + permissions.map(([k, a, label]) => '<tr><th>' + label + '</th>' + Object.keys(roles).map(role => '<td>' + (allowed(role, k, a) ? 'Sim' : '—') + '</td>').join('') + '</tr>').join('') + '</tbody></table></div></section>';
}
function admin(data) {
  const spec = [['name', 'Nome'], ['email', 'E-mail', 'email'], ['password', 'Senha inicial', 'password'], ['confirm', 'Confirme a senha', 'password'], ['role', 'Perfil', Object.keys(roles)]];
  const accounts = data.rows.map(u => {
    const state = u.pendingApproval ? 'Aguardando aprovação' : u.enabled ? 'Acesso ativo' : 'Acesso suspenso';
    const accessAction = u.pendingApproval ? 'Aprovar cadastro' : u.enabled ? 'Suspender acesso' : 'Reativar acesso';
    const options = Object.entries(roles).map(([key, value]) =>
      `<option value="${key}"${key === u.role ? ' selected' : ''}>${value}</option>`).join('');
    return `<article class="account pi-account-row"><div><b>${esc(u.name)}</b>
      <p>${esc(u.email)} · ${esc(roles[u.role])}</p><small>${state}</small></div>
      ${u.id === user.id ? '' : `<div class="pi-account-actions">
        <form data-op="role" data-current-role="${esc(u.role)}" data-id="${esc(u.id)}">
          <label>Novo perfil<select name="role">${options}</select></label>
          ${button('Alterar perfil')}<p class="error" role="alert"></p>
        </form>
        <form data-op="account-access" data-id="${esc(u.id)}" data-pending="${u.pendingApproval}">
          <input type="hidden" name="enabled" value="${!u.enabled}">
          <button class="se-secondary" type="submit">${accessAction}</button><p class="error" role="alert"></p>
        </form></div>`}</article>`;
  }).join('');
  return `<section class="se-card"><h2>Usuários e perfis</h2>
    <p>Escolha as permissões e gerencie quem pode entrar.</p>${accounts}</section>
    <section class="se-card"><h2>Criar usuário</h2>${form(spec, 'adduser', 'Criar usuário')}</section>
    ${permissionMatrix()}${link('audit', 'Consultar auditoria')}`;
}
function auditPage(rows) {
  const names = {
    'auth.login': 'Entrada com senha', 'auth.google-login': 'Entrada com Google',
    'auth.reset': 'Senha redefinida', 'auth.reset-issued': 'Código de recuperação emitido',
    'auth.register': 'Conta criada', 'admin.approve': 'Cadastro aprovado',
    'admin.create': 'Usuário criado', 'admin.disable': 'Acesso suspenso', 'admin.enable': 'Acesso reativado'
  };
  return `<section class="se-card pi-audit"><div class="pi-panel-head"><h2>Eventos registrados</h2></div>
    ${rows.length ? `<ol>${rows.map(row => `<li><div><strong>${esc(names[row.action] || row.action)}</strong>
      <small>${esc(row.target)}</small></div><time datetime="${esc(row.moment)}">${esc(fmt(row.moment))}</time></li>`).join('')}</ol>`
      : '<p class="pi-panel-empty">Nenhum evento registrado.</p>'}</section>`;
}
const prefDefaults={theme:'light',motion:'auto',palette:'forest',density:'comfortable',font:'normal',corners:'soft'};
let syncedPrefs=null;
const prefChoices={theme:[['light','Claro'],['dark','Escuro']],palette:[['forest','Floresta'],['ocean','Oceano'],['violet','Aurora'],['graphite','Grafite']],density:[['comfortable','Confortável'],['compact','Compacta']],font:[['normal','Padrão'],['large','Ampliado']],corners:[['soft','Arredondado'],['sharp','Discreto']],motion:[['auto','Do dispositivo'],['reduce','Reduzido'],['full','Suave']]};
function readPrefs(){return syncedPrefs || {...prefDefaults};}
function preferencesPage(){const p=readPrefs();const controls=(key)=>`<div class="pi-studio-options">${prefChoices[key].map(([v,label])=>`<button type="button" class="pi-option pi-option-${v}" data-setting="${key}" data-value="${v}" aria-pressed="${p[key]===v}">${key==='palette'?'<span class="pi-swatch"></span>':''}${esc(label)}</button>`).join('')}</div>`;return `<section class="pi-studio-hero"><div><span class="pi-studio-kicker">DESIGN STUDIO / 01</span><h2>A Central do seu jeito.</h2><p>Crie um ambiente que combina com você. Suas escolhas acompanham sua conta.</p></div><div class="pi-studio-art" aria-hidden="true">${icon('settings',54)}</div></section><div class="pi-studio-grid"><section class="se-card"><span class="se-kicker">01 / IDENTIDADE VISUAL</span><h2>Paleta de cores</h2>${controls('palette')}<h3>Modo de exibição</h3>${controls('theme')}</section><section class="se-card"><span class="se-kicker">PRÉVIA EM TEMPO REAL</span><div class="pi-preview"><div class="pi-preview-nav">${icon('dashboard',22)}<i></i><i></i><i></i></div><div class="pi-preview-main"><strong>Seu painel</strong><div class="pi-preview-chart"><i></i><i></i><i></i><i></i><i></i></div><span class="pi-preview-pill">${icon('check',15)} Exemplo visual</span></div></div><p>As alterações são aplicadas em toda a Central.</p></section><section class="se-card"><span class="se-kicker">02 / CONFORTO</span><h2>Leitura e espaço</h2><h3>Tamanho do texto</h3>${controls('font')}<h3>Densidade</h3>${controls('density')}</section><section class="se-card"><span class="se-kicker">03 / DETALHES</span><h2>Estilo e movimento</h2><h3>Contornos</h3>${controls('corners')}<h3>Animações</h3>${controls('motion')}</section></div><section class="se-card pi-studio-save"><div><strong>Preferências da sua conta</strong><p class="se-pref-status" role="status">Alterações em tempo real. Salve para manter em outros dispositivos.</p></div><button class="se-secondary" type="button" data-pref-reset>Restaurar padrão</button><button class="se-primary" type="button" data-pref-save>Salvar aparência</button></section>`;}
function applyPrefs(){const el=document.documentElement;if(!el)return;const p=readPrefs();for(const [k,v] of Object.entries(p))el.dataset['pi'+k[0].toUpperCase()+k.slice(1)]=v;document.querySelectorAll('[data-theme]').forEach(btn=>btn.setAttribute('aria-pressed',String(btn.dataset.theme===p.theme)));document.querySelectorAll('[data-setting]').forEach(btn=>btn.setAttribute('aria-pressed',String(p[btn.dataset.setting]===btn.dataset.value)));}
function confirmCopy(op, action, values, formElement) {
  if (op === 'delete') return 'Retirar este registro da área de trabalho? O histórico será preservado para auditoria.';
  if (op === 'account-access' && formElement.dataset.pending === 'true') return 'Confira os dados de quem solicitou a conta antes de aprovar o cadastro.';
  if (op === 'account-access') return values.enabled === 'true'
    ? 'Reativar o acesso desta conta?' : 'Suspender o acesso desta conta e encerrar suas sessões?';
  if (op==='role') return `Alterar perfil de ${formElement.closest?.('.account')?.querySelector('b')?.textContent||'usuário'} de ${roles[formElement.dataset.currentRole]||'atual'} para ${roles[values.role]||'novo'}? A nova permissão será aplicada na próxima requisição.`;
  return ({revoke:'Revogar este consentimento? O histórico continuará disponível e a transição não poderá ser desfeita.',verify:'Confirma que conferiu o vínculo e as evidências deste consentimento?',approve:'Aprovar este relatório após revisar a prévia protegida?',decide:'Registrar a decisão de comunicação? Nenhuma notificação será enviada automaticamente.',finish:'Encerrar esta solicitação? Confirme que o retorno foi devidamente registrado.',close:'Encerrar este incidente e registrar a conclusão?'})[action]||'Confirma esta alteração no registro?';
}
function askConfirmation(message, heading='Confirmar alteração') {
  if (!document.body?.append) return Promise.resolve(confirm(message));
  return new Promise(resolve => {
    const previous = document.activeElement;
    const backdrop = document.createElement('div');
    backdrop.className='se-confirm-backdrop';
    backdrop.innerHTML=`<section class="se-confirm" role="dialog" aria-modal="true" aria-labelledby="se-confirm-title" aria-describedby="se-confirm-message"><span class="se-confirm-icon">${icon('alert',23)}</span><h2 id="se-confirm-title">${esc(heading)}</h2><p id="se-confirm-message">${esc(message)}</p><div class="se-confirm-actions"><button type="button" class="se-secondary" data-confirm-no>Cancelar</button><button type="button" class="se-primary" data-confirm-yes>${icon('check',18)} Confirmar</button></div></section>`;
    const no=backdrop.querySelector('[data-confirm-no]'), yes=backdrop.querySelector('[data-confirm-yes]');
    const close = result => { backdrop.removeEventListener('keydown',onKey);backdrop.remove();previous?.focus?.();resolve(result); };
    const onKey = e => { if (e.key==='Escape') {e.preventDefault();close(false);}if(e.key==='Tab'){if(e.shiftKey&&e.target===no){e.preventDefault();yes.focus();}else if(!e.shiftKey&&e.target===yes){e.preventDefault();no.focus();}} };
    backdrop.addEventListener('keydown',onKey);
    no.addEventListener('click',()=>close(false));yes.addEventListener('click',()=>close(true));
    backdrop.addEventListener('click',e=>{ if(e.target===backdrop) close(false); });
    document.body.append(backdrop);no.focus();
  });
}
function route() {
  const [base, search] = (location.hash.slice(1) || 'dashboard').split('?');
  return {
    parts: base.split('/'),
    params: new URLSearchParams(search)
  };
}
let current;
async function render() {
  const seq = ++epoch,
    {
      parts: [k, id, a],
      params
    } = route();
  current = null;
  applyPrefs();
  root().innerHTML = '<main class="loading" role="status">Carregando…</main>';
  try {
    let markup;
    if (['login', 'register', 'reset-request', 'reset'].includes(k)) {
      const options = await api('auth/options').catch(() => ({}));
      markup = authPage(k, options, params);
    } else {
      const me = await api('auth/me');
      if (seq !== epoch) return;
      user = me;
      syncedPrefs = await api('auth/preferences');
      if(seq !== epoch)return;
      applyPrefs();
      if (k === 'account') markup = shell(k, 'Minha conta', accountPage(await api('auth/google/status'), params));else if (k === 'preferences') markup = shell(k, 'Aparência', preferencesPage());else if (k === 'access') markup = shell(k, 'Acesso e permissões', accessPage(id));else if (k === 'dashboard') markup = shell(k, 'Visão geral', dashboard(await api('dashboard')));else if (k === 'admin') markup = shell(k, 'Administração', admin(await api('admin/users')));else if (k === 'audit') {
        const d = await api('admin/audit');
        markup = shell('audit', 'Auditoria', auditPage(d.rows));
      } else if (Object.hasOwn(modules, k)) {
        if (!allowed(me.role, k, id === 'new' ? 'create' : a || 'read')) throw Object.assign(Error('Você não tem permissão para esta ação.'), {
          status: 403
        });
        const title = modules[k];
        if (!id) markup = shell(k, title, list(k, await api(k + '?' + params), params));else if (id === 'new') markup = shell(k, title + ' · novo registro', link(k, 'Cancelar') + '<section class="se-card">' + form(fields[k], 'create', 'Salvar registro') + '</section>');else {
          const r = await api(k + '/' + id);
          if (seq !== epoch) return;
          current = r;
          if (a) {
            if (!available(k, r.status).includes(a)) throw Error('Ação indisponível para esta etapa.');
            markup = shell(k, actions[a][0], link(k + '/' + id, 'Cancelar') + '<section class="se-card">' + form(actions[a][3], 'action', 'Confirmar', a === 'edit' ? r.body : {}, a === 'verify' ? '<p>Confirme apenas após conferir o vínculo e a autorização explícita do responsável.</p>' : '') + '</section>');
          } else markup = shell(k, title, detail(k, r));
        }
      } else throw Object.assign(Error('Página inexistente.'), {
        status: 404
      });
    }
    if (seq !== epoch) return;
    root().innerHTML = markup;
    if (notice) {
      const el = document.createElement('div');
      el.className = 'se-toast';
      el.setAttribute('role', 'status');
      el.textContent = notice;
      root().append(el);
      notice = '';
      setTimeout(() => el.remove(), 4200);
    }
    root().querySelector('h1[tabindex]')?.focus();
    window.scrollTo(0, 0);
  } catch (e) {
    if (seq !== epoch) return;
    if (e.status === 401) {
      user = null; syncedPrefs=null; applyPrefs();
      location.replace('#login');
      return;
    }
    const msg = '<section class="se-card pi-error-card"><p role="alert">' + esc(e.status===403?'Você não tem permissão para esta ação.':e.status===404?'Página não encontrada.':e.message) + '</p><div class="links">' + link('dashboard', 'Voltar à visão geral') + (e.status===403?'':'<button data-retry class="se-secondary">Tentar novamente</button>') + '</div></section>';
    root().innerHTML = user ? shell('', e.status === 403 ? 'Acesso restrito' : 'Não foi possível abrir', msg) : msg;
  }
}
function navigate(to, msg) {
  notice = msg || '';
  if (location.hash === '#' + to) render();else location.hash = to;
}
async function submit(e) {
  const f = e.target;
  if (!(f instanceof HTMLFormElement)) return;
  e.preventDefault();
  if (f.dataset.busy) return;
  const b = Object.fromEntries(new FormData(f)),
    op = f.dataset.op,
    {
      parts: [k, id, a]
    } = route();
  if (op === 'filter') {
    navigate(k + '?' + new URLSearchParams(b));
    return;
  }
  const sensitive = ['role', 'account-access', 'delete'].includes(op) || op === 'action' && ['verify', 'revoke', 'finish', 'decide', 'close', 'approve'].includes(a);
  if (sensitive) {
    f.dataset.busy = '1';
    const confirmed = await askConfirmation(confirmCopy(op, a, b, f));
    delete f.dataset.busy;
    if (!confirmed) return;
  }
  const s = f.querySelector('button[type=submit]'),
    err = f.querySelector('.error');
  s.disabled = true;
  const oldLabel = s.innerHTML;
  s.innerHTML = icon('refresh',18) + (op==='login'?' Entrando…':' Salvando…');
  f.dataset.busy = '1';
  err.textContent = '';
  f.dataset.nonce ||= crypto.randomUUID();
  try {
    const post = (p, data) => api(p, data, f.dataset.nonce);
    if (op === 'profile' || op === 'password-change') { await post(op === 'profile' ? 'auth/profile' : 'auth/password',b); return navigate('account',op === 'profile' ? 'Perfil atualizado.' : 'Senha atualizada.'); }
    if (op === 'google-link') {
      location.assign((await post('auth/google/link', b)).url);
      return;
    }
    if (op === 'google-confirm') {
      const result = await post('auth/google/confirm', {});
      return navigate('account?google=' + (result.linked ? 'linked' : 'in-use'));
    }
    if (op === 'google-unlink') {
      await post('auth/google/unlink', b);
      return navigate('login', 'Conta Google desvinculada. Entre novamente.');
    }
    if (op === 'account-access') {
      await post('admin/users/' + f.dataset.id + '/access', { enabled: b.enabled === 'true' });
      return navigate('admin', 'Acesso atualizado.');
    }
    if (op === 'reset-request') {
      await post('auth/reset-request', b);
      return navigate('reset', 'Se o e-mail pertencer a uma conta ativa, você receberá um código. Confira também a pasta de spam.');
    }
    if (op === 'register') {
      if (b.password !== b.confirm) throw Object.assign(Error('As senhas precisam ser iguais.'), { field: 'confirm' });
      await post('auth/register', b);
      return navigate('dashboard', 'Conta criada com sucesso. Bem-vindo à Central!');
    }
    if (['login', 'reset'].includes(op)) {
      await post('auth/' + op, b);
      return navigate(op === 'login' ? 'dashboard' : 'login', op === 'reset' ? 'Senha redefinida. Entre novamente.' : '');
    }
    if (op === 'role' || op === 'adduser') {
      await post(op === 'role' ? 'admin/users/' + f.dataset.id + '/role' : 'admin/users', b);
      return navigate('admin', 'Acesso atualizado.');
    }
    if (op === 'delete') {
      await post(k + '/' + id + '/delete', { version: current.version });
      return navigate(k, 'Registro excluído.');
    }
    const r = await post(op === 'create' ? k : k + '/' + id + '/' + a, op === 'create' ? b : {
      ...b,
      version: current.version
    });
    navigate(k + '/' + r.id, 'Registro salvo.');
  } catch (error) {
    if (error.status === 401 && op !== 'login') return navigate('login', 'Entre novamente para continuar.');
    err.textContent = op === 'login' && error.status === 401
      ? 'E-mail ou senha incorretos. Confira os dados ou use Esqueceu a senha? para recuperar o acesso.'
      : error.message;
    if (error.field) { const input=f.elements.namedItem(error.field); if(input){input.setAttribute?.('aria-invalid','true');input.focus?.();} }
    if (error.status === 409 && op !== 'register') err.textContent += ' Atualize a página para reconciliar os dados; mantenha uma cópia dos campos digitados.';
  } finally {
    delete f.dataset.busy;
    s.disabled = false;
    s.innerHTML = oldLabel;
  }
}
function closeMenu(){const menu=document.getElementById('menu');if(!menu?.classList.contains('open'))return;menu.classList.remove('open');menu.removeAttribute('role');menu.removeAttribute('aria-modal');document.querySelector('[data-menu]')?.setAttribute('aria-expanded','false');document.querySelector('[data-menu]')?.focus();}
export function start() {
  if (started) return;
  started = true;
  document.addEventListener('input', e => {
    if (e.target.form) { delete e.target.form.dataset.nonce; e.target.removeAttribute?.('aria-invalid'); }
  });
  window.addEventListener('hashchange', render);
  document.addEventListener('submit', submit);
  document.addEventListener('click', async e => {
    if (e.target.closest('[data-skip]')) {
      e.preventDefault();
      document.getElementById('conteudo')?.focus();
      return;
    }
    const t = e.target.closest('button');
    if (!t) return;
    if (t.hasAttribute('data-password')) {
      const input=t.parentElement?.querySelector('input'); if(!input)return;
      const from=input.selectionStart, to=input.selectionEnd;
      input.type=input.type==='password'?'text':'password';
      const showing=input.type==='text';t.setAttribute('aria-pressed',String(showing));
      t.setAttribute('aria-label',showing?'Ocultar senha':'Mostrar senha');
      t.innerHTML=icon(showing?'eyeOff':'eye',19);
      try {input.setSelectionRange(from,to);} catch {}
      input.focus();return;
    }
    if(t.hasAttribute('data-setting')){syncedPrefs={...readPrefs(),[t.dataset.setting]:t.dataset.value};applyPrefs();return;}
    if(t.hasAttribute('data-pref-reset')){syncedPrefs={...prefDefaults};applyPrefs();return;}
    if(t.hasAttribute('data-pref-save') || t.hasAttribute('data-theme')){
      if(t.hasAttribute('data-theme'))syncedPrefs={...readPrefs(),theme:t.dataset.theme};
      applyPrefs();t.disabled=true;const status=document.querySelector('.se-pref-status');
      try{await api('auth/preferences',readPrefs());if(status)status.textContent='Preferências salvas na sua conta.';}catch(err){if(status)status.textContent=err.message;else alert(err.message);}finally{t.disabled=false;}return;
    }
    if (t.hasAttribute('data-menu-close')) {closeMenu();return;}
    if (t.hasAttribute('data-menu')) {
      const menu=document.getElementById('menu');const opened=menu.classList.toggle('open');t.setAttribute('aria-expanded',String(opened));if(opened){menu.setAttribute('role','dialog');menu.setAttribute('aria-modal','true');document.querySelector('#menu a[href]')?.focus();}
      return;
    }
    if (t.hasAttribute('data-retry')) return render();
    if (t.hasAttribute('data-switch-account')) {
      t.disabled = true;
      try { await api('auth/logout', {}); user = null; syncedPrefs=null; applyPrefs(); current = null; navigate('login'); }
      catch (err) { t.disabled = false; alert('Não foi possível encerrar a sessão. ' + err.message); }
      return;
    }
    try {
      if (t.hasAttribute('data-logout')) {
        await api('auth/logout', {});
        user = null; syncedPrefs=null; applyPrefs();
        current = null;
        navigate('login');
      }
      if (t.hasAttribute('data-export') && await askConfirmation('Exportar o JSON protegido de um relatório já revisado e aprovado?','Exportar relatório')) {
        t.disabled = true;
        const d = await api('reports/' + current.id + '/export', {}, undefined, true);
        const url = URL.createObjectURL(d.file);
        const a = document.createElement('a');
        a.href = url;
        a.download = d.filename;
        a.click();
        setTimeout(() => URL.revokeObjectURL(url), 1000);
      }
    } catch (e) {
      if (e.status === 401) navigate('login');else alert(e.message);
    } finally {
      t.disabled = false;
    }
  });
  document.addEventListener('keydown', e => {
    const menu=document.getElementById('menu');
    if(e.key==='Tab'&&menu?.classList.contains('open')){const focusable=[...menu.querySelectorAll('a[href],button:not(:disabled)')];const first=focusable[0],last=focusable.at(-1);if(e.shiftKey&&document.activeElement===first){e.preventDefault();last?.focus();}else if(!e.shiftKey&&document.activeElement===last){e.preventDefault();first?.focus();}}
    if (e.key === 'Escape') {
      closeMenu();
    }
  });
  render();
}
if (document.querySelector('script[src="/web/ui.js"]')) start();
