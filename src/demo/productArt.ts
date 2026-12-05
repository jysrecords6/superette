/**
 * Illustrations simples (SVG) des produits de démonstration : forme + couleurs + mot-clé,
 * pour que le caissier reconnaisse un article d'un coup d'œil. Pas de logo de marque.
 * En production, la gérante remplace par une vraie photo (fiche produit → « Choisir une photo »).
 */

type Shape =
  | 'can' | 'bottle' | 'bigBottle' | 'brick' | 'box' | 'bag' | 'jar' | 'tin' | 'flatTin'
  | 'sachet' | 'bar' | 'tube' | 'spray' | 'roll' | 'baguette' | 'croissant' | 'onion' | 'pack' | 'cup';

interface Art { shape: Shape; body: string; accent: string; label: string; ink?: string }

const esc = (s: string) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');

function text(label: string, x: number, y: number, size: number, ink: string, rotate = 0): string {
  if (!label) return '';
  const tr = rotate ? ` transform="rotate(${rotate} ${x} ${y})"` : '';
  return `<text x="${x}" y="${y}" font-family="Arial, Helvetica, sans-serif" font-weight="800" font-size="${size}" fill="${ink}" text-anchor="middle" dominant-baseline="middle"${tr}>${esc(label)}</text>`;
}

const fit = (label: string, width: number, max: number) => Math.min(max, (width / Math.max(label.length, 1)) * 1.45);

