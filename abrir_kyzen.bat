@echo off
chcp 65001 >nul
title KYZEN
cd /d "%~dp0"
set "URL=http://localhost:4173"
rem Si KYZEN ya esta abierto, solo se abre el navegador.
curl -s "%URL%/manifest.webmanifest" 2>nul | findstr /c:"KYZEN" >nul && (start "" "%URL%" & exit /b)
where node >nul 2>nul
if errorlevel 1 (
  echo KYZEN necesita Node.js para abrirse en esta computadora: https://nodejs.org
  pause
  exit /b 1
)
echo Abriendo KYZEN... Deja esta ventana abierta mientras lo usas.
node servidor.mjs --abrir
if errorlevel 1 pause
