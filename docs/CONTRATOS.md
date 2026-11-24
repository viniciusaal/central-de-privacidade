# Interfaces e contratos

Todas as rotas da tabela usam o prefixo /api. GET lê e POST executa comandos. A interface obtém o estado de cada detalhe novamente pelo ID ao recarregar. O navegador guarda a sessão em cookie. O endereço após # mantém apenas navegação e consulta. Campos, opções e transições ficam em web/schema.js. Formulários usam o mesmo módulo nos dois perfis de execução.

| Tela | Ação no sistema | Operação no servidor |
|---|---|---|
| S01 | Criar conta, entrar, verificar sessão, sair, emitir código por e-mail e redefinir senha | GET auth/options e auth/me. POST auth/register, auth/login, auth/logout, auth/reset-request e auth/reset. A administração local também pode emitir código pelo terminal |
| S02 | Abrir indicadores, registros recentes e filas filtradas do perfil | GET dashboard e GET do módulo |
| S03 | Buscar por título/protocolo, filtrar situação e paginar RoPA | GET ropa?q=&status=&page= |
| S04 | Criar ou editar operação | POST ropa ou ropa/{id}/edit |
| S05 | Abrir detalhe e versões | GET ropa/{id} |
| S06 | Consultar consentimentos | GET consents com busca, situação e página |
| S07 | Registrar titular, responsável, vínculo, evidência, finalidade e versão | POST consents. Nascimento em estado Pendente |
| S08 | Conferir vínculo, revogar, renovar e consultar histórico | GET consents/{id}. POST sufixos verify, revoke, renew |
| S09 | Listar e localizar protocolo de atendimento | GET requests |
| S10 | Registrar demanda presencial, telefônica ou digital intermediada | POST requests |
| S11 | Registrar análise de legitimidade e atribuição, resposta, retorno e encerramento | GET requests/{id}. POST sufixos triage, reply, finish |
| S12 | Abrir incidente com fatos conhecidos | POST incidents |
| S13 | Listar e localizar incidente | GET incidents |
| S14 | Investigar, acrescentar medidas, fundamentar decisão e encerrar | GET incidents/{id}. POST sufixos investigate, decide, close |
| S15 | Escolher fonte fictícia, dimensão e técnica | GET/POST reports |
| S16 | Preparar prévia, revisar e baixar o mesmo conjunto transformado | GET reports/{id}. POST sufixos preview, approve, export |
| S17 | Criar conta, mudar papel ou estado do acesso, consultar matriz ou trilha | GET/POST admin/users. POST admin/users/{id}/role ou /access. GET admin/audit |
| S18 | Exibir acesso restrito e voltar ao painel | API responde 403. A sessão permanece válida |
| S19 | Canal público | Fora de exposição. Operador registra demanda digital na S10 |

Os sufixos da tabela seguem /api/{módulo}/{id}/{ação}. As ações exibidas decorrem do estado e das permissões. Salvar aguarda a resposta da API. Cancelar retorna à origem sem gravar. Links de paginação mantêm filtro e busca. O protótipo continha cartões e gráficos estáticos, controles de demonstração e variantes sobrepostas. A versão operacional concentra as ações acima em uma árvore e reaproveita o CSS do layout, menu, cartões, formulários e listas. O painel exibe contagens calculadas por perfil.

## Formato e integridade

- POST aceita JSON de até 32 KB e o cabeçalho X-Central-Request com valor 1. Requisições com Origin divergente são recusadas. Não há CORS aberto.
- A criação e as transições de módulos exigem Idempotency-Key de 12 a 80 caracteres. Repetir o mesmo envio devolve o resultado registrado. Reutilizar a chave com outro conteúdo gera 409. A exportação revalida o estado aprovado a cada chamada.
- Uma atualização inclui a version numérica recebida no detalhe. Mudanças concorrentes retornam 409. O servidor grava a entidade, o histórico e a auditoria na mesma transação. Uma segunda revogação de um consentimento já revogado preserva o histórico.
- As coleções devolvem rows, total e page, com 10 itens por página. Uma resposta de detalhe inclui id, kind, status, version, body e history. O relatório revisado gera JSON UTF-8 com fonte, técnica, finalidade e linhas.
- GET health retorna status ok após consultar o banco. Serviços em falha devolvem mensagem genérica. Os erros de campo informam error e field. A senha não é normalizada nem tem espaços removidos.
- 400 indica JSON inválido, 401 indica sessão ou credenciais inválidas, 403 é permissão insuficiente, 404 é registro/rota inexistente, 409 é conflito e 422 é validação. 413/415 cobrem tamanho/formato. Os endpoints de login, recuperação e Google têm limite de 30 tentativas por minuto por IP e operação em cada processo (429). A recuperação por e-mail também limita a solicitação a uma por minuto e cinco por hora por endereço normalizado, sem revelar cadastro. Falhas internas retornam 503.
- Os módulos de atendimento e incidentes não enviam notificações automáticas por e-mail, telefone ou para autoridades. O SMTP desta versão atende à recuperação de senha. O atendimento registra internamente o conteúdo e a referência do retorno efetuado pela equipe.

O Google usa GET `auth/google/start`, `auth/google/callback` e `auth/google/status`. POST `auth/google/link` inicia o vínculo após confirmar a senha. POST `auth/google/confirm` conclui o vínculo somente na sessão que o iniciou. A confirmação expira em dois minutos. POST `auth/google/unlink` exige a senha e revoga as sessões.

POST `admin/users/{id}/access` recebe `enabled` booleano. Suspender acesso revoga sessões e códigos de recuperação. A alteração é auditada e o administrador não pode suspender o próprio acesso.

O GET `dashboard` devolve `counts` por módulo legível, `stages` com as contagens por situação nesses módulos e `recent` com até cinco resumos dos últimos registros criados, limitados aos módulos legíveis. As filas da interface filtram situações de acordo com as ações permitidas ao perfil.

O cadastro público usa nome, e-mail, senha e confirmação. A API cria contas ativas no perfil Consulta e inicia sessão imediatamente. E-mails duplicados retornam 409 sem alterar a conta existente. A administração ainda pode suspender ou reativar contas.
