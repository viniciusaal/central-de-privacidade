# Atualização — acesso completo com espaço individual

- Cadastro público ativo, sem aprovação ou verificação por e-mail. O papel interno `viewer` é mantido para compatibilidade com contas antigas, mas aparece como **Usuário**.
- Usuário pode listar, criar e executar as transições previstas nos cinco módulos, inclusive gerar, aprovar e exportar relatórios fictícios. A API limita listagens, painel, detalhes, histórico, alterações e exportações aos registros criados pela própria conta. A tentativa de acesso a registro alheio retorna 404.
- Administração de contas, permissões e auditoria permanece exclusiva do administrador. Perfis de equipe (Operador e Encarregado) atribuídos pela administração mantêm o acesso compartilhado autorizado anteriormente.
- Exclusão lógica mediante confirmação: retira o registro da área ativa e mantém o histórico imutável e a auditoria. Não é apagamento definitivo de dados pessoais.
- A migração 007 preserva os registros existentes e adiciona a marca de arquivamento. Faça backup do banco e das chaves antes de atualizar instalação existente.
- Os documentos anteriores registram versões históricas e podem conter a antiga regra de Consulta; este documento e o README descrevem o comportamento atual.

## Testes desta revisão
Executados com Node 22.16.0 e SQLite: 30 aprovados, zero falhas, incluindo cadastro livre, acesso aos cinco módulos, isolamento entre duas contas, edição do próprio RoPA, exportação de relatório próprio, tentativa de exclusão e edição alheias, exclusão lógica e preservação de histórico, proteção da administração e regressões de API/interface simulada. Evidência: `evidencias/testes-acesso-completo.txt`.

Não executados: suite SMTP/Google (dependência smtp-server indisponível neste ambiente), navegador Playwright, PostgreSQL e publicação Render. Node recomendado para instalação: versão conforme package.json (>=24.14). Auditoria npm pendente. Use apenas dados fictícios na demonstração pública.
