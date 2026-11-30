@echo off
title DZOverlay Local Bridge (TikTok -> OBS)
echo ============================================
echo   DZOverlay Local Bridge - Port 4000
echo ============================================
if not exist node_modules (
  echo Installing dependencies...
  call npm install
)
echo Starting bridge...
node index.js
pause
