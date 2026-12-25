@echo off
rem Windows counterpart of newbound.sh: build if needed and run from this folder.
setlocal
cd /d "%~dp0"
rem A running newbound.exe - another instance, or the `newbound mcp` tools a
rem Claude Code session starts - is locked, so cargo could not replace it.
rem Windows does allow renaming it: move each image aside and put an unlocked
rem copy, timestamp kept, in its place, so an unchanged build stays fresh.
rem cargo links into build\newbound\<hash>\out\ (deps\ before cargo 1.100) and
rem hard-links the result to target\release\; a hard link shares the lock, so
rem every name of the image moves.
set "REL=target\release"
if not exist "%REL%" goto run
call :park "%REL%\newbound.exe"
for %%F in ("%REL%\deps\newbound-*.exe") do call :park "%%~F"
for /d %%D in ("%REL%\build\newbound\*") do call :park "%%~D\out\newbound.exe"
goto run

:park
if not exist "%~1" goto :eof
del /q "%~1.old-*" >nul 2>&1
set "PARK=%~1.old-launcher-%RANDOM%%RANDOM%"
move /y "%~1" "%PARK%" >nul 2>&1 || goto :eof
copy /y "%PARK%" "%~1" >nul
goto :eof

:run
cargo run --release --features=serde_support %*
