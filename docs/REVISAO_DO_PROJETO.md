# Revisão da Central de Privacidade

23 de novembro de 2026 · Interface, rotinas de trabalho e acesso local

A revisão percorreu o ZIP implementado, a navegação, as cinco jornadas, os perfis, a administração, a auditoria e a configuração de acesso. A tabela relaciona cada problema encontrado ao ajuste entregue.

| Área | Fica mais fácil fazer o quê? |
| --- | --- |
| Login e recuperação | Identificar qual credencial pertence à instalação aberta. Com SMTP desligado, a tela local orienta como emitir um código pelo terminal. O comando recusa uma pasta sem a base ou as chaves esperadas. |
| Visão geral | Ver o que entrou recentemente e abrir uma fila direto na listagem filtrada. Os indicadores e as situações vêm do banco. O servidor restringe os resumos aos módulos legíveis, e a fila considera as ações disponíveis no perfil atual. |
| Navegação e celular | Entender o nome de cada módulo, onde você está e quais áreas exigem outro perfil. A gaveta funciona com menu e Escape. Há um atalho de teclado para o conteúdo. |
| Listas | Comparar situação e data, buscar por nome ou protocolo e entender a página ou o filtro aplicado. |
| Detalhes e formulários | Identificar o registro pelo título, encontrar as ações da etapa antes dos campos e consultar o histórico na área lateral. As confirmações evitam a abertura de duas janelas pelo mesmo envio. |
| Administração e auditoria | Distinguir papel de situação da conta. Ler o evento e o horário em colunas separadas, com nomes em português para as principais ações de acesso. |
| Tema e legibilidade | Usar o mesmo conjunto de botões, painéis, campos e estados nos temas claro e escuro. A interface usa fonte e ícones locais. |

## Próximas melhorias recomendadas

1. **Preparar uma demonstração que já tenha história.** Criar uma base de apresentação com registros fictícios em etapas diferentes, uma conta de avaliação e um roteiro curto para o professor. Hoje, uma instalação nova começa vazia e a fila só aparece quando existem registros em andamento.
2. **Dar contexto ao acompanhamento.** Acrescentar responsável e prazo onde fizerem sentido, além de filtros por período. A fila atual é por etapa do fluxo e papel. Ela não mede vencimentos.
3. **Melhorar as consultas à medida que a base crescer.** A busca por nome ainda lê e decifra os registros do módulo antes da paginação. Medir o volume real e escolher uma estratégia de busca que preserve o sigilo dos campos. A auditoria traz os últimos 100 eventos e ganharia utilidade com filtro e paginação.
4. **Validar a demonstração fora do seu computador.** Exercitar atualização, cópia e restauração do banco no ambiente escolhido. Validar Google e entrega de e-mail com credenciais de teste. O SMTP atual envia em segundo plano no processo da aplicação, sem fila persistente para retentativas após reinício.

## Verificações

- **31 testes automatizados passaram**, incluindo sessão, permissões, banco, HTTPS e as cinco jornadas. O teste do painel confirmou registros por situação e o recorte de dados da conta Consulta.
- O roteiro Playwright passou no modo HTTP com a interface direta e com a versão compilada por Vite. Cobriu a fila de triagem, login, vínculo Google simulado, recuperação, temas, menu móvel, administração, cinco jornadas e exportação.
- O SMTP foi testado com um servidor local com STARTTLS. O Google real e o envio para uma caixa externa precisam de configuração própria. Os inicializadores Windows e o perfil PostgreSQL não foram executados nesta rodada.
- Um ensaio separado em SQLite validou emissão por terminal, recusa de pasta inexistente, acesso com a nova senha e recusa de reutilização do código.

## Abrir ou atualizar com segurança

Para ver a interface sem tocar na base anterior, extraia em uma nova pasta e rode **Apresentar-Windows.cmd**. Abra a porta **4174** e use as credenciais que o programa abre localmente. Se já houver dados de apresentação nessa pasta, use a senha atual.

Para trazer seus registros, encerre o servidor anterior e faça uma cópia da pasta de dados da instalação, incluindo o banco e suas chaves. Use essa cópia na pasta correspondente da nova versão, conforme o README. Nenhuma migração de esquema foi adicionada nesta rodada.
