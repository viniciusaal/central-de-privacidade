> Atualização atual: veja [Acesso completo](docs/ATUALIZACAO-ACESSO-COMPLETO.md). As contas comuns podem usar todos os módulos com isolamento dos próprios registros.

# Central de Privacidade

**Atualização: cadastro livre e acesso imediato.** Veja [as melhorias, resultados de testes e preparação para hospedagem](docs/ATUALIZACAO-CADASTRO-LIVRE.md).

## ACESSO LIBERADO PARA APRESENTAÇÃO — leia primeiro

**O cadastro livre libera os cinco módulos.** O perfil Usuário possui espaço individual; somente administradores gerenciam contas e permissões.

**Jeito mais fácil no Windows (sem mexer nos seus registros atuais):**

1. Extraia o ZIP em uma pasta e execute **`Apresentar-Windows.cmd`** (Node.js 24.14+).
2. O programa prepara a pasta local **`dados-apresentacao/`** com um banco separado, gera o administrador inicial com senha aleatória na primeira execução e abre `primeiro-acesso.txt` no Bloco de Notas, somente no próprio computador.
3. Acesse **http://127.0.0.1:4174/#login**, entre com as credenciais dessa janela e confirme que o perfil é **Administrador**. Os cinco módulos, Administração e operações reais ficam disponíveis conforme os estados.
4. Mantenha a janela de servidor aberta para gravar o vídeo. Não mostre a senha na gravação. Não distribua a pasta `dados-apresentacao/`. Se já existir uma base de apresentação, o inicializador não altera a conta nem seus registros.

O endereço tradicional `http://127.0.0.1:4173` continua disponível pelo `npm start` e mantém a base `dados/` e seus perfis originais. As contas existentes do antigo perfil Consulta passam a exibir Usuário e têm acesso aos cinco módulos, limitado aos próprios registros.

**macOS / Linux ou terminal:** execute `npm run preparar:apresentacao`, abra privadamente `dados-apresentacao/primeiro-acesso.txt`, depois execute `DATA_DIR=dados-apresentacao PORT=4174 npm start` e acesse a porta 4174. Com dados sensíveis ou fora de localhost, esta modalidade não é adequada.

Consulte também [docs/ACESSO_APRESENTACAO.md](docs/ACESSO_APRESENTACAO.md) para verificações e limitações.


Projeto Integrador · Módulo 15 · Governança de dados. Aplicação acadêmica para demonstração com informações fictícias. As cinco jornadas usam uma API e um banco persistente. A primeira abertura cria um administrador e deixa os módulos vazios.

## Interface desta versão

**Visão geral** mostra os registros mais recentes e as filas disponíveis ao seu perfil. Clique em uma fila para abrir a listagem filtrada. Os totais e as situações vêm do banco de dados. Consulte a [revisão do projeto](docs/REVISAO_DO_PROJETO.md) para ver as mudanças e os próximos passos.

## Começar pelo Windows

1. Extraia o ZIP inteiro em uma pasta onde sua conta possa gravar arquivos.
2. Com **Node.js 24.14 ou superior**, abra **Iniciar-Windows.cmd**. Mantenha o terminal aberto durante a apresentação.
3. Abra **http://127.0.0.1:4173**. O arquivo **dados/primeiro-acesso.txt** contém o e-mail e a senha aleatória criados para esta instalação.
4. Entre, abra **Operações de tratamento** e clique em **Novo registro**. Use o roteiro em **docs/Apresentacao.pdf** para percorrer as outras jornadas.

No macOS, Linux ou terminal Windows, dentro da pasta do projeto, execute:

~~~sh
npm install
npm start
~~~

Depois de instalar as dependências, o acesso local por senha funciona sem Docker. As integrações com Google e SMTP precisam de conexão com seus provedores. A versão mínima decorre do SQLite incorporado ao Node. Para encerrar, pressione Ctrl+C. Reiniciar na mesma pasta recupera os dados. O endereço HTTP padrão aceita acesso apenas no próprio computador. Permissões de arquivos em Windows devem ser administradas também pela ACL da pasta do usuário.

## Primeiro acesso e contas

