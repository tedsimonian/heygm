@echo off
setlocal DisableDelayedExpansion
if not defined HEYGM_AXI_BASH (
  echo error: this shell has no Git Bash configured, so %~n0 cannot run
  echo code: NO_CHANNEL
  exit /b 1
)
set "HEYGM_WIN_TOOL=%~n0"
set "HEYGM_WIN_DIR=%~dp0"
set "HEYGM_WIN_SELF=%~f0"
setlocal EnableDelayedExpansion
set "HEYGM_WIN_CMDLINE=!cmdcmdline!"
if /i not "!HEYGM_WIN_CMDLINE!"=="!HEYGM_WIN_CMDLINE: /c=!" goto :from_cmdline
endlocal
"%HEYGM_AXI_BASH%" "%~dp0heygm-studio-shell" --exec "%~dp0heygm-win-launch" --argv %*
exit /b %ERRORLEVEL%
:from_cmdline
"!HEYGM_AXI_BASH!" "!HEYGM_WIN_DIR!heygm-studio-shell" --exec "!HEYGM_WIN_DIR!heygm-win-launch"
exit %ERRORLEVEL%
