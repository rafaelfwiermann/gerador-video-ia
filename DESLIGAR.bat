@echo off
title Desligar o gerador de video
cd /d "%~dp0"
node programa\servidor\ligar.ts --desligar
"%SystemRoot%\System32\timeout.exe" /t 3 >nul 2>nul
exit /b 0