O administrador cria usuários, consulta a matriz de permissões e altera os papéis na tela Administração. Na tela de login, **Criar conta** cadastra e inicia a sessão imediatamente com perfil **Usuário**, sem aprovação nem confirmação de e-mail. Contas antigas pendentes ainda podem ser aprovadas em Administração. O envio do cadastro não comprova a titularidade do e-mail. Contas e perfis já cadastrados são preservados na atualização. Use **Suspender acesso** para impedir novas entradas e encerrar as sessões daquela conta. **Reativar acesso** permite novo login sem recriar a conta. Operador trabalha com RoPA, solicitações e consentimentos. O encarregado também confere vínculos, investiga incidentes e revisa relatórios. Usuário cria, consulta, executa as ações previstas de cada módulo e pode retirar seus próprios registros da área ativa por exclusão lógica (histórico preservado). Administrador e perfis de equipe atribuídos pelo administrador mantêm seus acessos de trabalho. Trocar o perfil tem efeito na requisição seguinte. Um administrador não pode rebaixar a própria conta.

Para atualizar uma instalação, encerre o servidor, guarde uma cópia do banco e das chaves e mantenha a mesma pasta `dados/` ou a mesma configuração PostgreSQL ao iniciar o código novo. A migração é automática. A senha existente continua valendo. Para uma instalação vazia, `INITIAL_ADMIN_EMAIL` e `INITIAL_ADMIN_PASSWORD` podem ser definidos no `.env`. Quando a senha é omitida, consulte `dados/primeiro-acesso.txt`.

### Login com Google

1. Copie `.env.example` para `.env`. No Console do Google Cloud, configure a tela de consentimento e crie um cliente OAuth do tipo **Aplicativo da Web**. Se ele estiver no modo de teste, adicione os endereços de teste conforme as opções do projeto.
2. Cadastre exatamente a URI de redirecionamento usada em `GOOGLE_REDIRECT_URI`. Para a instalação local padrão, use `http://127.0.0.1:4173/api/auth/google/callback`. Abra o PI nessa mesma origem. Para acesso externo, use a URL HTTPS da instalação.
3. Preencha `GOOGLE_CLIENT_ID` e `GOOGLE_CLIENT_SECRET` no `.env` e reinicie o servidor.
4. Entre com o e-mail e a senha do PI. Em **Minha conta**, confirme a senha atual e clique em **Vincular conta Google**. Ao voltar do Google, clique em **Confirmar vínculo** na mesma sessão. Depois use **Entrar com Google**. O vínculo conserva o perfil do PI e pode ser removido em **Minha conta** com a senha atual. Ao desvincular, o sistema encerra todas as sessões da conta. O e-mail usado para recuperar a senha continua sendo o cadastrado no PI.

