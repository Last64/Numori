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
  # l'envoi est court : on le retente deux fois si la connexion coupe
  for ($try = 1; $try -le 3; $try++) {
    & scp.exe @ssh "numori.tar.gz" "${server}:/root/numori.tar.gz"
    if ($LASTEXITCODE -eq 0) { break }
    if ($try -eq 3) { throw "Envoi de l'archive impossible" }
    Start-Sleep -Seconds 5
  }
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

# La construction tourne seule sur le serveur (nohup + setsid) : si la connexion SSH coupe, elle continue.
# Le script y est envoyé en base64 (fins de ligne Unix, accents intacts), puis on vient lire son journal.
$b64 = [Convert]::ToBase64String([Text.Encoding]::UTF8.GetBytes(($remote -replace "`r", "")))
$log = "/root/numori-deploy.log"
$launch = "echo $b64 | base64 -d > /root/numori-deploy.sh && rm -f $log && nohup setsid bash -c 'bash /root/numori-deploy.sh; echo NUMORI_DEPLOY_EXIT=`$?' > $log 2>&1 < /dev/null &"
& ssh.exe @ssh $server $launch
if ($LASTEXITCODE -ne 0) { throw "Lancement impossible sur le serveur" }
Write-Output "Construction lancée sur le serveur, suivi toutes les 10 s"

# on relit le journal jusqu'au marqueur de fin ; une coupure de connexion ne fait que sauter un tour
$out = ""
for ($i = 0; $i -lt 90; $i++) {
  Start-Sleep -Seconds 10
  $out = (& ssh.exe @ssh $server "cat $log 2>/dev/null") -join "`n"
  if ($LASTEXITCODE -eq 0 -and $out -match "NUMORI_DEPLOY_EXIT=(\d+)") { break }
}
if ($out -notmatch "NUMORI_DEPLOY_EXIT=(\d+)") { throw "Pas de fin de construction après 15 minutes : voir $log sur le serveur" }
Write-Output (($out -replace "NUMORI_DEPLOY_EXIT=\d+", "").Trim())
if ($Matches[1] -ne "0") { throw "Le serveur a signalé une erreur (voir ci-dessus)" }

# le site doit répondre « ok » dans la minute
for ($i = 0; $i -lt 12; $i++) {
  Start-Sleep -Seconds 5
  try {
    $h = Invoke-RestMethod -Uri "https://numori.fr/api/health" -TimeoutSec 10
    if ($h.status -eq "ok") { Write-Output "En ligne : site $($h.status), base $($h.database), bot $($h.bot)"; exit 0 }
  } catch {}
}
throw "Le site ne répond pas après une minute : vérifier, ou lancer deploy.ps1 -Rollback"
