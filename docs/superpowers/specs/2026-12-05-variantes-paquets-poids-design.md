# Variantes, paquets et vente au poids — Design

**Date :** 2026-12-05 · **Statut :** approuvé en conversation, à relire
**S'appuie sur :** `2026-12-05-superette-caisse-design.md` (spec principale, phase 1)

## 1. Objectif

Le caissier doit pouvoir vendre, sans scanner :

1. **un format précis** d'un produit qui en a plusieurs (ex. Eau AWA 30 cl / 50 cl / 1 L / 1,5 L / 15 L / 17 L) ;
2. **à l'unité ou en paquet** (ex. Coca 33 cl à l'unité ou en pack de 6 ; bouillon à la pièce ou la boîte de 20) ;
3. **au poids** (ex. oignons : le caissier saisit 0,750 kg).

Réussite : sur la tablette, un appui sur la tuile ouvre le bon choix (format, unité/paquet ou poids), la ligne du panier, le ticket et le stock sont justes, et l'annulation d'une vente remet exactement le stock retiré.

## 2. Décisions (validées)

| Sujet | Décision |
|---|---|
| Variantes | Chaque format est un **produit à part entière** (prix, prix d'achat, code-barres, stock, photo propres) relié aux autres par un **nom de groupe** commun. |
| Paquets | Le **stock reste en unités**. Un paquet = libellé + nombre d'unités + prix (+ code-barres optionnel). Vendre 1 pack de 6 retire 6 unités. |
| Poids | Produit « vendu au poids » : **prix au kg**, poids **saisi en kg** sur le pavé (3 décimales), montant = prix au kg × poids **arrondi au franc**. Stock suivi en kg. Pas de balance connectée. |

## 3. Modèle de données

### 3.1 Produit (`Product`) — champs ajoutés

```ts
groupName: string | null;      // ex. "Eau AWA" ; null = produit sans variantes
variantLabel: string | null;   // ex. "1,5 L" ; affiché sur le bouton du choix de format
unit: 'piece' | 'kg';          // 'kg' = vendu au poids
packs: Pack[];                 // vide = pas de vente en paquet ; toujours [] si unit === 'kg'

interface Pack {
  id: Id;
  label: string;               // ex. "Pack de 6"
  size: number;                // unités par paquet, entier ≥ 2
  price: number;               // FCFA, entier > 0
  barcode: string | null;      // code-barres propre au paquet (optionnel)
}
```

- Pour `unit: 'kg'` : `salePrice` et `costPrice` sont **par kg** ; le stock, les mouvements, le seuil d'alerte et les quantités d'achat/inventaire sont stockés en **grammes** (entiers) et affichés en kg (`formatKg(1500) → "1,5 kg"`).
- Unicité des codes-barres : un code ne peut appartenir qu'à un seul produit **ou** paquet dans toute la boutique (la vérification existante s'étend aux paquets).

### 3.2 Ligne de panier (`CartLine`) et ligne de vente (`SaleLine`) — champ ajouté

```ts
stockUnits: number;  // unités de stock retirées par quantité vendue
                     // 1 = unité ; 6 = pack de 6 ; 750 = 0,750 kg (grammes)
```

- Mouvement de vente : `qty = -(line.qty × line.stockUnits)` ; annulation : l'opposé.
- Ligne au poids : `qty = 1`, `unitPrice = round(prixKg × g / 1000)`, `unitCost = round(coûtKg × g / 1000)`, `stockUnits = g`, libellé `"Oignons — 0,750 kg"`. Sa quantité n'est pas modifiable (le pavé de quantité ouvre la saisie du poids à la place) ; deux pesées = deux lignes.
- Ligne paquet : `unitPrice = pack.price`, `unitCost = product.costPrice × pack.size`, `stockUnits = pack.size`, libellé `"Coca-Cola 33 cl (Pack de 6)"`. Fusion dans le panier seulement avec une ligne du même produit **et** du même `stockUnits`.
- Vente libre : `stockUnits = 1` (aucun mouvement, inchangé).

### 3.3 Compatibilité des données existantes

Les nouveaux champs sont **facultatifs** dans les types (`groupName?`, `variantLabel?`, `unit?`, `packs?`, `stockUnits?`) et lus via des fonctions d'accès qui appliquent les valeurs par défaut (`unit: 'piece'`, `packs: []`, `stockUnits: 1`, groupe absent). Les données déjà enregistrées (ventes, paniers en attente, produits) restent donc valides sans migration ; `version` reste 1.

