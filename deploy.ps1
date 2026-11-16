# Met Numori en ligne proprement sur le serveur.
#   powershell -ExecutionPolicy Bypass -File deploy.ps1            (nouvelle version)
#   powershell -ExecutionPolicy Bypass -File deploy.ps1 -Rollback  (revenir à la version précédente)
#
# Sur le serveur, le code n'est plus décompressé par-dessus l'ancien : l'ancien est rangé dans
# /root/numori-versions/<date>, puis la nouvelle version arrive dans un dossier propre (plus de fichiers
# fantômes d'une version précédente). La base (data/) et les réglages (.env) ne bougent jamais.
# Les 3 dernières versions sont gardées pour revenir en arrière.
param([switch]$Rollback)
$ErrorActionPreference = "Stop"
Set-Location $PSScriptRoot
$server = "root@217.160.224.81"
$key = Join-Path $env:USERPROFILE ".ssh\numori_ed25519"
$ssh = @("-i", $key, "-o", "BatchMode=yes", "-o", "ConnectTimeout=20")
# fichiers et dossiers de code remplacés à chaque version (tout le reste du dossier reste en place)
$code = "web bot docker-compose.yml Caddyfile README.md MISE-EN-LIGNE.md install.sh .env.example"

if ($Rollback) {
  $remote = @"
set -eo pipefail
cd /root/numori
last=`$(ls -1dt /root/numori-versions/* 2>/dev/null | head -n 1)
[ -n "`$last" ] || { echo "Aucune version précédente"; exit 1; }
echo "Retour à `$last"
rm -rf $code
cp -a "`$last"/. /root/numori/
docker compose up -d --build 2>&1 | tail -n 3
"@
} else {
  & (Join-Path $PSScriptRoot "pack.ps1")
  & scp.exe @ssh "numori.tar.gz" "${server}:/root/numori.tar.gz"
  if ($LASTEXITCODE -ne 0) { throw "Envoi de l'archive impossible" }
  $remote = @"
set -eo pipefail
cd /root/numori
v=/root/numori-versions/`$(date +%Y%m%d-%H%M%S)
mkdir -p "`$v"
for f in $code; do if [ -e "`$f" ]; then mv "`$f" "`$v"/; fi; done
tar -xzf /root/numori.tar.gz -C /root/numori
if ! docker compose up -d --build 2>&1 | tail -n 3; then echo "ÉCHEC de la construction : lance deploy.ps1 -Rollback"; exit 1; fi
ls -1dt /root/numori-versions/* | tail -n +4 | xargs -r rm -rf
docker image prune -f > /dev/null
"@
}

# fins de ligne Unix pour le shell du serveur
& ssh.exe @ssh $server ($remote -replace "`r", "")
if ($LASTEXITCODE -ne 0) { throw "Le serveur a signalé une erreur (voir ci-dessus)" }

# le site doit répondre « ok » dans la minute
for ($i = 0; $i -lt 12; $i++) {
  Start-Sleep -Seconds 5
  try {
    $h = Invoke-RestMethod -Uri "https://numori.fr/api/health" -TimeoutSec 10
    if ($h.status -eq "ok") { Write-Output "En ligne : site $($h.status), base $($h.database), bot $($h.bot)"; exit 0 }
  } catch {}
}
throw "Le site ne répond pas après une minute : vérifier, ou lancer deploy.ps1 -Rollback"
