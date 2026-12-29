param(
    [Parameter(Mandatory=$true)]
    [string]$ProjectPath
)

$ErrorActionPreference = "Stop"
$SourceRoot = Split-Path -Parent $MyInvocation.MyCommand.Path
$TargetRoot = (Resolve-Path $ProjectPath).Path

Write-Host "Installing BookReader skill pack into: $TargetRoot"

$items = @(".agents", "docs", "workflow", "AGENTS.md", "GEMINI.md", "START_HERE.md")
foreach ($item in $items) {
    $src = Join-Path $SourceRoot $item
    $dst = Join-Path $TargetRoot $item

    if (!(Test-Path $src)) { continue }

    if (Test-Path $dst) {
        Write-Warning "Existing target found: $dst"
        Write-Warning "Skipping to avoid overwriting existing project content."
        continue
    }

    Copy-Item -Path $src -Destination $dst -Recurse
    Write-Host "Copied $item"
}

Write-Host ""
Write-Host "Install completed with safe skip behaviour."
Write-Host "Review copied files, then open the project in Antigravity and run /book-reader-next."
Write-Host "No dependencies were installed and no Android SDK was downloaded."
