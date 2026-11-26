# Polices

Copies locales des polices, pour que la construction du site ne dépende pas de Google Fonts (qui a déjà fait échouer des mises en ligne).
Sous-ensemble latin seulement (le français est couvert, œ et € compris).

- `inter-latin.woff2` : Inter, police variable (graisses 100 à 900). Licence SIL Open Font License 1.1, https://github.com/rsms/inter
- `jetbrains-mono-latin.woff2` : JetBrains Mono, police variable (graisses 400 et 500 utilisées). Licence SIL Open Font License 1.1, https://github.com/JetBrains/JetBrainsMono
- `archivo-black-latin.woff2` : Archivo Black (une seule graisse), titres en capitales de l'identité Numori, sur toutes les pages (y compris celles d'un jeu). Licence SIL Open Font License 1.1, https://github.com/Omnibus-Type/Archivo
- `archivo-black-latin.woff` : la même Archivo Black en WOFF (paquet @fontsource/archivo-black 5.3.0), pour l'image de partage (`opengraph-image.tsx`) : son générateur ne lit pas le WOFF2.
- `geist-regular.ttf` : Geist Regular, copiée depuis Next (`node_modules/next/dist/compiled/@vercel/og`), texte courant de l'image de partage. Licence SIL Open Font License 1.1, https://github.com/vercel/geist-font