## 4. Écrans

### 4.1 Caisse

- **Grille** : les produits d'un même `groupName` (actifs, de la catégorie/onglet affiché) sont regroupés en **une tuile** portant le nom du groupe, la photo du premier format, le prix « dès X F » et la mention « N formats ». La recherche texte trouve un format par son nom de groupe, son libellé de variante ou son nom complet ; les résultats sont aussi regroupés.
- **Appui sur une tuile** :
  - groupe → fenêtre **« Choisir le format »** : un gros bouton par format (libellé, prix, stock, badge stock bas) ; un format avec des paquets ou au poids enchaîne sur le choix correspondant ;
  - produit avec paquets → fenêtre **« À l'unité ou en paquet ? »** : « À l'unité — 400 F », « Pack de 6 — 2 200 F » ;
  - produit au poids → fenêtre **« Poids (kg) »** : pavé décimal (virgule), affichage en direct « 0,750 kg × 600 F/kg = 450 F », bouton « Ajouter » (désactivé si poids = 0) ;
  - produit simple → ajout direct (inchangé).
- **Scan** : code d'un produit → ajout de ce produit à l'unité (produit au poids → fenêtre Poids) ; code d'un paquet → ajout direct du paquet.
- Le favori s'applique par produit ; un groupe apparaît dans « Favoris » si un de ses formats est favori.

### 4.2 Fiche produit (gérante)

- Section **« Formats »** : champ « Nom du groupe » + « Format » (ex. « Eau AWA » / « 1,5 L ») ; bouton **« Ajouter un format »** qui ouvre une nouvelle fiche pré-remplie (groupe, catégorie, photo, favori) ; liste des autres formats du groupe avec lien.
- Section **« Vente »** : interrupteur **« Vendu au poids (prix au kg) »** — libellés des prix et du seuil passent en « /kg » et « kg ». Changer l'unité est refusé si le produit a déjà des mouvements de stock (message explicite).
- Section **« Paquets »** (masquée si vendu au poids) : liste éditable de paquets (libellé, nombre d'unités, prix, code-barres facultatif), bouton « Ajouter un paquet ».

### 4.3 Stock, achats, inventaire, rapports, ventes, ticket

- Stock / inventaire / achats : quantités des produits au poids saisies et affichées en kg (3 décimales) ; les autres inchangés.
- Ticket et détail de vente : `2 x Pack de 6 …` ; ligne au poids : libellé avec le poids, `1 x 450 F`.
- Rapport « meilleures ventes » : quantité = unités de stock vendues (`qty × stockUnits`), affichée en kg pour les produits au poids.
- Liste des ventes : « N article(s) » compte les lignes au poids comme 1 article et les paquets comme 1 article chacun (pas en unités).

## 5. Démo

- **Eau AWA** : 30 cl (150 F), 50 cl (200 F), 1 L (300 F), 1,5 L (400 F), 15 L (2 000 F) — remplace les deux « Eau minérale ».
- **Paquets** : Coca-Cola 33 cl et Sprite 33 cl « Pack de 6 » (2 200 F) ; Bouillon cube à la pièce (25 F) avec « Boîte de 20 » (450 F)… (le produit « Bouillon cube (boîte) » devient « Bouillon cube »).
- **Au poids** : Oignons (600 F/kg), Riz au détail (650 F/kg), Sucre au détail (750 F/kg).
- Les illustrations existantes sont réutilisées (eau en bouteille, sac, oignons).

## 6. Hors périmètre

Balance connectée, saisie « pour 500 F » au poids, prix dégressifs automatiques, stock propre aux paquets, variantes à plusieurs axes (taille × parfum).

## 7. Tests attendus

- Domaine : ajout au panier d'un paquet (prix, coût, stockUnits, fusion), ligne au poids (arrondi, coût, grammes), mouvements de vente et d'annulation en unités, migration des anciennes données, unicité des codes-barres paquets, regroupement des tuiles.
- Écrans : choix du format puis ajout ; choix unité/paquet ; saisie du poids (0,750 → 450 F) ; scan d'un code de paquet ; stock après vente d'un pack puis après annulation ; achat et inventaire en kg ; fiche produit (ajout de format, paquet, bascule au poids refusée si mouvements).
