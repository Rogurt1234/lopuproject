@echo off
chcp 65001 >nul
title Peata Hommik
where node.exe >nul 2>nul
if errorlevel 1 (
  echo Node.js: https://nodejs.org/en/download
  pause
  exit /b 1
)
node.exe "%~dp0ops\school.mjs" --stop
if errorlevel 1 pause
