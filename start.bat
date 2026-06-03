@echo off
title Smart Spending Expense Tracker Launcher
echo =============================================================
echo   🚀 Starting Smart Spending Expense Tracker Setup...
echo =============================================================
echo.
echo 📦 Step 1: Installing full-stack Node.js dependencies...
call npm install
echo.
echo 🌐 Step 2: Starting Express backend server...
echo.
echo -------------------------------------------------------------
echo   Localhost Application URL: http://localhost:3000
echo -------------------------------------------------------------
echo.
echo Launching server window. Press Ctrl+C in the server window to close.
start "Smart Spending Server" cmd /k "node server.js"
timeout /t 3
echo Opening browser to http://localhost:3000...
start http://localhost:3000
echo.
echo Application successfully running!
pause