Consulte a [documentação de configuração do Google OpenID Connect](https://developers.google.com/identity/openid-connect/openid-connect).

### Recuperação de senha por e-mail

1. Preencha `SMTP_HOST`, `SMTP_PORT`, `SMTP_SECURE`, `SMTP_FROM` e, se exigidos pelo provedor, `SMTP_USER` e `SMTP_PASS`. Use a credencial de SMTP do provedor e um remetente autorizado. A porta 587 usa `SMTP_SECURE=false` com STARTTLS obrigatório. A porta 465 usa `SMTP_SECURE=true`.
2. Reinicie o servidor. Em **Esqueceu a senha?**, solicite o código para o **e-mail cadastrado no PI**. O código expira após 15 minutos, só funciona uma vez e, ao trocar a senha, as sessões anteriores são encerradas. O sistema limita o envio para a mesma conta a um pedido por minuto e cinco pedidos a cada hora.
3. Use uma caixa de e-mail real. O endereço de demonstração `admin@example.org` não recebe o código. Em uma base existente, a Administração pode criar um usuário com o e-mail real e atribuir o perfil necessário. Em uma base vazia, configure esse e-mail em `INITIAL_ADMIN_EMAIL`.

A administração local ainda pode emitir um código pelo terminal após confirmar a identidade da pessoa. Na porta 4174, abra o CMD na pasta do projeto e configure `set "DATA_DIR=dados-apresentacao"` antes de recuperar. Na porta 4173 padrão, o comando usa a pasta `dados/`. O botão **Já tenho o código** aceita esse código. Após trocar a senha inicial gerada automaticamente, remova `primeiro-acesso.txt`.

~~~sh
npm run recover -- email-cadastrado@example.org
~~~

## Onde está cada entrega

| Arquivo | Conteúdo |
|---|---|
| docs/Apresentacao.pdf | Apresentação acadêmica em seis telas |
| docs/DEMONSTRACAO.md | Roteiro de operação com exemplos para as cinco jornadas |
| docs/IMPLEMENTACAO.md | Os 24 cartões na ordem das sprints, requisitos e limites |
| docs/CONTRATOS.md | Matriz das interfaces, ações, API e erros |
| docs/QUALIDADE.md | Cobertura dos 40 cenários, execução e pendências |
| docs/TESTES_AUTENTICACAO.md | Resultado dos testes desta atualização |
| server/migrations/ | Esquema e registro de migrações aplicadas |
| server/, web/, frontend/ | API, regras, interface e entrada React/TypeScript |
| tests/ | Suíte do banco/API, contrato da interface, TLS e roteiro Playwright |

## Repetir as verificações

~~~sh
npm test
~~~

A suíte inicia serviços efêmeros, usa contas fictícias e remove seus próprios bancos. OpenSSL habilita o teste de transporte. Se estiver ausente, o executor informa o teste ignorado. Para executar o roteiro visual em uma máquina com navegador:

~~~sh
npm install
npx playwright install chromium
npm run test:browser
~~~

CHROMIUM_PATH aceita o caminho de um Chromium instalado. EVIDENCE_DIR permite salvar capturas sintéticas e o arquivo baixado. Para testar no PostgreSQL, configure TEST_DATABASE_URL para um **banco de testes** com permissão de criar schemas, instale as dependências e rode npm test. Os casos de domínio usam um schema exclusivo e o removem ao terminar. O ensaio de falha induzida com trigger é específico de SQLite.

## Perfil Express, React/Vite e PostgreSQL

O ZIP recebido continha as telas de protótipo. O servidor, os contratos e o banco foram construídos nesta versão. O perfil leve e o perfil com PostgreSQL usam os mesmos formulários, validação, autorização, migrações e serviços de domínio. No perfil Vite, a entrada React/TypeScript monta a interface compartilhada. No perfil leve, o navegador carrega diretamente os módulos JavaScript, e o servidor HTTP nativo atende os pedidos.

1. Instale **Node 24.14+** e PostgreSQL e crie um banco dedicado. O usuário do banco precisa aplicar as migrações no primeiro início.
2. Copie **.env.example** para **.env**. Configure **DATABASE_URL**, **HTTP_ENGINE=express** e **WEB_BUILD=vite**. Para conexão remota com o banco, configure TLS com validação do certificado.
3. Execute os comandos abaixo. A compilação gera **dist/**, e a API serve a mesma origem da interface.

~~~sh
npm install
npm run build
npm start
~~~

Alternativa com Compose para demonstração local: em **.env**, defina **DB_PASSWORD** como um segredo aleatório de caracteres alfanuméricos. Disponibilize **certs/cert.pem** e **certs/key.pem**, legíveis pelo usuário node do contêiner. Execute **docker compose up --build** e abra **https://localhost:4173** usando um certificado confiável para localhost. Consulte o primeiro acesso com **docker compose exec app cat /app/dados/primeiro-acesso.txt** em um terminal privado. A rede do Compose é interna ao projeto para o banco e usa transporte SQL sem TLS nesse exemplo local. O mapeamento da porta da aplicação está restrito ao loopback. Esses perfis de implantação ainda exigem teste em máquina com PostgreSQL e Docker.

## Dados, proteção e restauração

A sessão usa cookie HttpOnly/SameSite e expira após oito horas. Em HTTPS, o cookie também recebe Secure. O processo exige TLS direto ou TRUST_HTTPS_PROXY=true atrás de um proxy HTTPS confiável para exposição externa ou produção. O teste local confere o certificado de teste e o protocolo negociado. HTTP local destina-se a dados fictícios.

O conteúdo de registros, históricos, prévias, recibos de repetição e identidades é cifrado com AES-256-GCM antes de ir ao banco. O índice de e-mail usa HMAC. Senhas usam scrypt com salt por conta. Protocolos, tipos de módulo, estados, identificadores internos, datas e relações permanecem disponíveis ao banco. As três chaves são geradas na instalação. A chave de pseudônimo é distinta da chave dos dados e do índice de e-mail.

Para copiar a demonstração SQLite, encerre o servidor e faça uma cópia privada da pasta **dados/** inteira, inclusive chaves e eventuais arquivos auxiliares. Para restaurar, use a cópia em outra pasta e configure DATA_DIR para ela antes de iniciar o mesmo código. No PostgreSQL, preserve também o backup do banco correspondente ao conjunto de chaves. A perda das chaves impede a leitura do conteúdo. Armazene o backup das chaves separado do backup do banco e restrinja o acesso ao sistema operacional. Criptografia integral do volume, cofre de chaves, rotação, restauração PostgreSQL, retenção e revisão institucional precisam de validação antes de qualquer implantação com dados reais.

Migrações aplicadas ficam em schema_versions. Para reverter uma migração com segurança nesta versão, restaure em ambiente separado o backup anterior junto ao código correspondente e valide antes de substituir uma instalação. O projeto não executa exclusão automática de dados de titulares.

