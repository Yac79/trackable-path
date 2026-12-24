@echo off
setlocal EnableExtensions
title Trackable Path - Start

rem Opens the app in a dedicated Microsoft Edge window (preinstalled on Windows 11).
rem No installation: the app is a simple local HTML file.

set "APP=%~dp0index.html"
if not exist "%APP%" (
  echo.
  echo ERROR: index.html not found in the application folder.
  echo Copy or extract the complete Trackable Path folder and try again.
  echo.
  pause
  exit /b 1
)

set "URL=file:///%APP:\=/%"
set "EDGE=%ProgramFiles(x86)%\Microsoft\Edge\Application\msedge.exe"
if not exist "%EDGE%" set "EDGE=%ProgramFiles%\Microsoft\Edge\Application\msedge.exe"

if exist "%EDGE%" (
  start "" "%EDGE%" --app="%URL%" --window-size=1460,980
) else (
  start "" "%APP%"
)
exit /b 0