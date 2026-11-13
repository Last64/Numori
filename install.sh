#!/usr/bin/env bash
# Prépare un serveur Ubuntu ou Debian neuf pour Numori. À lancer en root, depuis le dossier de Numori :
#   bash install.sh
set -euo pipefail
cd "$(dirname "$0")"

if ! command -v docker >/dev/null; then
  echo "Installation de Docker…"
  curl -fsSL https://get.docker.com | sh
fi

# mémoire d'appoint (2 Go) : la construction du site a besoin de plus de 2 Go de mémoire sur les petits serveurs
if ! swapon --show | grep -q . && [ ! -f /swapfile ]; then
  fallocate -l 2G /swapfile && chmod 600 /swapfile && mkswap /swapfile >/dev/null && swapon /swapfile
  echo "/swapfile none swap sw 0 0" >> /etc/fstab
fi

# pare-feu : SSH, HTTP et HTTPS seulement
if command -v ufw >/dev/null; then
  ufw allow OpenSSH >/dev/null && ufw allow 80 >/dev/null && ufw allow 443 >/dev/null
  ufw --force enable >/dev/null
fi

# dossier de la base, accessible à l'utilisateur « node » (uid 1000) des conteneurs
mkdir -p data/backups
chown -R 1000:1000 data

if [ ! -f .env ]; then
  cp .env.example .env
  read -rp "Ton nom de domaine (ex. numori.fr) : " domain
  sed -i "s|^DOMAIN=.*|DOMAIN=${domain}|" .env
  sed -i "s|^SESSION_SECRET=.*|SESSION_SECRET=$(openssl rand -hex 32)|" .env
  sed -i "s|^BOT_API_KEY=.*|BOT_API_KEY=$(openssl rand -hex 32)|" .env
  chmod 600 .env
  echo
  echo "Fichier .env créé. Ouvre-le pour coller les clés Discord et Google :"
  echo "  nano .env"
  echo "Puis lance Numori :"
  echo "  docker compose up -d --build"
else
  echo "Le fichier .env existe déjà, je n'y touche pas."
fi
