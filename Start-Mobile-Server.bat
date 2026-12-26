@echo off
title Daemonheim Delve — Mobile LAN Server
powershell -NoProfile -ExecutionPolicy Bypass -File "%~dp0serve-lan.ps1"
pause
