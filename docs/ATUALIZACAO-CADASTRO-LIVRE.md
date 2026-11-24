> Documento histórico. A regra de perfil Consulta foi substituída; consulte ATUALIZACAO-ACESSO-COMPLETO.md.

# Atualização — cadastro livre e preparação de hospedagem

## O que mudou
- Cadastro público cria usuário ativo no perfil Consulta e abre sessão imediatamente. Não envia código de confirmação nem exige aprovação. O e-mail não é verificado.
- E-mail duplicado (inclusive com capitalização diferente) retorna 409 e não substitui a conta existente. A API ignora papéis e estados enviados pelo cadastro público.
- Administradores continuam podendo criar, promover, suspender e reativar contas. Contas antigas pendentes continuam pendentes, sem reativação automática.
- Login e cadastro ganharam cartão com melhor contraste, instruções sobre permissões e conferência local de senha. Painel recebeu saudação, indicação do perfil e página de permissões por módulo. A interface mantém os temas e os cinco módulos existentes.
- O servidor verifica tipos de nome e e-mail, acrescenta cabeçalhos de proteção contra enquadramento e desativa permissões desnecessárias do navegador. TLS direto continua funcionando; há modo explícito para proxy HTTPS confiável.
- Integrações opcionais Google/SMTP são carregadas apenas quando configuradas. Recuperação de senha por e-mail continua opcional e independente do cadastro.
- Chaves de criptografia podem ser fornecidas por variável de ambiente para manter dados legíveis em hospedagens com disco efêmero e PostgreSQL externo.

## Teste local
Extraia em nova pasta, use Node.js 24.14+ e execute Iniciar-Windows.cmd. Abra http://127.0.0.1:4173. Crie uma conta com um e-mail fictício único; o painel deve abrir automaticamente. Saia e entre de novo com a mesma senha. Use dados fictícios. O administrador inicial fica em dados/primeiro-acesso.txt. Para preservar uma instalação anterior, pare o servidor e faça backup conjunto da pasta dados, incluindo banco e chaves; não misture bancos com chaves de outra instalação.

## Preparação para Render (configuração a validar na hospedagem)
- Serviço web Node, comando de build `npm ci` e comando de start `npm start`. O front-end padrão é servido diretamente pelo Node; Vite não é obrigatório.
- Variáveis: HOST=0.0.0.0, NODE_ENV=production, TRUST_HTTPS_PROXY=true, INITIAL_ADMIN_EMAIL (seu e-mail administrativo), INITIAL_ADMIN_PASSWORD (senha exclusiva forte). Use a porta fornecida pelo ambiente. O modo proxy só deve ser usado atrás do proxy HTTPS confiável da hospedagem, sem exposição direta da porta HTTP.
- Para persistência, configure DATABASE_URL para PostgreSQL persistente com TLS quando necessário e CENTRAL_KEYS_JSON como segredo. Gere uma única vez em um terminal privado: `node -e "console.log(JSON.stringify(Array.from({length:3},()=>require('node:crypto').randomBytes(32).toString('hex'))))"`. Copie o array inteiro para a variável, sem publicá-lo, e preserve o valor. Em uma base já existente, use exatamente as chaves originais de keys.json. Alternativamente, configure DATA_DIR em um volume persistente, mantendo banco SQLite e chaves juntos.
- Nunca envie .env, dados/, dados-apresentacao/, credenciais ou chaves ao GitHub. O cadastro livre permite que qualquer pessoa consulte o RoPA compartilhado, portanto use exclusivamente conteúdo fictício de demonstração. Não é um ambiente multiempresa isolado.
- Use /api/health para checagem de saúde. Verifique o login, cadastro, persistência após reinício e permissões na URL HTTPS pública antes de compartilhar com professores.
- SMTP e Google só funcionam com configuração real; não são necessários para cadastro livre.

## Resultado de verificação desta atualização
Ambiente local de verificação: Node.js 22.16.0, SQLite e OpenSSL. A versão mínima oficial do projeto permanece 24.14+. Foram executados 30 testes (30 passaram, 0 falharam), incluindo API, cadastro imediato, duplicidade, proteção contra alteração de perfil, suspensão, sessões, regras dos módulos, TLS, recursos locais, verificações estáticas da interface e persistência das chaves externas. O relatório bruto está em evidencias/testes-atualizacao.txt.

Não foi possível instalar as dependências externas neste ambiente (pacotes ausentes do cache; tentativa de instalação online não concluída). Por isso, não foram executados os testes de SMTP/Google, Playwright, build Vite, PostgreSQL ou uma implantação no Render. Não foi possível obter auditoria atualizada das dependências; os dois alertas de segurança vistos na instalação do usuário continuam pendentes de investigação. Não há alegação de correção desses alertas ou de homologação visual. Execute npm ci e npm test na máquina com acesso ao registro npm, e npm audit para investigar as versões vulneráveis antes de disponibilizar publicamente.
