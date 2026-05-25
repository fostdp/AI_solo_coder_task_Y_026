@echo off
chcp 65001 >nul
title 蝉鸣合唱同步模拟系统

echo ============================================================
echo     __        __   _       _            
echo     \ \      / /__(_)_ __ | |_ __ _ ___ 
echo      \ \ /\ / / _ \ | '_ \| __/ _` / __|
echo       \ V  V /  __/ | | | | || (_| \__ \
echo        \_/\_/ \___|_|_| |_|\__\__,_|___/
echo.
echo       蝉鸣合唱同步模拟系统 v1.0.0
echo ============================================================
echo.

echo [1/3] 检查Node.js环境...
node --version >nul 2>&1
if %errorlevel% neq 0 (
    echo   ❌ 未安装Node.js，请先安装Node.js 14.0或更高版本
    echo      下载地址: https://nodejs.org/
    pause
    exit /b 1
)
echo   ✅ Node.js环境正常
echo.

echo [2/3] 检查依赖包...
if not exist "node_modules" (
    echo   📦 安装依赖包...
    call npm install
    if %errorlevel% neq 0 (
        echo   ❌ 依赖安装失败
        pause
        exit /b 1
    )
    echo   ✅ 依赖安装完成
) else (
    echo   ✅ 依赖已安装
)
echo.

echo [3/3] 启动服务...
echo.
echo 🌐 前端页面: http://localhost:3000/index.html
echo 📊 API文档: 查看 API_DOCS.md
echo 🔧 配置文件: .env.example 可复制为 .env 修改
echo.
echo 按 Ctrl+C 停止服务
echo ============================================================
echo.

node server.js

pause
