param([Parameter(Mandatory)][string]$Output)

$ErrorActionPreference = 'Stop'
$framework = Join-Path $env:WINDIR 'Microsoft.NET\Framework64\v4.0.30319'
$compiler = Join-Path $framework 'csc.exe'
$Output = $ExecutionContext.SessionState.Path.GetUnresolvedProviderPathFromPSPath($Output)
$parent = Split-Path -Parent $Output
if (!(Test-Path -LiteralPath $parent)) { [IO.Directory]::CreateDirectory($parent) | Out-Null }
$files = 'System.Core.dll', 'System.Drawing.dll', 'System.Windows.Forms.dll', 'System.Net.Http.dll',
    'System.Runtime.Serialization.dll', 'System.Security.dll'
$references = $files | ForEach-Object { '/reference:' + (Join-Path $framework $_) }
$manifest = Join-Path $PSScriptRoot 'app.manifest'
$icon = Join-Path (Split-Path -Parent (Split-Path -Parent $PSScriptRoot)) 'favicon.ico'
& $compiler /nologo /target:winexe /optimize+ /codepage:65001 "/out:$Output" "/win32manifest:$manifest" "/win32icon:$icon" @references (Join-Path $PSScriptRoot 'Program.cs')
if ($LASTEXITCODE -ne 0) { throw 'Could not build Rappels iKamy.' }
Write-Output $Output
