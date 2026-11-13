# Prépare l'archive à envoyer sur le serveur (sans les dépendances, la base ni les fichiers de clés)
#   powershell -ExecutionPolicy Bypass -File pack.ps1
Set-Location $PSScriptRoot
$out = Join-Path $PSScriptRoot "numori.tar.gz"
if (Test-Path $out) { Remove-Item $out }
tar.exe -czf $out `
  --exclude=node_modules --exclude=.next --exclude=data --exclude=.claude `
  --exclude=web/.env.local --exclude=bot/.env --exclude=./.env `
  --exclude=tsconfig.tsbuildinfo --exclude=numori.tar.gz --exclude=numori-data.db `
  README.md MISE-EN-LIGNE.md docker-compose.yml Caddyfile .env.example install.sh web bot
Write-Output "Archive prête : $out"
