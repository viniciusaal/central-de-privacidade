// Os campos e as transições são compartilhados pela interface e pela validação da API.
export const roles = {
  admin: 'Administrador',
  dpo: 'Encarregado',
  operator: 'Operador',
  viewer: 'Usuário'
};
export const modules = {
  ropa: 'Operações de tratamento',
  consents: 'Consentimentos',
  requests: 'Canal do titular',
  incidents: 'Incidentes',
  reports: 'Relatórios protegidos'
};
export const channels = ['Presencial', 'Telefônico', 'Digital intermediado'];
export const techniques = ['Agregação', 'Pseudonimização'];
// [chave, rótulo, tipo ou opções, opcional]
export const fields = {
  ropa: [['title', 'Nome da operação'], ['purpose', 'Finalidade'], ['categories', 'Categorias de dados (separadas por vírgula)', 'list'], ['subjects', 'Categorias de titulares (separadas por vírgula)', 'list'], ['basis', 'Base legal informada pela equipe'], ['storage', 'Local de armazenamento'], ['retention', 'Prazo ou critério de retenção'], ['recipients', 'Com quem os dados são compartilhados'], ['owner', 'Área responsável'], ['system', 'Sistema relacionado', null, true]],
  consents: [['subject', 'Referência fictícia do menor'], ['guardian', 'Referência fictícia do responsável'], ['relation', 'Vínculo declarado'], ['purpose', 'Finalidade da autorização'], ['term', 'Versão do termo'], ['evidence', 'Referência da evidência de autorização explícita'], ['authorization', 'Declaração registrada', ['Autorização explícita do responsável documentada']]],
  requests: [['subject', 'Referência do titular'], ['contact', 'Contato para retorno'], ['channel', 'Canal de entrada', channels], ['type', 'Direito solicitado', ['Acesso', 'Correção', 'Atualização', 'Exclusão']], ['description', 'Descrição do pedido', 'long']],
  incidents: [['description', 'Descrição do incidente', 'long'], ['discovered', 'Data de descoberta', 'date'], ['occurred', 'Data estimada da ocorrência', 'date', true], ['system', 'Sistema afetado'], ['categories', 'Categorias de dados conhecidas', null, true], ['severity', 'Gravidade', ['Não apurada', 'Baixa', 'Média', 'Alta', 'Crítica']], ['initial', 'Medidas iniciais', 'long', true]],
  reports: [['source', 'Fonte', ['Atendimentos fictícios']], ['purpose', 'Finalidade do relatório'], ['dimension', 'Campo autorizado', ['Canal', 'Tipo de pedido']], ['technique', 'Técnica', techniques]]
};
export const actions = {
  edit: ['Editar operação', 'Registrada', 'Registrada', fields.ropa],
  verify: ['Validar vínculo', 'Pendente', 'Vigente', [['proof', 'Evidência conferida do vínculo e da autorização']]],
  renew: ['Registrar nova versão', ['Vigente', 'Revogado'], 'Pendente', [['term', 'Nova versão do termo'], ['evidence', 'Nova evidência de autorização'], ['authorization', 'Declaração da nova versão', ['Autorização explícita do responsável documentada']]]],
  revoke: ['Revogar consentimento', 'Vigente', 'Revogado', [['reason', 'Motivo ou referência do pedido']]],
  triage: ['Fazer triagem', ['Recebido', 'Em análise'], 'Em análise', [['assigned', 'Responsável pelo atendimento'], ['legitimacy', 'Procedimento de verificação da legitimidade', 'long'], ['identityStatus', 'Resultado da verificação', ['Confirmada', 'Pendente']]]],
  reply: ['Registrar resposta interna', 'Em análise', 'Respondido', [['response', 'Resposta ao titular', 'long']]],
  finish: ['Encerrar solicitação', 'Respondido', 'Encerrado', [['returnRecord', 'Registro do retorno pelo canal escolhido']]],
  investigate: ['Registrar investigação', ['Aberto', 'Em investigação'], 'Em investigação', [['assessment', 'Avaliação de impacto', 'long'], ['measure', 'Medida adotada', 'long']]],
  decide: ['Registrar decisão de comunicação', 'Em investigação', 'Decisão registrada', [['decision', 'Decisão', ['Comunicar ANPD e titulares', 'Comunicar ANPD', 'Comunicar titulares', 'Dispensar comunicação']], ['grounds', 'Fundamento da decisão', 'long']]],
  close: ['Encerrar incidente', 'Decisão registrada', 'Encerrado', [['result', 'Resultado da apuração', 'long']]],
  preview: ['Gerar prévia', 'Configurado', 'Em revisão', []],
  approve: ['Aprovar prévia', 'Em revisão', 'Aprovado', [['review', 'Avaliação de risco e justificativa', 'long']]]
};
export const flows = {
  ropa: ['edit'],
  consents: ['verify', 'renew', 'revoke'],
  requests: ['triage', 'reply', 'finish'],
  incidents: ['investigate', 'decide', 'close'],
  reports: ['preview', 'approve']
};
export const initial = {
  ropa: 'Registrada',
  consents: 'Pendente',
  requests: 'Recebido',
  incidents: 'Aberto',
  reports: 'Configurado'
};
export function allowed(role, kind, action = 'read') {
  if (!Object.hasOwn(modules, kind)) return false;
  if (role === 'admin') return true;
  if (role === 'dpo') return action !== 'delete';
  if (role === 'viewer') return ['read', 'create', 'delete', ...flows[kind], ...(kind === 'reports' ? ['export'] : [])].includes(action);
  if (action === 'delete') return false;
  return role === 'operator' && ['ropa', 'consents', 'requests'].includes(kind) && action !== 'verify';
}
export function available(kind, status) {
  return flows[kind].filter(key => [actions[key][1]].flat().includes(status));
}

export function recordTitle(kind, body) {
  return body.title || body.purpose || body.type || body.description || modules[kind];
}
