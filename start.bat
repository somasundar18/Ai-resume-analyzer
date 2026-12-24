@echo off
echo Starting Career Pulse Backend and Frontend...
start "Career Pulse Backend" cmd /k "cd /d %~dp0backend && npm.cmd run dev"
start "Career Pulse Frontend" cmd /k "cd /d %~dp0frontend && npm.cmd run dev"
