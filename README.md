# Numori

Site web de planning pour un manager qui gère plusieurs équipes esport, avec un bot Discord relié au site.

- **`web/`** : le site (Next.js + base SQLite intégrée à Node.js). Vue jour, semaine et mois, événements par type (match, entraînement, scrim, VOD review, réunion, autre), gestion des équipes et des joueurs, disponibilités.
- **`bot/`** : le bot Discord (discord.js). Il lit et écrit le planning via l'API du site.

Pour mettre Numori en ligne sur un serveur, suis [MISE-EN-LIGNE.md](MISE-EN-LIGNE.md).

## Prérequis

- Node.js 22.13 ou plus récent (Node.js 24 LTS conseillé)
- Un bot Discord créé sur le [Discord Developer Portal](https://discord.com/developers/applications)

## 1. Lancer le site

```bash
cd web
npm install
cp .env.example .env.local   # sous Windows : copy .env.example .env.local
```

Ouvre `web/.env.local` et remplis `MANAGER_PASSWORD`, `SESSION_SECRET` et `BOT_API_KEY` (des chaînes au hasard pour les deux derniers).

```bash
npm run dev
```

Le site est sur http://localhost:3000. Connecte-toi avec `MANAGER_PASSWORD`, crée tes équipes dans l'onglet **Équipes**, puis ajoute des événements depuis le **Planning** (clique sur un jour).

La base de données est le fichier `web/data/planning.db`, créé automatiquement.

## 2. Créer le bot Discord

1. Sur le [Developer Portal](https://discord.com/developers/applications), clique **New Application**.
2. Dans **General Information**, copie l'**Application ID**.
3. Dans **Bot**, clique **Reset Token** et copie le token (ne le partage jamais).
4. Dans **OAuth2 > URL Generator**, coche `bot` et `applications.commands`, puis les permissions `Send Messages`, `Embed Links` et `View Channels`. Ouvre l'URL générée pour inviter le bot sur ton serveur.
5. Pour avoir l'ID de ton serveur ou d'un salon : active le **Mode développeur** dans Discord (Paramètres > Avancés), puis clic droit > **Copier l'identifiant**.

## 3. Lancer le bot

```bash
cd bot
npm install
cp .env.example .env   # sous Windows : copy .env.example .env
```

Remplis `bot/.env` : `DISCORD_TOKEN`, `DISCORD_CLIENT_ID`, `DISCORD_GUILD_ID` (ton serveur) et `BOT_API_KEY` (**la même valeur** que dans `web/.env.local`).

```bash
npm run deploy-commands   # une seule fois, ou après avoir modifié les commandes
npm start
```

Le site doit tourner en même temps que le bot.

`npm start` relance le bot tout seul s'il s'arrête sur une erreur (coupure réseau, Discord indisponible), après 5 s puis jusqu'à 1 min d'attente. `npm run start:once` le lance sans relance automatique.

## Commandes du bot

Le site est l'outil principal : dispos, planning, strats et tournois s'y gèrent. Le bot prévient et renvoie vers le site.

| Commande | Qui | Ce qu'elle fait |
| --- | --- | --- |
| `/planning [periode] [equipe]` | Tout le monde | Planning d'aujourd'hui, de demain, des 7 ou 30 prochains jours |
| `/prochain [equipe]` | Tout le monde | Prochain événement, avec le lien vers le site |
| `/mesdispos` | Joueurs | Donne un lien perso (30 jours) pour remplir ses dispos sur le site. Le site doit être joignable par les joueurs (`PUBLIC_URL`) |
| `/jesuis equipe joueur` | Joueurs | Relie son compte Discord à son pseudo dans l'équipe |
| `/lier equipe` | Staff (gérer les salons) | Relie le salon à une équipe : les rappels et récaps y arrivent |

Le bot envoie un rappel dans le salon de l'équipe `REMINDER_MINUTES` minutes avant chaque événement (60 par défaut). Il mentionne les joueurs convoqués qui n'ont pas encore répondu, avec un bouton **Mes dispos** (lien perso vers le site) et **Voir sur le site**.

Pour être mentionné et recevoir son lien, chaque joueur doit être relié à son compte Discord : soit le manager colle son ID Discord sur le site, soit le joueur tape `/jesuis`.

## Appli sur téléphone

Numori s'installe sur l'écran d'accueil (Android : bouton « Installer l'appli » ; iPhone : Partager puis « Sur l'écran d'accueil »).
Depuis sa page perso, un joueur peut activer les notifications : il est prévenu quand il est convoqué, quand l'horaire change, et au moment du rappel du bot.
Les notifications ne marchent qu'avec le site en HTTPS (une fois en ligne) ; sur iPhone, seulement depuis l'appli installée.

## Tests

```bash
cd bot && npm test
```
