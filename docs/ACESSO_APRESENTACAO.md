# Acesso completo às cinco páginas para a apresentação

## Problema reproduzido
A captura de 19–20/11/2026 mostra cadeados no rail. A versão PM03 mantém `viewer` (rótulo Consulta) com leitura apenas de RoPA. O administrador pode atribuir este papel na área Administração. A interface indicava bloqueio sem um caminho de ação. **Não se trata de módulos ausentes no código**.

## Alterações efetivas nesta correção
- `web/ui.js`: cadeados agora abrem `#access/<modulo>` com orientação e botão **Trocar para conta autorizada**, que encerra a sessão via `/api/auth/logout` antes de levar à tela de login; mensagem no dashboard quando a conta é Consulta; instruções no login (recolhíveis).
- `web/pi.css`: tratamento visual e responsivo do guia, estados de foco, contraste e tema escuro.
- `scripts/preparar-apresentacao.mjs`: prepara banco SQLite de demonstração separado em `dados-apresentacao/` usando o **mesmo bootstrap de administrador seguro** do servidor. Reexecutar não sobrescreve credenciais nem dados.
- `Apresentar-Windows.cmd`: inicializador Windows com `DATA_DIR=dados-apresentacao`, `PORT=4174` e `HOST=127.0.0.1`, abertura privada do arquivo de credenciais gerado e janela do servidor.
- `package.json`: comando `npm run preparar:apresentacao`.
- `.gitignore`: impede inclusão acidental da pasta de apresentação no versionamento.
- `tests/apresentacao.test.js`: testes para bootstrap separado, reutilização de credenciais, login admin, todos os módulos, restrições viewer/anônimo e ligação do guia.

## Passos de uso para o professor (Windows)
1. Extraia o ZIP em um diretório gravável e **abra `Apresentar-Windows.cmd`**. Na primeira execução, ele instala as dependências npm, se necessário.
2. Na primeira execução, use o usuário e a senha do arquivo `dados-apresentacao/primeiro-acesso.txt`, aberto localmente. **Não grave a janela desse arquivo**.
3. Entre em `http://127.0.0.1:4174/#login` como administrador. Observe o perfil Administrador no topo e a navegação com RoPA, Consentimentos, Canal do titular, Incidentes, Relatórios protegidos e Administração, sem cadeados.
4. Cadastre registros fictícios e use as transições da interface. O dashboard recalcula contagens a partir da API. No fim, feche o processo na janela de servidor.
5. O endereço `4173` e o diretório `dados/` originais não são alterados pelo inicializador.

**Se o arquivo `primeiro-acesso.txt` já tiver sido removido**, use o administrador existente da base; o inicializador não recupera nem substitui senhas. O procedimento `npm run recover -- <e-mail>` continua exigindo administração local e verificação apropriada.

## Verificações executadas
- `npm test`: 30/30 testes aprovados com Node.js 22.16.0 (Node.js 24.14+ ainda é a versão mínima declarada para instalação oficial).
- `node --test tests/apresentacao.test.js`: 2/2 testes aprovados.
- O launcher `.cmd` não foi executado em Windows neste ambiente Linux; sua sequência deve ser conferida na máquina da apresentação.

## Segurança e limites
- Nenhum endpoint concede perfil administrativo por causa de uma opção visual, de um clique ou de cadastro público. A nova conta administrativa é criada **somente** por bootstrap em base isolada que não tenha usuários.
- Nenhuma senha está embutida em código/ZIP; o primeiro acesso é gerado aleatoriamente no computador que inicia a base.
- Servidor restrito a `127.0.0.1`, banco fictício separado, sem acesso externo. Não compartilhe `primeiro-acesso.txt`, chaves, cookies, registros e capturas com dados pessoais.
- Fonte Poppins offline ainda requer asset licenciado; zoom/toque físico e teste Windows com Node 24.14+ não foram executados nesta máquina.
