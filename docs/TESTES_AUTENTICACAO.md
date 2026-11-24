# Feedback de testes

23 de novembro de 2026 · Node.js 24.22.3 · npm 11.19.1 · Linux · SQLite · Chromium 140

| Verificação | Resultado |
| --- | --- |
| Dependências e build | `npm install` e `npm run build` concluídos. O pacote contém o `package-lock.json`. |
| Suíte automatizada | `npm test` passou com 30 testes e zero falhas ou casos ignorados. Inclui testes de API, banco, interface e HTTPS. |
| Login e migração | A credencial informada no pedido foi validada em uma base temporária. A migração 004 → 005 preservou a conta, o perfil Administrador e uma sessão válida. Senha incorreta recebeu HTTP 401. |
| Acesso restrito | Cadastro público fechado. A Administração suspendeu e reativou conta. A suspensão bloqueou login local e Google e invalidou sessão e código de recuperação. Uma conta Consulta não conseguiu suspender contas ou acessar módulos restritos. |
| Google | Cliente oficial gerou URL com PKCE, state e nonce. Um provedor de teste cobriu vínculo em duas etapas, retorno expirado, reuso, sessão diferente, login com o papel local e desvínculo após confirmar a senha. |
| SMTP | Foi recebido um código em SMTP local autenticado com STARTTLS. A suíte verificou destinatário, limites, resposta genérica e recusa de código incorreto, expirado ou reutilizado. A redefinição encerrou sessões anteriores e permitiu login com a nova senha. |
| Interface | Playwright passou no modo web local e no build Vite. Cobriu login, recuperação, vínculo Google simulado, menu móvel, dois temas, Administração, cinco jornadas e exportação. O roteiro verificou o painel e a recuperação em larguras móveis. |
| Identidade | A interface e o e-mail exibem Central de Privacidade. A busca em nomes e conteúdo textual do pacote ficou sem ocorrências da identidade anterior. |

## O que depende da sua instalação

Para receber e-mail real e acessar o Google real, configure o provedor SMTP e o aplicativo OAuth conforme o README. Use uma caixa de e-mail real que esteja cadastrada no sistema. O endereço administrativo de demonstração termina em `example.org` e serve apenas para entrar com senha.

Esta validação usou SQLite. Os lançadores Windows e o perfil PostgreSQL/Compose não foram executados nesta rodada.

## Como repetir

```sh
npm install
npm test
npm run build
npx playwright install chromium
npm run test:browser
```

O teste de SMTP usa OpenSSL para gerar um certificado temporário. Para testar a entrada compilada, configure `WEB_BUILD=vite` antes de executar o roteiro de navegador. Ao atualizar uma base existente, preserve `dados/` e suas chaves conforme o README.
