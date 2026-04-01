# TrainerJerry Development Environment Installer
# Right-click this file → Run with PowerShell
# Must be run as Administrator!

Write-Host "╔════════════════════════════════════════════╗" -ForegroundColor Green
Write-Host "║   TrainerJerry DEV Environment Installer   ║" -ForegroundColor Green
Write-Host "╚════════════════════════════════════════════╝" -ForegroundColor Green
Write-Host ""

# Check if running as Administrator
$isAdmin = ([Security.Principal.WindowsPrincipal] [Security.Principal.WindowsIdentity]::GetCurrent()).IsInRole([Security.Principal.WindowsBuiltInRole] "Administrator")

if (-not $isAdmin) {
    Write-Host "ERROR: This script must be run as Administrator!" -ForegroundColor Red
    Write-Host "Please right-click this file → 'Run with PowerShell' as Administrator" -ForegroundColor Yellow
    Read-Host "Press Enter to exit"
    exit 1
}

Write-Host "Administrator privileges confirmed ✓" -ForegroundColor Green
Write-Host ""

# Function to check if command exists
function Test-Command {
    param($Command)
    $null = Get-Command $Command -ErrorAction SilentlyContinue
    return $?
}

# Check current installations
Write-Host "Checking current installations..." -ForegroundColor Cyan
Write-Host ""

$nodeInstalled = Test-Command "node"
$npmInstalled = Test-Command "npm"
$javaInstalled = Test-Command "java"

Write-Host "Node.js:  $(if ($nodeInstalled) { 'Already Installed ✓' } else { 'NOT INSTALLED' })" -ForegroundColor $(if ($nodeInstalled) { 'Green' } else { 'Yellow' })
Write-Host "npm:      $(if ($npmInstalled) { 'Already Installed ✓' } else { 'NOT INSTALLED' })" -ForegroundColor $(if ($npmInstalled) { 'Green' } else { 'Yellow' })
Write-Host "Java:     $(if ($javaInstalled) { 'Already Installed ✓' } else { 'NOT INSTALLED' })" -ForegroundColor $(if ($javaInstalled) { 'Green' } else { 'Yellow' })

Write-Host ""

# Install Node.js if not present
if (-not $nodeInstalled) {
    Write-Host "Installing Node.js..." -ForegroundColor Cyan
    & choco install nodejs -y --force
    $env:Path = [System.Environment]::GetEnvironmentVariable("Path","Machine") + ";" + [System.Environment]::GetEnvironmentVariable("Path","User")
    Write-Host "Node.js installed ✓" -ForegroundColor Green
} else {
    Write-Host "Node.js already installed, skipping..." -ForegroundColor Gray
}

Write-Host ""

# Install Java if not present
if (-not $javaInstalled) {
    Write-Host "Installing Java OpenJDK 17..." -ForegroundColor Cyan
    & choco install openjdk17 -y --force
    $env:Path = [System.Environment]::GetEnvironmentVariable("Path","Machine") + ";" + [System.Environment]::GetEnvironmentVariable("Path","User")
    Write-Host "Java installed ✓" -ForegroundColor Green
} else {
    Write-Host "Java already installed, skipping..." -ForegroundColor Gray
}

Write-Host ""

# Verify installations
Write-Host "Verifying installations..." -ForegroundColor Cyan
Write-Host ""

if (Test-Command "node") {
    $nodeVersion = & node --version
    Write-Host "✓ Node.js: $nodeVersion" -ForegroundColor Green
} else {
    Write-Host "✗ Node.js not found!" -ForegroundColor Red
}

if (Test-Command "npm") {
    $npmVersion = & npm --version
    Write-Host "✓ npm: $npmVersion" -ForegroundColor Green
} else {
    Write-Host "✗ npm not found!" -ForegroundColor Red
}

if (Test-Command "java") {
    $javaOutput = & java -version 2>&1 | Select-Object -First 1
    Write-Host "✓ Java: $(($javaOutput -split ' ')[1])" -ForegroundColor Green
} else {
    Write-Host "✗ Java not found!" -ForegroundColor Red
}

Write-Host ""
Write-Host "╔════════════════════════════════════════════╗" -ForegroundColor Green
Write-Host "║  Installation Complete!                    ║" -ForegroundColor Green
Write-Host "╚════════════════════════════════════════════╝" -ForegroundColor Green
Write-Host ""

Write-Host "Next Steps:" -ForegroundColor Cyan
Write-Host "1. Close this window"
Write-Host "2. Open a NEW PowerShell window (regular, not admin)"
Write-Host "3. Navigate to: C:\Users\$env:USERNAME\Desktop\TrainerJerry"
Write-Host "4. Run: cd server"
Write-Host "5. Run: npm install"
Write-Host "6. Run: npm start"
Write-Host ""
Write-Host "Backend will start on http://localhost:3000"
Write-Host ""

Read-Host "Press Enter to exit"
