@echo off
setlocal EnableExtensions EnableDelayedExpansion
cd /d "%~dp0"

set "TOOLS_DIR=%~dp0ondemand_tools"
set "CFG_FILE=%TOOLS_DIR%\config.json"
set "OFFLINE_DIR=%~dp0python_installer"
set "PY_EXE="
set "PYW_EXE="

call :FIND_PYTHON
if defined PY_EXE goto :RUN_APP

echo [INFO] Python environment not detected.
call :INSTALL_PYTHON
call :FIND_PYTHON
if not defined PY_EXE (
    echo [ERROR] Python is still not available. Please install Python 3.10+ and retry.
    pause
    exit /b 1
)

:RUN_APP
for %%I in ("%PY_EXE%") do set "PY_DIR=%%~dpI"
if exist "%PY_DIR%pythonw.exe" set "PYW_EXE=%PY_DIR%pythonw.exe"

if "%~1"=="" (
    "%PY_EXE%" -c "import webview" >nul 2>&1
    if errorlevel 1 (
        echo [INFO] pywebview not detected. Installing pywebview via pip...
        "%PY_EXE%" -m pip install pywebview
        if errorlevel 1 (
            echo [ERROR] Failed to install pywebview. Please run: pip install pywebview
            pause
            exit /b 1
        )
    )
    if defined PYW_EXE (
        start "" "%PYW_EXE%" "%TOOLS_DIR%\gui.py"
        exit /b 0
    )
    start "" "%PY_EXE%" "%TOOLS_DIR%\gui.py"
    exit /b 0
)

"%PY_EXE%" "%TOOLS_DIR%\sync_workshop_maps.py" %*
set "RC=%ERRORLEVEL%"
endlocal
exit /b %RC%

:FIND_PYTHON
set "PY_EXE="

:: 1. Check python_exe in config.json
if exist "%CFG_FILE%" (
    for /f "usebackq delims=" %%P in (`powershell -NoProfile -Command "try { $c = Get-Content -Raw -Encoding UTF8 -LiteralPath $env:CFG_FILE | ConvertFrom-Json; if ($c.python_exe -and (Test-Path -LiteralPath $c.python_exe)) { $c.python_exe } } catch {}" 2^>nul`) do (
        call :VERIFY_PY "%%~P" && exit /b 0
    )
)

:: 2. Check PATH python
for /f "delims=" %%P in ('where python 2^>nul') do (
    call :VERIFY_PY "%%~P" && exit /b 0
)

:: 3. Check py launcher
for /f "delims=" %%P in ('py -3 -c "import sys; print(sys.executable)" 2^>nul') do (
    call :VERIFY_PY "%%~P" && exit /b 0
)

:: 4. Check common install directories
for %%D in ("%LOCALAPPDATA%\Programs\Python" "%ProgramFiles%\Python" "%ProgramFiles%\Python314" "%ProgramFiles%\Python313" "%ProgramFiles%\Python312" "%ProgramFiles%\Python311" "%ProgramFiles%\Python310") do (
    if exist "%%~D" (
        for /f "delims=" %%P in ('dir /b /s "%%~D\python.exe" 2^>nul') do (
            call :VERIFY_PY "%%~P" && exit /b 0
        )
    )
)

:: 5. Check registry
for %%R in ("HKCU\Software\Python\PythonCore" "HKLM\Software\Python\PythonCore" "HKLM\Software\WOW6432Node\Python\PythonCore") do (
    for /f "delims=" %%K in ('reg query %%R 2^>nul') do (
        for /f "tokens=2,*" %%A in ('reg query "%%K\InstallPath" /ve 2^>nul') do (
            if exist "%%~Bpython.exe" (
                call :VERIFY_PY "%%~Bpython.exe" && exit /b 0
            )
        )
    )
)
exit /b 1

:VERIFY_PY
set "CAND=%~1"
if not exist "%CAND%" exit /b 1
echo "%CAND%" | findstr /I /C:"\WindowsApps\" >nul && exit /b 1
for %%F in ("%CAND%") do (
    if /i "%%~nxF"=="pythonw.exe" (
        if exist "%%~dpFpython.exe" set "CAND=%%~dpFpython.exe"
    )
)
"%CAND%" -c "import sys; assert sys.version_info >= (3, 10)" >nul 2>&1
if errorlevel 1 exit /b 1
set "PY_EXE=%CAND%"
exit /b 0

:INSTALL_PYTHON
set "INST_EXE="
if exist "%OFFLINE_DIR%\python-*.exe" (
    for /f "delims=" %%F in ('dir /b /o:-n "%OFFLINE_DIR%\python-*.exe" 2^>nul') do (
        if not defined INST_EXE set "INST_EXE=%OFFLINE_DIR%\%%F"
    )
)

if defined INST_EXE (
    echo [INFO] Found offline Python installer: "%INST_EXE%"
    echo [INFO] Installing Python silently ^(PrependPath=1^), please wait...
    start /wait "" "%INST_EXE%" /quiet InstallAllUsers=0 PrependPath=1 Include_test=0
    if errorlevel 1 (
        echo [WARN] Silent install returned non-zero. Launching interactive installer...
        start /wait "" "%INST_EXE%" PrependPath=1
    )
    exit /b 0
)

echo [INFO] No offline installer found in "%OFFLINE_DIR%".
set /p "ANS=Download and install Python 3.14.0 (64-bit) from python.org? [Y/n]: "
if /i "%ANS%"=="n" exit /b 1

if not exist "%OFFLINE_DIR%" mkdir "%OFFLINE_DIR%"
set "DL_URL=https://www.python.org/ftp/python/3.14.0/python-3.14.0-amd64.exe"
set "DL_FILE=%OFFLINE_DIR%\python-3.14.0-amd64.exe"
echo [INFO] Downloading %DL_URL% ...
powershell -NoProfile -Command "[Net.ServicePointManager]::SecurityProtocol = [Net.SecurityProtocolType]::Tls12; Invoke-WebRequest -Uri '%DL_URL%' -OutFile '%DL_FILE%'"
if not exist "%DL_FILE%" (
    echo [ERROR] Download failed.
    exit /b 1
)
echo [INFO] Installing Python silently...
start /wait "" "%DL_FILE%" /quiet InstallAllUsers=0 PrependPath=1 Include_test=0
exit /b 0
