@echo off
setlocal
pushd "%~dp0" || exit /b 1
where node >nul 2>&1
if errorlevel 1 (
  echo VNORA requires Node.js 24 or newer with npm. Install it from https://nodejs.org/ and retry.
  popd
  pause
  exit /b 1
)
node scripts\start.mjs %*
set "result=%errorlevel%"
popd
if not "%result%"=="0" pause
exit /b %result%
