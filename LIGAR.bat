@echo off
title Gerador de video
cd /d "%~dp0"
where node >nul 2>nul
if errorlevel 1 goto semnode
if exist "node_modules\hyperframes\package.json" goto navegador
echo Primeira vez: baixando as pecas do programa. Leva cerca de um minuto...
call npm ci --omit=dev
if errorlevel 1 goto seminternet
:navegador
rem Sem ele o programa liga, mas nao desenha os quadros.
if not exist ".cache\navegador\chrome" node programa\instalar-navegador.ts
node programa\servidor\ligar.ts %*
if errorlevel 1 goto erro
exit /b 0

:semnode
echo Falta o Node.js. Instale pelo site nodejs.org e tente de novo.
pause
exit /b 1
:seminternet
echo Nao deu para baixar as pecas. Confira a internet e tente de novo.
pause
exit /b 1
:erro
echo.
echo O programa parou com um erro. Mostre esta janela para a IA.
pause
exit /b 1
