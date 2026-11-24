@echo off
setlocal
cd /d "%~dp0"
where node >nul 2>nul
if errorlevel 1 (
  echo Instale Node.js 24.14 ou superior.
  pause
  exit /b 1
)
if not exist "node_modules\nodemailer\package.json" goto instalar
if not exist "node_modules\google-auth-library\package.json" goto instalar
goto dependencias_prontas
:instalar
call npm install
if errorlevel 1 (
  echo Falha ao instalar as dependencias.
  pause
  exit /b 1
)
:dependencias_prontas
REM Porta e pasta proprias: nao alteram a sessao e os registros da instalacao normal.
set "DATA_DIR=%~dp0dados-apresentacao"
set "PORT=4174"
set "HOST=127.0.0.1"
REM Ignora a configuracao externa de banco/servidor para a demonstracao local.
set "DATABASE_URL="
set "CENTRAL_KEYS_JSON="
set "TRUST_HTTPS_PROXY="
set "HTTP_ENGINE="
set "WEB_BUILD="
set "NODE_ENV="
set "TLS_CERT="
set "TLS_KEY="
echo.
echo === PI - Acesso completo para apresentacao ===
echo Preparando banco separado e uma conta Administrador autentica...
node scripts/preparar-apresentacao.mjs
if errorlevel 1 (
  echo Falha ao preparar a base de apresentacao.
  pause
  exit /b 1
)
if exist "%DATA_DIR%\primeiro-acesso.txt" (
  echo As credenciais iniciais serao abertas localmente no Bloco de Notas.
  start "" notepad.exe "%DATA_DIR%\primeiro-acesso.txt"
)
echo.
echo Use o login Administrador para visualizar os CINCO modulos.
echo Endereco: http://127.0.0.1:4174/#login
echo Mantenha esta janela aberta durante o video. Ctrl+C encerra o servidor.
echo.
start "PI - Servidor de apresentacao" cmd /k "node server/start.js"
REM Aguarda brevemente o servidor antes de abrir o navegador.
timeout /t 2 /nobreak >nul
start "" "http://127.0.0.1:4174/#login"
echo Se a pagina nao abrir, confira a janela PI - Servidor de apresentacao.
echo Para encerrar a demonstracao, pressione Ctrl+C na janela do servidor.
