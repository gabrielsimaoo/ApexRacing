@echo off
set "GAME_HTML=%~dp0index.html"
set "CHROME_EXE=%ProgramFiles%\Google\Chrome\Application\chrome.exe"
if not exist "%CHROME_EXE%" set "CHROME_EXE=%ProgramFiles(x86)%\Google\Chrome\Application\chrome.exe"
if not exist "%CHROME_EXE%" set "CHROME_EXE=%LocalAppData%\Google\Chrome\Application\chrome.exe"

if exist "%CHROME_EXE%" (
  start "" "%CHROME_EXE%" "%GAME_HTML%"
) else (
  start "" "%GAME_HTML%"
)
