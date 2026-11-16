# Copie la dernière sauvegarde de Numori (faite chaque nuit sur le serveur) vers ce PC,
# pour avoir une copie hors du serveur. Garde les 30 dernières.
#   powershell -ExecutionPolicy Bypass -File sauvegarde-pc.ps1
$ErrorActionPreference = "Stop"
$server = "root@217.160.224.81"
$key = Join-Path $env:USERPROFILE ".ssh\numori_ed25519"
$dest = Join-Path ([Environment]::GetFolderPath("MyDocuments")) "Numori-sauvegardes"
$log = Join-Path $dest "journal.txt"
$sshOpts = @("-i", $key, "-o", "BatchMode=yes", "-o", "ConnectTimeout=20")

New-Item -ItemType Directory -Force $dest | Out-Null
function Note($msg) { "$(Get-Date -Format 'yyyy-MM-dd HH:mm') $msg" | Add-Content -Path $log -Encoding utf8 }

try {
  # nom de la sauvegarde la plus récente sur le serveur ; au réveil du PC le réseau peut mettre un moment : jusqu'à 5 essais
  $latest = $null
  for ($i = 1; $i -le 5 -and -not $latest; $i++) {
    $out = & ssh.exe @sshOpts $server "ls -1 /root/numori/data/backups/planning-*.db 2>/dev/null | sort | tail -n 1"
    if ($out) { $latest = "$out".Trim() } elseif ($i -lt 5) { Start-Sleep -Seconds 60 }
  }
  if (-not $latest) { Note "Serveur injoignable ou aucune sauvegarde trouvée (5 essais)"; exit 1 }
  $name = Split-Path $latest -Leaf
  $target = Join-Path $dest $name
  if (Test-Path $target) { Note "$name déjà copiée"; exit 0 }

  & scp.exe @sshOpts "${server}:$latest" "$target.part"
  if ($LASTEXITCODE -ne 0 -or -not (Test-Path "$target.part") -or (Get-Item "$target.part").Length -lt 4096) {
    Remove-Item "$target.part" -ErrorAction SilentlyContinue
    Note "Échec de la copie de $name"
    exit 1
  }
  Move-Item "$target.part" $target -Force
  Note "$name copiée ($([math]::Round((Get-Item $target).Length / 1KB)) Ko)"

  # on garde les 30 plus récentes
  Get-ChildItem $dest -Filter "planning-*.db" | Sort-Object Name -Descending | Select-Object -Skip 30 | Remove-Item -Force
} catch {
  Note "Erreur : $($_.Exception.Message)"
  exit 1
}
