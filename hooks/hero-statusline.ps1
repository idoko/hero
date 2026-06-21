$ConfigDir = if ($env:CLAUDE_CONFIG_DIR) { $env:CLAUDE_CONFIG_DIR } else { Join-Path $HOME ".claude" }
$Flag = Join-Path $ConfigDir ".hero-active"
if (-not (Test-Path $Flag)) {
    exit 0
}

$Profile = ""
try {
    $Profile = (Get-Content $Flag -ErrorAction Stop | Select-Object -First 1).Trim()
} catch {
    exit 0
}

if ([string]::IsNullOrEmpty($Profile)) {
    exit 0
}

$Esc = [char]27
$Suffix = $Profile.ToUpperInvariant()
[Console]::Write("${Esc}[38;5;108m[HERO:$Suffix]${Esc}[0m")
