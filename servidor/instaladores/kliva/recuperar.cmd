@echo off
rem Recuperar la contrasena del administrador de Kliva. Hay que ser administrador de esta computadora: Windows pide permiso.
net session >nul 2>&1 || (powershell -NoProfile -Command "Start-Process -FilePath '%~f0' -Verb RunAs" & exit /b)
chcp 65001 >nul
title Kliva
set "KLIVA_DATA=%ProgramData%\Kliva"
"%~dp0node.exe" --disable-warning=ExperimentalWarning "%~dp0app\server\kliva.mjs" --recuperar %*
if not defined KLIVA_SIN_PAUSA pause
