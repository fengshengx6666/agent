@echo off
echo ========================================
echo   学研汇 · 在线学习平台 AI 助手
echo   启动后端 (3001) + 前端 (5173)
echo ========================================

cd /d "%~dp0"

echo [1/2] 启动后端...
start "学研汇-后端" cmd /k "cd /d %~dp0backend && npm run dev"

echo [2/2] 启动前端...
start "学研汇-前端" cmd /k "cd /d %~dp0frontend && npm run dev"

echo.
echo 后端: http://localhost:3001
echo 前端: http://localhost:5173
echo.
echo 两个窗口已打开，关闭窗口即可停止服务。