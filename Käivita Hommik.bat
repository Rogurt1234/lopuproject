@echo off
chcp 65001 >nul
title Hommik
where node.exe >nul 2>nul
if errorlevel 1 (
  echo Palun paigalda Node.js 24 LTS: https://nodejs.org/en/download
  pause
  exit /b 1
)
node.exe "%~dp0ops\school.mjs"
if errorlevel 1 pause
