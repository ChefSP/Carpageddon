@echo off
start "" http://localhost:3000
node "%~dp0dist\server.js"
pause
