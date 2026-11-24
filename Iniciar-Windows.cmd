@echo off
setlocal
cd /d "%~dp0"
where node >nul 2>nul
if errorlevel 1 (
  echo Instale o Node.js 24.14 ou superior e abra este arquivo novamente.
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
echo Abra http://127.0.0.1:4173 no navegador.
echo Consulte dados\primeiro-acesso.txt para entrar.
node --env-file-if-exists=.env server/start.js
pause
