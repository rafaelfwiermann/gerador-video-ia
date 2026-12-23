@echo off
rem Abre o prototipo no Google Chrome.
set "CHROME=%ProgramFiles%\Google\Chrome\Application\chrome.exe"
if not exist "%CHROME%" set "CHROME=%LocalAppData%\Google\Chrome\Application\chrome.exe"
if exist "%CHROME%" (start "" "%CHROME%" "%~dp0index.html") else (echo Nao encontrei o Google Chrome neste computador. & pause)