function draw(a: Art): string {
  const ink = a.ink ?? '#fff';
  const shade = 'rgba(0,0,0,0.12)';
  const shine = 'rgba(255,255,255,0.35)';
  switch (a.shape) {
    case 'can':
      return `<rect x="42" y="14" width="36" height="74" rx="6" fill="${a.body}"/>
<rect x="44" y="10" width="32" height="8" rx="3" fill="#cbd5e1"/><rect x="44" y="84" width="32" height="6" rx="3" fill="#94a3b8"/>
<rect x="46" y="18" width="5" height="64" rx="2" fill="${shine}"/><rect x="42" y="40" width="36" height="20" fill="${a.accent}"/>
${text(a.label, 60, 50, fit(a.label, 34, 9), ink)}`;
    case 'bottle':
    case 'bigBottle': {
      const big = a.shape === 'bigBottle';
      const w = big ? 40 : 28;
      const x = 60 - w / 2;
      const top = big ? 26 : 30;
      return `<rect x="${60 - 6}" y="${top - 16}" width="12" height="8" rx="2" fill="${a.accent}"/>
<path d="M${60 - 5} ${top - 8} h10 l${w / 2 - 5} 14 v${92 - top - 6 - 6} a6 6 0 0 1 -6 6 h${-(w - 12)} a6 6 0 0 1 -6 -6 v${-(92 - top - 12)} z" fill="${a.body}"/>
<rect x="${x + 3}" y="${top + 10}" width="4" height="${92 - top - 18}" rx="2" fill="${shine}"/>
<rect x="${x}" y="${top + 22}" width="${w}" height="20" fill="${a.accent}"/>
${text(a.label, 60, top + 32, fit(a.label, w - 2, 9), ink)}`;
    }
    case 'brick':
      return `<path d="M40 22 l6 -10 h28 l6 10 z" fill="${shade}"/><rect x="40" y="22" width="40" height="68" rx="3" fill="${a.body}"/>
<rect x="40" y="46" width="40" height="22" fill="${a.accent}"/>${text(a.label, 60, 57, fit(a.label, 38, 10), ink)}`;
    case 'box':
      return `<rect x="28" y="22" width="64" height="66" rx="4" fill="${a.body}"/><rect x="28" y="22" width="64" height="10" rx="4" fill="${shade}"/>
<rect x="34" y="44" width="52" height="24" rx="4" fill="${a.accent}"/>${text(a.label, 60, 56, fit(a.label, 48, 12), ink)}`;
    case 'bag':
      return `<path d="M36 26 q24 -10 48 0 l6 58 a6 6 0 0 1 -6 6 h-48 a6 6 0 0 1 -6 -6 z" fill="${a.body}"/>
<path d="M44 20 q16 -8 32 0 l-2 8 q-14 -6 -28 0 z" fill="${a.accent}"/>
<rect x="36" y="48" width="48" height="22" rx="4" fill="${a.accent}"/>${text(a.label, 60, 59, fit(a.label, 44, 12), ink)}`;
    case 'jar':
      return `<rect x="38" y="18" width="44" height="12" rx="3" fill="${a.accent}"/><rect x="34" y="28" width="52" height="60" rx="10" fill="${a.body}"/>
<rect x="38" y="46" width="44" height="22" rx="3" fill="#fff"/>${text(a.label, 60, 57, fit(a.label, 40, 11), a.ink ?? a.accent)}`;
    case 'tin':
      return `<ellipse cx="60" cy="30" rx="26" ry="7" fill="#cbd5e1"/><rect x="34" y="30" width="52" height="50" fill="${a.body}"/>
<ellipse cx="60" cy="80" rx="26" ry="7" fill="${a.body}"/><rect x="34" y="44" width="52" height="22" fill="${a.accent}"/>
${text(a.label, 60, 55, fit(a.label, 48, 11), ink)}`;
    case 'flatTin':
      return `<rect x="22" y="40" width="76" height="34" rx="12" fill="#cbd5e1"/><rect x="24" y="36" width="72" height="34" rx="12" fill="${a.body}"/>
<rect x="30" y="44" width="60" height="18" rx="6" fill="${a.accent}"/>${text(a.label, 60, 53, fit(a.label, 56, 11), ink)}`;
    case 'sachet':
      return `<path d="M34 20 l4 -4 4 4 4 -4 4 4 4 -4 4 4 4 -4 4 4 4 -4 4 4 4 -4 4 4 v64 l-4 4 -4 -4 -4 4 -4 -4 -4 4 -4 -4 -4 4 -4 -4 -4 4 -4 -4 -4 4 -4 -4 z" fill="${a.body}"/>
<rect x="36" y="42" width="48" height="22" rx="4" fill="${a.accent}"/>${text(a.label, 60, 53, fit(a.label, 44, 11), ink)}`;
    case 'bar':
      return `<rect x="24" y="44" width="72" height="34" rx="14" fill="${shade}"/><rect x="24" y="38" width="72" height="34" rx="14" fill="${a.body}"/>
<rect x="34" y="46" width="52" height="18" rx="9" fill="${a.accent}"/>${text(a.label, 60, 55, fit(a.label, 48, 11), ink)}`;
    case 'tube':
      return `<path d="M30 30 h60 l-6 44 h-48 z" fill="${a.body}"/><rect x="50" y="74" width="20" height="12" rx="2" fill="${a.accent}"/>
<rect x="30" y="24" width="60" height="8" rx="2" fill="${shade}"/><rect x="34" y="42" width="52" height="18" rx="4" fill="${a.accent}"/>
${text(a.label, 60, 51, fit(a.label, 48, 11), ink)}`;
    case 'spray':
      return `<rect x="52" y="10" width="16" height="12" rx="3" fill="${a.accent}"/><rect x="66" y="13" width="8" height="4" fill="${a.accent}"/>
<path d="M46 26 q14 -8 28 0 v62 a4 4 0 0 1 -4 4 h-20 a4 4 0 0 1 -4 -4 z" fill="${a.body}"/>
<rect x="46" y="46" width="28" height="22" fill="${a.accent}"/>${text(a.label, 60, 57, fit(a.label, 26, 8), ink)}`;
    case 'roll':
      return `<rect x="26" y="34" width="32" height="52" rx="4" fill="${a.body}"/><rect x="62" y="34" width="32" height="52" rx="4" fill="${a.body}"/>
<ellipse cx="42" cy="34" rx="16" ry="6" fill="#e2e8f0"/><ellipse cx="78" cy="34" rx="16" ry="6" fill="#e2e8f0"/>
<ellipse cx="42" cy="34" rx="5" ry="2" fill="#94a3b8"/><ellipse cx="78" cy="34" rx="5" ry="2" fill="#94a3b8"/>
<rect x="22" y="54" width="76" height="16" rx="3" fill="${a.accent}"/>${text(a.label, 60, 62, fit(a.label, 72, 11), ink)}`;
    case 'baguette':
      return `<g transform="rotate(-25 60 50)"><rect x="12" y="38" width="96" height="24" rx="12" fill="#d9a35f"/>
<path d="M30 42 l8 16 M48 42 l8 16 M66 42 l8 16 M84 42 l8 16" stroke="#b7793a" stroke-width="4" stroke-linecap="round"/></g>`;
    case 'croissant':
      return `<path d="M20 64 q40 -60 80 0 q-12 -6 -20 2 q-20 -22 -40 0 q-8 -8 -20 -2 z" fill="#e0a85a"/>
<path d="M44 40 q4 14 0 26 M60 34 v30 M76 40 q-4 14 0 26" stroke="#b7793a" stroke-width="3" fill="none"/>`;
    case 'onion':
      return `<circle cx="46" cy="62" r="20" fill="#b45309"/><circle cx="74" cy="60" r="18" fill="#c2410c"/><circle cx="60" cy="70" r="16" fill="#9a3412"/>
<path d="M46 42 q2 -10 4 -12 M74 42 q-2 -8 2 -12" stroke="#65a30d" stroke-width="3" fill="none"/>`;
    case 'pack':
      return `<rect x="22" y="30" width="76" height="52" rx="6" fill="${a.body}"/><rect x="22" y="30" width="76" height="12" rx="6" fill="${shade}"/>
<rect x="28" y="50" width="64" height="20" rx="4" fill="${a.accent}"/>${text(a.label, 60, 60, fit(a.label, 60, 12), ink)}`;
    case 'cup':
      return `<path d="M38 30 h44 l-5 56 a4 4 0 0 1 -4 4 h-26 a4 4 0 0 1 -4 -4 z" fill="${a.body}"/><rect x="34" y="24" width="52" height="8" rx="3" fill="${a.accent}"/>
<rect x="40" y="48" width="40" height="18" fill="${a.accent}"/>${text(a.label, 60, 57, fit(a.label, 36, 10), ink)}`;
  }
}

