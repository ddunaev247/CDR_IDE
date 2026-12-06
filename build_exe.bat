@echo off
chcp 65001 > nul
set CSC="C:\Windows\Microsoft.NET\Framework64\v4.0.30319\csc.exe"
if not exist %CSC% (
  set CSC="C:\Windows\Microsoft.NET\Framework\v4.0.30319\csc.exe"
)

echo [CDR_IDE] Compiling standalone CDR_IDE.exe with .NET Framework csc.exe...
%CSC% /nologo /target:exe /optimize+ /platform:anycpu ^
  /r:System.Web.Extensions.dll ^
  /res:index.html,cdr_index.html ^
  /res:static\style.css,cdr_style.css ^
  /res:static\app.js,cdr_app.js ^
  /res:config\default_schema.json,cdr_default_schema.json ^
  /out:CDR_IDE.exe ^
  launcher\CdrIdeLauncher.cs

if %errorlevel% neq 0 (
  echo [ERROR] Build failed!
  exit /b %errorlevel%
)

echo [OK] Built CDR_IDE.exe successfully.
