@echo off
REM Render script for Windows (requires RicksClips-Engine 3.0.1 plugin installed)
REM Usage: render_now.bat C:\path\to\ricksclips-engine-3.0.1 [2k|1080p]
set PLUGIN=%~1
if "%PLUGIN%"=="" set PLUGIN=%USERPROFILE%\RicksClips\plugin
set QUALITY=%~2
if "%QUALITY%"=="" set QUALITY=2k
set SHORT_DIR=%~dp0

if not exist "%PLUGIN%\scripts\render.mjs" (
  echo ERROR: Could not find "%PLUGIN%\scripts\render.mjs"
  echo Usage: render_now.bat C:\path\to\ricksclips-engine-3.0.1 2k
  exit /b 1
)

node "%PLUGIN%\scripts\project.mjs" quality "%SHORT_DIR%" %QUALITY%
node "%PLUGIN%\scripts\render.mjs" stills "%SHORT_DIR%" --at 0.8,10.2,14.0,27.0,34.8,45.0,61.0
node "%PLUGIN%\scripts\render.mjs" video "%SHORT_DIR%"
echo Done! Output saved at: %SHORT_DIR%final.mp4
