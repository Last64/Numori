/** Minuscules et sans accents : « Équipe » et « equipe » se valent */
export function normalize(s: string) {
  return s.normalize("NFD").replace(/\p{Diacritic}/gu, "").toLowerCase();
}

/** Découpe une recherche en mots ; "entre guillemets" garde une expression entière */
export function searchTerms(q: string): string[] {
  const terms: string[] = [];
  for (const m of normalize(q).matchAll(/"([^"]+)"|(\S+)/g)) {
    const t = (m[1] ?? m[2]).trim();
    if (t) terms.push(t);
  }
  return terms;
}

/** Coupe `text` en morceaux, `match` à true là où un des mots apparaît (sans tenir compte des accents) */
export function highlight(text: string, terms: string[]): { text: string; match: boolean }[] {
  if (!terms.length || !text) return [{ text, match: false }];
  // normalise caractère par caractère pour garder la correspondance avec le texte d'origine
  const chars = Array.from(text);
  const origin: number[] = [];
  let norm = "";
  chars.forEach((c, i) => {
    for (const n of Array.from(normalize(c))) {
      norm += n;
      origin.push(i);
    }
  });
  const hit = new Array<boolean>(chars.length).fill(false);
  for (const t of terms) {
    for (let at = norm.indexOf(t); at !== -1; at = norm.indexOf(t, at + 1)) {
      for (let k = at; k < at + t.length; k++) hit[origin[k]] = true;
    }
  }
  const parts: { text: string; match: boolean }[] = [];
  chars.forEach((c, i) => {
    const last = parts[parts.length - 1];
    if (last && last.match === hit[i]) last.text += c;
    else parts.push({ text: c, match: hit[i] });
  });
  return parts;
}
