@echo off
setlocal EnableExtensions
cd /d "%~dp0"

:: ==============================================================================
:: L4D2 Dedicated Server Startup Script (with On-Demand Map Junction Helper)
:: Place this file in your L4D2 server root directory (same folder as srcds.exe).
:: ==============================================================================

:: Optional: set path to steamcmd.exe for auto-updating SRCDS (leave empty to skip)
:: Example: set "STEAMCMD_EXE=D:\steamcmd\steamcmd.exe"
set "STEAMCMD_EXE="

:: Optional: manually specify python.exe (leave empty to auto-detect from PATH)
set "PY_EXE="

:: Server launch parameters
set "SERVER_PORT=27015"
set "MAX_PLAYERS=16"
set "START_MAP=c1m1_hotel"
set "TICKRATE=100"

if not defined PY_EXE (
    for /f "delims=" %%P in ('where python 2^>nul') do (
        if not defined PY_EXE (
            echo "%%~P" | findstr /I /C:"\WindowsApps\" >nul
            if errorlevel 1 (
                "%%~P" -c "import sys; assert sys.version_info >= (3, 10)" >nul 2>&1
                if not errorlevel 1 set "PY_EXE=%%~P"
            )
        )
    )
)
if not defined PY_EXE (
    for /f "delims=" %%P in ('py -3 -c "import sys; print(sys.executable)" 2^>nul') do (
        if not defined PY_EXE (
            "%%~P" -c "import sys; assert sys.version_info >= (3, 10)" >nul 2>&1
            if not errorlevel 1 set "PY_EXE=%%~P"
        )
    )
)

cls
echo Protecting srcds from crashes...
title srcds l4d2

:srcds
if defined STEAMCMD_EXE (
    if exist "%STEAMCMD_EXE%" (
        echo (%time%) Checking L4D2 server updates via SteamCMD...
        "%STEAMCMD_EXE%" -autoupdate +force_install_dir "%~dp0." +login anonymous +app_update 222860 +quit
    )
)

echo (%time%) Starting on-demand map helper...
if defined PY_EXE (
    if exist "%~dp0ondemand_tools\junction_helper.py" (
        start /min "L4D2 OnDemand Map Helper" "%PY_EXE%" "%~dp0ondemand_tools\junction_helper.py" --follow-srcds
    ) else (
        echo [WARN] Not found: "%~dp0ondemand_tools\junction_helper.py"
        echo [WARN] Please set your Server Dir once in l4d2_ondemand_maps GUI to auto-sync it.
    )
) else (
    echo [WARN] Python not found in PATH; please set PY_EXE in this script.
)

echo (%time%) Starting srcds.exe...
start /wait /high srcds.exe -console -usegh -nomessagebox -nocrashdialog -num_edicts 8192 -game left4dead2 -maxplayers %MAX_PLAYERS% +sv_setmax %MAX_PLAYERS% +map %START_MAP% -ip 0.0.0.0 -port %SERVER_PORT% +exec server.cfg -tickrate %TICKRATE% +mat_queue_mode 2 +con_logfile "console.log"

echo (%time%) WARNING: srcds closed or crashed, restarting...
goto srcds
