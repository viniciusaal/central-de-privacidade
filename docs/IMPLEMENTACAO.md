# Relatório de implementação

**Escopo da entrega.** Quatro sprints, seis cartões por sprint. Os cinco requisitos funcionais têm jornadas executáveis no perfil local. A versão comparada continha oito componentes de protótipo, os estilos gerados e entradas separadas para demonstração. Os formulários operacionais substituem esses estados locais por operações na API. A identidade é neutra, com o padrão de cores, menu lateral, cartões e formulários do projeto recebido. As versões de banco e servidor citadas no documento de orientação não acompanhavam o material de entrada.

**Como ler as situações.** “Implementado” indica código presente com verificação local descrita. “Parcial” explicita o critério de aceite sem comprovação. A matriz de permissões e os critérios de revisão são regras acadêmicas documentadas para dados fictícios. A aprovação institucional continua em aberto.

| Cartão | Situação | Entrega e evidência |
|---|---|---|
| S1-01 | Parcial | Inicialização local offline, API/health e migrações testadas. Perfil Express/PostgreSQL/React/Vite preparado, com execução pendente |
| S1-02 | Implementado localmente | users, sessions e records vinculados; versão da entidade e histórico. Reinício recupera o mesmo protocolado |
| S1-03 | Implementado | Login, sessão, logout, recuperação por código local e permissões no servidor. Testes de sessão expirada e revogada |
| S1-04 | Parcial | Menu por perfil, labels, foco, mensagens, navegação por URL e CSS responsivo. Aceite visual mobile/teclado pendente |
| S1-05 | Implementado | Modelo completo do RoPA, criação, busca, paginação, leitura e edição com conflito de versão |
| S1-06 | Implementado localmente | Contrato de formulário, edição e detalhe ligados ao banco. Testes após recarga lógica e reinício do serviço |
| S2-01 | Implementado | Evidência cifrada, revisão histórica, chaves estrangeiras e auditoria transacional; gatilhos protegem registros históricos |
| S2-02 | Implementado | Vínculo, finalidade, versão e autorização explícita obrigatórios; validação do encarregado antes de vigência |
| S2-03 | Implementado | Revogar, registrar versão nova e consultar eventos datados. Teste de repetição da revogação |
| S2-04 | Implementado | Matriz por ação, criação de contas e alteração de papel imediata. Autorrebaixamento bloqueado |
| S2-05 | Implementado | Dashboard calculado a partir das mesmas entidades, com consulta restrita e coleções vazias no primeiro uso |
| S2-06 | Implementado localmente | Cenários positivos, negativos, concorrência, perfil de consulta, integridade e persistência |
| S3-01 | Implementado | Protocolos emitidos pelo servidor, canais, estados e eventos vinculados ao usuário |
| S3-02 | Implementado | Cadastro nos três canais, busca por protocolo/título, filtro, paginação e validação de contato |
| S3-03 | Implementado | Triagem com legitimidade pendente/confirmada, responsável, resposta e registro do retorno. Resposta bloqueada enquanto pendente |
| S3-04 | Implementado | Registro de incidente, descoberta, ocorrência opcional, sistema, medidas e gravidade não apurada |
| S3-05 | Implementado | Investigações sucessivas preservadas, avaliação, decisão fundamentada e encerramento. Comunicação registrada internamente |
| S3-06 | Implementado localmente | Cinco jornadas exercitadas pelos manipuladores da interface e por HTTP. S19 permanece fechado |
| S4-01 | Implementado para fonte fictícia | Uma fonte sintética identificada; configuração e execução ligadas. Opções limitadas no servidor |
| S4-02 | Parcial | HMAC por configuração, agregação com supressão de grupos menores que três e classificação explícita da fonte. Risco residual com dados reais sem validação |
| S4-03 | Implementado | Execução salva, prévia, revisão, arquivo igual ao conjunto protegido e auditoria de exportação |
| S4-04 | Parcial | TLS local, cookie seguro, hash de senha e cifragem de conteúdo verificados. Infraestrutura de produção, rotação e volumes sem homologação |
| S4-05 | Parcial | S01–S18 cobertas por contratos da interface e API, S19 condicional. Chromium bloqueado antes de abrir a página; revisão visual pendente |
| S4-06 | Implementado para demonstração local | ZIP, roteiro, apresentação e testes. Perfil local reinstalado em pasta limpa |

## Requisitos, ondas e decisões

| Requisito | Implementação principal | Prova disponível |
|---|---|---|
| RF01 — RoPA colaborativo | web/schema.js e server/domain.js | Criação/edição, 30 operações, busca, páginas distintas, conflito e reinício |
| RF02 — Consentimento de menores | consents, verificação humana, renovação e revogação | Estados, evidências e versões históricas consultáveis |
| RF03 — Canal multicanal | requests e estados validados no servidor | Três canais, recusa de resposta sem legitimidade e encerramento com retorno |
| RF04 — Incidentes | incidents, investigação, medidas e decisão | Apuração com duas medidas preservadas em ordem |
| RF05 — Relatórios | reports, report_runs e export auditado | Duas técnicas, fonte fictícia, bloqueio antes de revisão e comparação com JSON |
| RNF01 — Criptografia | server/store.js e server/start.js | TLS com certificado de teste e inspeção dos arquivos SQLite |
| RNF02 — Perfis | web/schema.js e server/app.js | 401/403, mudança de papel e revogação de sessão |
| RNF03 — Usabilidade | web/ui.js e CSS | Labels e mensagens implementados; validação visual e com usuários pendente |
| RNF04 — Modularidade e custo | Dois adaptadores de banco, interface web e API de mesma origem | Operação local sem serviço pago; perfil PostgreSQL por verificar |

W0 inventariou o protótipo e os requisitos. W1 implementou sessão, banco, migrações e perfis. W2 integrou RoPA e consentimentos. W3 implementou solicitações e incidentes. W4 implementou relatório e revisão. W5 exercitou falhas, integridade, TLS e permissões. W6 empacotou a versão local, testes e material de apresentação.

## Limites da demonstração

As referências de titular, responsável e comprovante são códigos digitados por quem opera a aplicação. Não há integração de cadastros familiares ou validação documental automática. Os relatórios processam somente a fonte sintética fornecida com o projeto. Nenhuma saída recebe a classificação de anonimização homologada. Busca sobre campos cifrados decifra os registros permitidos no servidor e pagina o resultado; serve ao volume da demonstração. Transações são serializadas para manter consistência no escopo acadêmico. Antes de operar em maior escala, medir contenção e definir retenção de recibos, sessões, eventos e backups. Rotinas de notificação por SMTP e integração com serviços externos dependem de infraestrutura e autorização.
