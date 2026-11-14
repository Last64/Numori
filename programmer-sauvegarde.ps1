# À lancer une seule fois : programme la copie quotidienne de la sauvegarde de Numori sur ce PC
# (tous les jours à midi, et à chaque ouverture de session ; rattrapée si le PC était éteint).
#   clic droit sur ce fichier, « Exécuter avec PowerShell »
# Pour l'enlever plus tard : Planificateur de tâches, « Numori - copie de la sauvegarde », Supprimer.
$here = if ($PSScriptRoot) { $PSScriptRoot } elseif ($MyInvocation.MyCommand.Path) { Split-Path $MyInvocation.MyCommand.Path } else { (Get-Location).Path }
$script = Join-Path $here "sauvegarde-pc.ps1"
if (-not (Test-Path $script)) { Write-Host "sauvegarde-pc.ps1 introuvable dans $here : lance ce fichier depuis le dossier du projet."; Read-Host "Appuie sur Entrée pour fermer"; exit 1 }
$action = New-ScheduledTaskAction -Execute "powershell.exe" -Argument "-NoProfile -WindowStyle Hidden -ExecutionPolicy Bypass -File `"$script`""
$triggers = @((New-ScheduledTaskTrigger -Daily -At 12:00), (New-ScheduledTaskTrigger -AtLogOn -User $env:USERNAME))
$settings = New-ScheduledTaskSettingsSet -StartWhenAvailable -AllowStartIfOnBatteries -DontStopIfGoingOnBatteries -ExecutionTimeLimit (New-TimeSpan -Minutes 10)
Register-ScheduledTask -TaskName "Numori - copie de la sauvegarde" -Description "Copie chaque jour la dernière sauvegarde de numori.fr dans Documents\Numori-sauvegardes" -Action $action -Trigger $triggers -Settings $settings -Force | Out-Null
Write-Host "C'est programmé. Les copies arrivent dans Documents\Numori-sauvegardes."
Read-Host "Appuie sur Entrée pour fermer"