/** Illustration par nom de produit de démonstration. */
export const DEMO_ART: Record<string, Art> = {
  // Boissons
  'Coca-Cola 33 cl': { shape: 'can', body: '#d7192a', accent: '#b5121f', label: 'COLA' },
  'Coca-Cola 1,5 L': { shape: 'bigBottle', body: '#3b1f12', accent: '#d7192a', label: 'COLA' },
  'Fanta orange 33 cl': { shape: 'can', body: '#f97316', accent: '#1d4ed8', label: 'ORANGE' },
  'Sprite 33 cl': { shape: 'can', body: '#16a34a', accent: '#facc15', label: 'CITRON', ink: '#14532d' },
  'Eau AWA 30 cl': { shape: 'bottle', body: '#bae6fd', accent: '#0284c7', label: 'AWA' },
  'Eau AWA 50 cl': { shape: 'bottle', body: '#bae6fd', accent: '#0284c7', label: 'AWA' },
  'Eau AWA 1 L': { shape: 'bigBottle', body: '#bae6fd', accent: '#0284c7', label: 'AWA' },
  'Eau AWA 1,5 L': { shape: 'bigBottle', body: '#bae6fd', accent: '#0284c7', label: 'AWA' },
  'Eau AWA 15 L': { shape: 'jar', body: '#bae6fd', accent: '#0284c7', label: 'AWA 15L' },
  'Jus de bissap 1 L': { shape: 'bigBottle', body: '#7f1d3f', accent: '#f9a8d4', label: 'BISSAP', ink: '#7f1d3f' },
  'Jus de gingembre 1 L': { shape: 'bigBottle', body: '#eab308', accent: '#854d0e', label: 'GINGEMBRE' },
  'Malta 33 cl': { shape: 'bottle', body: '#451a03', accent: '#facc15', label: 'MALTA', ink: '#451a03' },
  'Youki 30 cl': { shape: 'bottle', body: '#fb923c', accent: '#16a34a', label: 'YOUKI' },
  'Bière locale 65 cl': { shape: 'bigBottle', body: '#78350f', accent: '#fde68a', label: 'BIÈRE', ink: '#78350f' },
  "Jus d'orange 1 L": { shape: 'brick', body: '#fb923c', accent: '#fff7ed', label: 'ORANGE', ink: '#c2410c' },
  'Boisson énergisante 25 cl': { shape: 'can', body: '#1e293b', accent: '#84cc16', label: 'ÉNERGIE', ink: '#1e293b' },
  // Épicerie
  'Riz parfumé 1 kg': { shape: 'bag', body: '#f8fafc', accent: '#16a34a', label: 'RIZ 1kg' },
  'Riz brisé 5 kg': { shape: 'bag', body: '#e7e5e4', accent: '#b91c1c', label: 'RIZ 5kg' },
  'Huile végétale 1 L': { shape: 'bigBottle', body: '#facc15', accent: '#15803d', label: 'HUILE' },
  'Sucre en poudre 1 kg': { shape: 'bag', body: '#f8fafc', accent: '#2563eb', label: 'SUCRE' },
  'Sucre en morceaux 1 kg': { shape: 'box', body: '#f8fafc', accent: '#2563eb', label: 'SUCRE' },
  'Farine de blé 1 kg': { shape: 'bag', body: '#fef3c7', accent: '#a16207', label: 'FARINE' },
  'Spaghetti 500 g': { shape: 'pack', body: '#1d4ed8', accent: '#fde68a', label: 'SPAGHETTI', ink: '#1d4ed8' },
  'Macaroni 500 g': { shape: 'pack', body: '#b91c1c', accent: '#fde68a', label: 'MACARONI', ink: '#b91c1c' },
  'Sel 500 g': { shape: 'box', body: '#0ea5e9', accent: '#f8fafc', label: 'SEL', ink: '#0369a1' },
  'Bouillon cube': { shape: 'box', body: '#dc2626', accent: '#facc15', label: 'BOUILLON', ink: '#991b1b' },
  'Concentré de tomate 400 g': { shape: 'tin', body: '#dc2626', accent: '#16a34a', label: 'TOMATE' },
  'Oignons': { shape: 'onion', body: '', accent: '', label: '' },
  'Riz au détail': { shape: 'bag', body: '#f8fafc', accent: '#a16207', label: 'RIZ VRAC' },
  'Sucre au détail': { shape: 'bag', body: '#f8fafc', accent: '#2563eb', label: 'SUCRE VRAC' },
  'Mayonnaise 250 g': { shape: 'jar', body: '#fef9c3', accent: '#1d4ed8', label: 'MAYO' },
  'Vinaigre 1 L': { shape: 'bigBottle', body: '#fef3c7', accent: '#7c2d12', label: 'VINAIGRE' },
  // Produits laitiers
  'Lait concentré sucré 397 g': { shape: 'tin', body: '#1d4ed8', accent: '#f8fafc', label: 'LAIT', ink: '#1d4ed8' },
  'Lait en poudre 400 g': { shape: 'tin', body: '#facc15', accent: '#1d4ed8', label: 'LAIT' },
  'Lait UHT 1 L': { shape: 'brick', body: '#f8fafc', accent: '#2563eb', label: 'LAIT' },
  'Yaourt nature 125 g': { shape: 'cup', body: '#f8fafc', accent: '#0ea5e9', label: 'NATURE' },
  'Yaourt sucré 500 ml': { shape: 'bottle', body: '#fce7f3', accent: '#db2777', label: 'YAOURT' },
  'Beurre 250 g': { shape: 'pack', body: '#fde68a', accent: '#1d4ed8', label: 'BEURRE' },
  'Fromage en portions x8': { shape: 'flatTin', body: '#dc2626', accent: '#f8fafc', label: 'FROMAGE', ink: '#dc2626' },
  'Crème fraîche 200 ml': { shape: 'cup', body: '#f8fafc', accent: '#15803d', label: 'CRÈME' },
  'Lait caillé 500 ml': { shape: 'bottle', body: '#f8fafc', accent: '#0891b2', label: 'CAILLÉ' },
  'Lait en poudre sachet 25 g': { shape: 'sachet', body: '#facc15', accent: '#1d4ed8', label: 'LAIT' },
  'Fromage râpé 100 g': { shape: 'sachet', body: '#fde68a', accent: '#ea580c', label: 'RÂPÉ' },
  // Petit-déjeuner
  'Café soluble 50 g': { shape: 'jar', body: '#451a03', accent: '#b91c1c', label: 'CAFÉ' },
  'Thé vert 25 sachets': { shape: 'box', body: '#15803d', accent: '#f8fafc', label: 'THÉ', ink: '#15803d' },
  'Chocolat en poudre 400 g': { shape: 'tin', body: '#7c2d12', accent: '#facc15', label: 'CHOCO', ink: '#7c2d12' },
  'Pain de mie 500 g': { shape: 'pack', body: '#fef3c7', accent: '#d97706', label: 'PAIN' },
  'Confiture 370 g': { shape: 'jar', body: '#be123c', accent: '#f8fafc', label: 'CONFITURE', ink: '#be123c' },
  'Pâte à tartiner 400 g': { shape: 'jar', body: '#5b2a0e', accent: '#f8fafc', label: 'CHOCO', ink: '#5b2a0e' },
  'Céréales 375 g': { shape: 'box', body: '#f59e0b', accent: '#b91c1c', label: 'CÉRÉALES' },
  'Biscottes 300 g': { shape: 'pack', body: '#fde68a', accent: '#b45309', label: 'BISCOTTES' },
  'Miel 250 g': { shape: 'jar', body: '#f59e0b', accent: '#78350f', label: 'MIEL' },
  'Kinkéliba sachet': { shape: 'sachet', body: '#4d7c0f', accent: '#f8fafc', label: 'KINKÉLIBA', ink: '#3f6212' },
  'Baguette': { shape: 'baguette', body: '', accent: '', label: '' },
  'Croissant': { shape: 'croissant', body: '', accent: '', label: '' },
  // Hygiène
  'Savon de toilette': { shape: 'bar', body: '#f9a8d4', accent: '#f8fafc', label: 'SAVON', ink: '#be185d' },
  'Savon de Marseille 300 g': { shape: 'bar', body: '#a3a36a', accent: '#f8fafc', label: 'MARSEILLE', ink: '#4d4d1f' },
  'Dentifrice 75 ml': { shape: 'tube', body: '#f8fafc', accent: '#dc2626', label: 'DENTS' },
  'Brosse à dents': { shape: 'pack', body: '#e0f2fe', accent: '#2563eb', label: 'BROSSE' },
  'Shampooing 250 ml': { shape: 'bottle', body: '#7c3aed', accent: '#f8fafc', label: 'SHAMPOO', ink: '#6d28d9' },
  'Gel douche 250 ml': { shape: 'bottle', body: '#0ea5e9', accent: '#f8fafc', label: 'DOUCHE', ink: '#0369a1' },
  'Déodorant': { shape: 'spray', body: '#1e3a8a', accent: '#cbd5e1', label: 'DÉO', ink: '#1e3a8a' },
  'Papier toilette x4': { shape: 'roll', body: '#f8fafc', accent: '#0ea5e9', label: 'x4' },
  'Mouchoirs x10': { shape: 'pack', body: '#f8fafc', accent: '#0ea5e9', label: 'MOUCHOIRS' },
  'Coton-tiges': { shape: 'jar', body: '#e0f2fe', accent: '#2563eb', label: 'COTON' },
  'Rasoirs jetables x5': { shape: 'pack', body: '#1e40af', accent: '#f97316', label: 'RASOIRS' },
  'Serviettes hygiéniques': { shape: 'pack', body: '#fbcfe8', accent: '#9d174d', label: 'SERVIETTES' },
  'Crème corporelle 400 ml': { shape: 'bigBottle', body: '#fef3c7', accent: '#b45309', label: 'CRÈME' },
  // Entretien
  'Lessive en poudre 500 g': { shape: 'sachet', body: '#2563eb', accent: '#f97316', label: 'LESSIVE' },
  'Lessive en poudre 3 kg': { shape: 'bag', body: '#2563eb', accent: '#f97316', label: 'LESSIVE' },
  'Eau de Javel 1 L': { shape: 'bigBottle', body: '#f8fafc', accent: '#0284c7', label: 'JAVEL' },
  'Liquide vaisselle 500 ml': { shape: 'bottle', body: '#22c55e', accent: '#fef08a', label: 'VAISSELLE', ink: '#166534' },
  'Éponges x3': { shape: 'pack', body: '#facc15', accent: '#16a34a', label: 'ÉPONGES' },
  'Insecticide 300 ml': { shape: 'spray', body: '#15803d', accent: '#facc15', label: 'INSECTES', ink: '#14532d' },
  'Allumettes x10': { shape: 'box', body: '#dc2626', accent: '#facc15', label: 'ALLUMETTES', ink: '#991b1b' },
  'Bougies x6': { shape: 'pack', body: '#f8fafc', accent: '#ea580c', label: 'BOUGIES' },
  'Sacs poubelle x20': { shape: 'roll', body: '#1f2937', accent: '#facc15', label: 'POUBELLE', ink: '#1f2937' },
  'Piles AA x4': { shape: 'pack', body: '#111827', accent: '#f59e0b', label: 'PILES AA', ink: '#111827' },
  'Désodorisant': { shape: 'spray', body: '#a855f7', accent: '#f8fafc', label: 'PARFUM', ink: '#7e22ce' },
  'Serpillière': { shape: 'pack', body: '#e5e7eb', accent: '#0ea5e9', label: 'SERPILLIÈRE' },
  // Snacks
  'Biscuits secs': { shape: 'pack', body: '#fbbf24', accent: '#b91c1c', label: 'BISCUITS' },
  'Biscuits fourrés': { shape: 'pack', body: '#7c2d12', accent: '#fde68a', label: 'FOURRÉS', ink: '#7c2d12' },
  'Chips 45 g': { shape: 'sachet', body: '#facc15', accent: '#dc2626', label: 'CHIPS' },
  'Cacahuètes grillées': { shape: 'sachet', body: '#b45309', accent: '#fef3c7', label: 'ARACHIDES', ink: '#78350f' },
  'Bonbons (sachet)': { shape: 'sachet', body: '#ec4899', accent: '#fef08a', label: 'BONBONS', ink: '#9d174d' },
  'Chewing-gum': { shape: 'pack', body: '#22d3ee', accent: '#f8fafc', label: 'GUM', ink: '#0e7490' },
  'Chocolat tablette 100 g': { shape: 'pack', body: '#5b2a0e', accent: '#e5e7eb', label: 'CHOCOLAT', ink: '#5b2a0e' },
  'Gaufrettes': { shape: 'pack', body: '#fde68a', accent: '#db2777', label: 'GAUFRETTES' },
  'Crackers': { shape: 'box', body: '#f97316', accent: '#fef3c7', label: 'CRACKERS', ink: '#c2410c' },
  'Galettes': { shape: 'pack', body: '#fef3c7', accent: '#b45309', label: 'GALETTES' },
  'Arachides caramélisées': { shape: 'sachet', body: '#92400e', accent: '#fde68a', label: 'CARAMEL', ink: '#78350f' },
  'Popcorn': { shape: 'cup', body: '#dc2626', accent: '#f8fafc', label: 'POPCORN', ink: '#b91c1c' },
  'Barre chocolatée': { shape: 'bar', body: '#5b2a0e', accent: '#dc2626', label: 'BARRE' },
  // Conserves
  "Sardines à l'huile": { shape: 'flatTin', body: '#1d4ed8', accent: '#facc15', label: 'SARDINES', ink: '#1e3a8a' },
  'Thon en boîte': { shape: 'flatTin', body: '#0e7490', accent: '#f8fafc', label: 'THON', ink: '#0e7490' },
  'Maquereau à la tomate': { shape: 'flatTin', body: '#b91c1c', accent: '#f8fafc', label: 'MAQUEREAU', ink: '#991b1b' },
  'Petits pois 400 g': { shape: 'tin', body: '#16a34a', accent: '#f8fafc', label: 'PETITS POIS', ink: '#15803d' },
  'Haricots verts 400 g': { shape: 'tin', body: '#15803d', accent: '#fef08a', label: 'HARICOTS', ink: '#14532d' },
  'Maïs doux 300 g': { shape: 'tin', body: '#facc15', accent: '#15803d', label: 'MAÏS' },
  'Corned-beef': { shape: 'flatTin', body: '#7f1d1d', accent: '#f8fafc', label: 'CORNED', ink: '#7f1d1d' },
  'Lait de coco 400 ml': { shape: 'tin', body: '#f8fafc', accent: '#78350f', label: 'COCO' },
  'Pâté de foie': { shape: 'flatTin', body: '#a16207', accent: '#fef3c7', label: 'PÂTÉ', ink: '#713f12' },
  'Champignons 400 g': { shape: 'tin', body: '#78716c', accent: '#f8fafc', label: 'CHAMPIGNONS', ink: '#44403c' },
  'Tomates pelées 400 g': { shape: 'tin', body: '#ef4444', accent: '#f8fafc', label: 'TOMATES', ink: '#b91c1c' },
  'Pois chiches 400 g': { shape: 'tin', body: '#d97706', accent: '#f8fafc', label: 'POIS CHICHES', ink: '#92400e' },
};

/** Image SVG (data URL) pour un produit de démonstration, ou null s'il n'a pas d'illustration. */
export function demoProductImage(name: string): string | null {
  const art = DEMO_ART[name];
  if (!art) return null;
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="16 6 88 88"><style>rect,path,ellipse,circle{stroke:rgba(15,23,42,.28);stroke-width:1.1}</style>${draw(art)}</svg>`;
  return `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`;
}
