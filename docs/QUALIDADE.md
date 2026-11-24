# Evidências e cobertura

**Ambiente executado:** Node.js 24.22.3, banco SQLite embarcado, servidor HTTP/HTTPS local e OpenSSL. Cada execução usa dados descartáveis. Os testes de interface exercitam os manipuladores que montam as telas, rodam validações e fazem fetch para a API real. Um adaptador de testes representa formulários e navegação. Medidas de layout, renderização de fontes, leitor de tela e interação física com teclado exigem navegador ou avaliação humana.

**Roteiro de navegador:** tests/browser.mjs inclui cinco jornadas, download, mudança de perfil, acesso negado e quatro larguras. A tentativa com Chromium 156 foi interrompida durante a inicialização do próprio navegador: o ambiente recusou a criação do socket Unix. Nenhuma captura ou aprovação visual foi atribuída a esse ensaio.

| Cenários do plano | Situação observada | Evidência / observação |
|---|---|---|
| QA-01 instalação | Parcial | Extração limpa e execução local; PostgreSQL indisponível |
| QA-02 raiz | Passou | Pacote com uma árvore operacional, sem cópia interna do protótipo |
| QA-03/04 cadastro e duplicação | Passou | Cadastro Consulta; e-mail em outra capitalização retorna 409 |
| QA-05 senha | Parcial | Credencial incorreta e comprimento curto cobertos; inspeção visual de campos pendente |
| QA-06/07 sessão | Passou | Login, acesso, expiração induzida, logout e recusa do token anterior |
| QA-08 acesso | Passou em API/contrato | 403 em escrita e módulo restrito, tela de restrição e retorno ao painel |
| QA-09 redefinição | Passou | Código local de uso único, alteração e recusa da sessão anterior |
| QA-10 SMTP | Condicional | Serviço de e-mail sem configuração ou envio |
| QA-11/12 RoPA | Passou | Dados completos, validação, edição, persistência e reinício |
| QA-13 página e busca | Passou | 30 registros, filtro com 29 ocorrências, páginas sem repetição |
| QA-14/15/16 consentimento | Passou | Vínculo obrigatório, conferência, revogação repetida e versão anterior preservada |
| QA-17/18 perfil e métricas | Passou | Papel aplicado à sessão existente; somas vêm do banco e respeitam o perfil |
| QA-19/20 solicitações | Passou | Três canais e recusa de registro sem contato |
| QA-21/22 andamento e legitimidade | Passou | Atribuição e retorno persistentes; resposta bloqueada com identidade pendente |
| QA-23/24/25 incidentes | Passou no fluxo interno | Gravidade desconhecida, medidas sucessivas e fundamento. Fluxo sem ação de envio externo |
| QA-26/27/28 relatórios | Passou para fonte sintética | Campo fora da seleção recusado; pseudônimos e contagens; 409 antes de aprovação e 403 para Consulta; JSON igual à prévia |
| QA-29 anonimização | Parcial | Supressão mínima e pseudonimização por execução. Validação de risco com dados reais depende de estudo institucional |
| QA-30 transação | Passou em SQLite | Falha induzida na auditoria devolve erro e mantém a contagem. Alteração e remoção do histórico recusadas pelo banco |
| QA-31 rede | Passou em contrato | Falha de fetch no envio, dados do formulário mantidos, repetição manual conclui uma gravação |
| QA-32 indisponibilidade PostgreSQL | Bloqueado | Serviço PostgreSQL ausente; falha transacional em SQLite exercitada separadamente |
| QA-33/34 mobile e teclado | Bloqueado | Cenários Playwright incluídos; navegador não iniciou; zoom de 200% e leitor de tela ainda sem aceite humano |
| QA-35 logs | Parcial | Ensaio TLS verifica ausência de senha, e-mail e cookie nos logs do processo. Revisão de logs de implantação pendente |
| QA-36 trânsito e repouso | Passou localmente | Conexão TLS autenticada com CA de teste, cookie Secure e inspeção de conteúdo cifrado. Infraestrutura externa pendente |
| QA-37 jornadas | Passou em contrato e API | Cinco jornadas com banco real; sessão de consulta e recusa em módulo restrito. Ensaio visual pendente |
| QA-38 S19 | Passou | Chamadas anônimas ao módulo interno e canal público recusadas |
| QA-39 build e suíte | Parcial | Suíte local executada. Build Vite e Express dependem de pacotes indisponíveis no ambiente |
| QA-40 pacote | Passou no perfil local | Pacote extraído em diretório novo e testes executados a partir do conteúdo extraído |

O arquivo **evidencias/testes-api.txt** contém a saída do executor. A contagem inclui o grupo principal do teste de API e seus subtestes. O JSON em **evidencias/exportacao-ficticia.json** veio da resposta de uma exportação aprovada. A instalação local não carrega os bancos usados pelos testes.
