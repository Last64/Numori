# Mettre Numori en ligne

Le site, le bot, le HTTPS et une sauvegarde quotidienne tournent sur un petit serveur loué (VPS), avec Docker.
Compte environ 1 heure la première fois.

## 1. Acheter le nom de domaine

Chez OVH, Cloudflare ou Namecheap, par exemple `numori.fr` ou `numori.gg`. Tu n'as besoin d'aucune option en plus (ni hébergement, ni e-mail).

## 2. Louer le serveur

Un VPS avec 2 Go de mémoire suffit (par exemple Hetzner CX22 ou OVH VPS de base).

- Système : **Ubuntu 24.04**
- Note l'**adresse IP** du serveur et le **mot de passe root** (envoyé par e-mail, ou affiché à la création).

## 3. Relier le domaine au serveur

Dans la zone DNS du domaine (chez le vendeur du domaine), crée deux enregistrements de type **A** :

| Nom | Type | Valeur |
| --- | --- | --- |
| `@` (vide) | A | l'IP du serveur |
| `www` | A | l'IP du serveur |

Supprime les autres enregistrements A ou AAAA qui existent déjà sur `@` et `www`. La prise en compte prend de quelques minutes à une heure.

## 4. Envoyer Numori sur le serveur

Sur ton PC, dans le dossier de Numori (PowerShell) :

```powershell
powershell -ExecutionPolicy Bypass -File pack.ps1
scp numori.tar.gz root@IP_DU_SERVEUR:/root/
```

Pour garder tes équipes, ton planning et tes comptes, exporte aussi la base :

```powershell
cd web
node scripts/backup.mjs --once ..\numori-data.db
cd ..
scp numori-data.db root@IP_DU_SERVEUR:/root/
```

## 5. Installer sur le serveur

Connecte-toi au serveur :

```powershell
ssh root@IP_DU_SERVEUR
```

Puis, sur le serveur :

```bash
mkdir -p numori && tar -xzf numori.tar.gz -C numori && cd numori
bash install.sh
```

Le script installe Docker, ouvre le pare-feu (SSH, HTTP, HTTPS), te demande ton domaine et crée le fichier `.env` avec des secrets neufs.

Si tu as exporté ta base :

```bash
mv /root/numori-data.db data/planning.db && chown 1000:1000 data/planning.db
```

## 6. Coller les clés

```bash
nano .env
```

Recopie les valeurs depuis `web/.env.local` et `bot/.env` de ton PC : `DISCORD_TOKEN`, `DISCORD_CLIENT_ID`, `DISCORD_GUILD_ID`, `DISCORD_CLIENT_SECRET`, `GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET` (et les clés optionnelles si tu les utilises).
Ne recopie pas `SESSION_SECRET` ni `BOT_API_KEY` : le script en a créé de nouveaux.
`MANAGER_PASSWORD` est l'accès de secours : laisse vide pour le fermer, ou mets un long mot de passe.

Enregistre avec **Ctrl+O** puis **Entrée**, et quitte avec **Ctrl+X**.

## 7. Arrêter le bot sur ton PC

Le bot ne doit tourner qu'à un seul endroit, sinon chaque rappel arrive en double. Ferme-le sur ton PC avant l'étape suivante.

## 8. Lancer Numori

```bash
docker compose up -d --build
```

La première fois, la construction prend quelques minutes. Ensuite, ouvre `https://ton-domaine` : le cadenas HTTPS arrive tout seul.

## 9. Mettre à jour Google et Discord

Ajoute la nouvelle adresse de retour (garde celle de localhost si tu veux continuer à tester sur ton PC) :

- **Google** : console.cloud.google.com, Google Auth Platform, Clients, ton client, URI de redirection autorisés :
  `https://ton-domaine/api/auth/google/callback`
- **Discord** : Developer Portal, ton application, OAuth2, Redirects :
  `https://ton-domaine/api/auth/discord/callback`

## Au quotidien

| Pour… | Commande (sur le serveur, dans `~/numori`) |
| --- | --- |
| Voir si tout tourne | `docker compose ps` |
| Lire les messages du site ou du bot | `docker compose logs -f web` ou `docker compose logs -f bot` |
| Redémarrer | `docker compose restart` |
| Voir les sauvegardes | `ls data/backups` (une par jour, les 14 dernières sont gardées) |

### Mettre à jour Numori

Sur ton PC, une seule commande (prépare l'archive, l'envoie, remplace le code et vérifie que le site répond) :

```bash
powershell -ExecutionPolicy Bypass -File deploy.ps1
```

L'ancien code est rangé dans `/root/numori-versions/` (les 3 dernières versions) avant que le nouveau arrive dans un dossier propre :
aucun fichier d'une version précédente ne traîne. Si la nouvelle version pose problème :

```bash
powershell -ExecutionPolicy Bypass -File deploy.ps1 -Rollback
```

Ta base (`data/`) et ton fichier `.env` ne sont jamais touchés.

### Récupérer une sauvegarde sur ton PC

```powershell
scp root@IP_DU_SERVEUR:numori/data/backups/planning-AAAA-MM-JJ.db .
```
