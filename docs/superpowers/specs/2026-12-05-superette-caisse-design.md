# Application de caisse et de gestion pour supérette — Conception

Date : 2026-12-05
Statut : conception validée en discussion, en attente de relecture du document

## 1. Objectif

Donner à une supérette familiale (Afrique, paiements en espèces et Mobile Money) une application pour :

- **encaisser** les clients au comptoir (scan ou recherche, paiement, ticket imprimé) ;
- **suivre le stock** (décrément automatique, alertes, ajustements, inventaire) ;
- **enregistrer les achats fournisseurs** (entrées de stock, prix d'achat, marge) ;
- **consulter les rapports** (chiffre d'affaires, produits les plus vendus, marge, clôtures de caisse).

L'application fonctionne sur **Android et iOS**, sur **tablette (usage principal, paysage) et téléphone**, utilisée par **plusieurs personnes sur plusieurs appareils** partageant les mêmes données, et **doit continuer à fonctionner sans Internet**.

### Critères de réussite

- Un caissier encaisse une vente de 5 articles (scan + espèces + ticket) en moins de 30 secondes.
- Une coupure Internet d'une journée n'empêche aucune vente et ne fait perdre aucune donnée ; tout se synchronise au retour du réseau.
- Deux caisses hors ligne qui vendent le même produit aboutissent au bon stock après synchronisation.
- La gérante voit chaque soir le CA du jour, réparti espèces / Mobile Money, et l'écart de caisse.

### Hors périmètre de la v1

Crédit clients (carnet de dettes), promotions et remises, produits vendus au poids, commandes en ligne, multi-boutiques, encaissement électronique intégré (Mobile Money est seulement noté, pas prélevé par l'app), TVA détaillée sur le ticket.

## 2. Choix techniques

| Élément | Choix | Raison |
|---|---|---|
| Interface | React + TypeScript + Vite | Même pile que `jys-gestion` ; design itéré dans le navigateur |
| Application native | Capacitor (Android + iOS) | Accès Bluetooth (imprimante) et caméra (scan) ; une PWA ne peut pas imprimer en Bluetooth sur iPhone |
| Base locale | SQLite (`@capacitor-community/sqlite` ; `jeep-sqlite`/sql.js dans le navigateur pendant le design) | Fonctionnement complet hors ligne |
| Serveur | Supabase (Postgres + Auth) | Partage entre appareils, sauvegarde, rapports |
| Scan | ML Kit via `@capacitor-mlkit/barcode-scanning` ; douchette Bluetooth en mode clavier | Rapide, hors ligne |
| Impression | ESC/POS sur Bluetooth (BLE / SPP selon modèle) via plugin Capacitor | Imprimantes thermiques 58 mm courantes |
| Tests | Vitest + Testing Library | Comme `jys-gestion` |

Approches écartées : React Native/Expo (autre outillage, pas d'itération dans le navigateur), PWA seule (pas d'impression Bluetooth sur iOS), service de synchronisation payant type PowerSync (inutile grâce au modèle « ajout seulement », voir §5).

## 3. Utilisateurs et accès

- **Compte boutique** : un compte Supabase (e-mail + mot de passe) connecté une fois par appareil.
- **Employés** : chaque personne a un nom, un rôle et un **PIN à 4 chiffres** (stocké haché). Le PIN sert à déverrouiller l'app et à changer de caissier (bouton cadenas). Il est vérifié localement, donc fonctionne hors ligne.
- **Rôles** :
  - **Gérante** : tout.
  - **Caissier** : caisse, historique de ses ventes (réimpression), ouverture/clôture de sa caisse. Ne voit pas les prix d'achat ni les marges ; ne modifie ni prix, ni produits, ni stock (sauf via les ventes) ; ne peut pas annuler une vente sans le PIN de la gérante.
- **Compromis assumé** : les rôles sont appliqués dans l'application, pas par le serveur (un seul compte Supabase par boutique). Chaque vente, annulation et ajustement enregistre l'employé auteur, pour la traçabilité.

## 4. Écrans

Mise en page de référence : captures dans `docs/references/`. On reprend l'organisation et la sobriété de ces écrans avec une identité visuelle propre (nom, couleurs, logo de la boutique) — on ne reproduit pas la marque de l'éditeur de ces captures.

### 4.1 Cadre commun

- **Tablette** : barre de navigation verticale à gauche (icônes : Caisse, Ventes, Produits, Stock, Achats, Rapports, Réglages) ; en bas de la barre : cadenas (changer d'employé), état imprimante, état de synchronisation.
- **Téléphone** : barre d'onglets en bas (Caisse, Ventes, Stock, Rapports, Plus) ; le panier de la caisse devient un volet qui monte depuis le bas.
- **Indicateur de synchronisation** toujours visible : « ✓ Synchronisé » / « Hors ligne — 3 ventes en attente ».
- Les entrées du menu non autorisées pour le rôle courant sont masquées.

### 4.2 Caisse (réf. images 1 et 5)

- **Gauche** : champ de recherche avec bouton scan intégré ; onglets de catégories (Favoris en premier) ; grille de tuiles produits (photo si disponible, sinon tuile de couleur de la catégorie avec le nom et le prix) ; tuiles d'action « Vente libre » (montant et libellé saisis) et « Mettre en attente ».
- **Droite** : panier — lignes avec quantité (« 2× »), nom, prix unitaire, total ligne ; toucher une ligne pour changer la quantité ou la retirer ; bouton corbeille pour vider ; nombre d'articles.
- **Bas du panier** : grand bouton principal « Encaisser 12 500 F ».
- **Paniers en attente** : un client qui a oublié quelque chose ; le panier est mis de côté et rappelé plus tard (stocké localement sur l'appareil).
- Scan d'un code inconnu : gérante → « Créer ce produit » (fiche pré-remplie avec le code) ; caissier → message « Produit inconnu ».
- Stock à zéro : la vente reste possible (le stock passe en négatif et apparaît en alerte), car le produit est physiquement là.

### 4.3 Paiement (réf. image 2)

- Montant total en très grand.
- **Espèces** : montants rapides calculés (montant exact, puis le multiple supérieur suivant de 1 000, de 5 000 et de 10 000 ; ex. 12 500 → `12 500` · `13 000` · `15 000` · `20 000` · `Autre`). Affichage en grand de la **monnaie à rendre**.
- **Mobile Money** : Orange Money, Wave, MTN MoMo (liste modifiable dans Réglages) ; champ facultatif « Référence de transaction ».
- **Partager le paiement** : plusieurs paiements sur une même vente (ex. 5 000 espèces + 7 500 Wave) ; le bouton de validation n'est actif que quand le total est couvert.
- Validation → vente enregistrée → ticket imprimé automatiquement (désactivable) → écran « Vente terminée » avec « Réimprimer » et « Nouvelle vente ».

### 4.4 Ventes (historique)

Liste des ventes (filtre par jour, employé, mode de paiement) ; détail d'une vente ; **Réimprimer** ; **Annuler la vente** (gérante, motif obligatoire) → la vente passe au statut « annulée » (motif, auteur, date) et des mouvements de stock de type `void` remettent les articles en stock.

### 4.5 Produits

Liste avec recherche et filtre par catégorie. Fiche : nom, code(s)-barres, catégorie, prix de vente, prix d'achat (gérante), seuil d'alerte, photo (facultative), favori (oui/non), actif/archivé. Gestion des catégories (nom, couleur). Création rapide par scan.

### 4.6 Stock et inventaire (réf. image 3)

- Liste : produit, quantité actuelle, seuil ; filtre « À commander » (quantité ≤ seuil).
- **Ajustement** d'un produit : +/− quantité avec motif (casse, périmé, vol, correction).
- **Inventaire** : caméra de scan en haut, liste en dessous, pavé numérique à droite pour saisir la quantité comptée ; « Enregistrer le brouillon » / « Valider ». À la validation, chaque écart devient un mouvement d'ajustement de motif « inventaire ».

### 4.7 Achats fournisseurs

- Fournisseurs : nom, téléphone, note.
- **Nouvelle livraison** : fournisseur, date, lignes (produit par scan ou recherche, quantité, prix d'achat unitaire), total. Validation → mouvements d'entrée de stock et mise à jour du prix d'achat du produit (dernier prix payé).
- Historique des livraisons.

### 4.8 Rapports (réf. image 4)

- Menu gauche : **Ventes**, **Tiroir-caisse en cours**, **Clôtures**.
- **Ventes** : périodes 1J / 1S / 1M / 3M / 1A ; tuiles CA, nombre de ventes, panier moyen, marge brute (gérante), chacune avec la variation en % par rapport à la période précédente ; répartition espèces / Mobile Money (par opérateur) ; histogramme du CA ; top 10 des produits (quantité et CA).
- **Tiroir-caisse en cours** : fond de caisse + ventes en espèces − rendus = espèces attendues.
- **Clôtures** : historique des sessions de caisse (attendu, compté, écart, employé) ; impression du rapport de clôture.

### 4.9 Sessions de caisse

Ouverture (par appareil) avec le fond de caisse ; clôture avec saisie des espèces comptées → écart calculé et enregistré ; impression du rapport de clôture. On ne peut encaisser qu'avec une session ouverte sur l'appareil.

### 4.10 Réglages

Boutique (nom, adresse, téléphone, logo, message de fin de ticket) ; monnaie (par défaut FCFA, sans décimales, symbole « F ») ; opérateurs Mobile Money ; employés et PIN (gérante) ; imprimante (recherche, association, impression test, impression automatique oui/non) ; nom de l'appareil et préfixe de ticket ; compte boutique (déconnexion).

## 5. Données et synchronisation

### 5.1 Principe

Chaque appareil contient **toute la base de la boutique** en SQLite et fonctionne entièrement en local. Supabase est le point de rendez-vous : il reçoit les écritures de chaque appareil et les redistribue aux autres.

### 5.2 Tables

Toutes les tables ont : `id` (UUID généré sur l'appareil), `shop_id`, `created_at`, `updated_at`, `device_id`, `deleted_at` (suppression logique).

| Table | Contenu | Mode |
|---|---|---|
| `settings` | Réglages de la boutique | modifiable |
| `employees` | nom, rôle, `pin_hash`, actif | modifiable |
| `devices` | nom, préfixe de ticket, dernier numéro | modifiable |
| `categories` | nom, couleur, ordre | modifiable |
| `products` | nom, catégorie, prix vente, prix achat, seuil, favori, photo, actif | modifiable |
| `product_barcodes` | produit, code | modifiable |
| `suppliers` | nom, téléphone, note | modifiable |
| `cash_sessions` | appareil, employé, ouverture, fond, clôture, espèces comptées, attendu | ouverture puis clôture uniquement |
| `sales` | numéro de ticket, session, employé, total, statut (`completed` / `voided`), vente annulée liée | ajout seulement (+ statut d'annulation) |
| `sale_lines` | vente, produit, libellé, quantité, prix unitaire, prix d'achat au moment de la vente | ajout seulement |
| `payments` | vente, méthode (`cash` / opérateur), montant, montant reçu, monnaie rendue, référence | ajout seulement |
| `purchases` | fournisseur, date, total, employé | ajout seulement |
| `purchase_lines` | achat, produit, quantité, prix unitaire | ajout seulement |
| `stock_movements` | produit, quantité signée, type (`sale`, `void`, `purchase`, `adjustment`, `inventory`), référence, motif, employé | ajout seulement |

**Montants** : entiers dans la plus petite unité de la monnaie (pour le FCFA, le franc). Aucun nombre à virgule pour l'argent.

**Stock d'un produit** = somme de ses `stock_movements`. Il n'existe pas de colonne « quantité » modifiable. Une vue locale met ce total en cache pour la rapidité.

**Prix d'achat figé** : `sale_lines` garde le prix d'achat au moment de la vente, pour que la marge historique ne change pas quand le prix d'achat évolue.

### 5.3 Synchronisation

- **File d'attente** (`outbox`) locale : chaque écriture y ajoute une entrée dans la même transaction SQLite.
- **Envoi** : quand le réseau est disponible (au démarrage, toutes les 30 s, et après chaque vente), l'appareil envoie la file par lots à Supabase en `upsert` sur `id`. Renvoyer la même entrée ne crée pas de doublon. Une entrée n'est retirée de la file qu'après confirmation du serveur.
- **Réception** : l'appareil demande les lignes modifiées depuis son dernier curseur. Le curseur est un numéro de séquence serveur (`server_seq`, attribué par un trigger Postgres à chaque écriture) et non l'heure de l'appareil, qui peut être fausse.
- **Conflits** : tables « ajout seulement » → aucun conflit possible. Tables « modifiable » → la dernière écriture reçue par le serveur gagne (en pratique, seule la gérante les modifie).
- **Numéros de ticket** : `<préfixe appareil>-<compteur local>` (ex. `C1-000123`), sans collision possible hors ligne.
- **Premier démarrage d'un appareil** : téléchargement complet de la base de la boutique, avec écran de progression.
- **Sécurité serveur** : Row Level Security Supabase — un compte ne voit et n'écrit que les lignes de son `shop_id`.

### 5.4 Gestion des erreurs

- Échec d'envoi (réseau, serveur) : nouvelle tentative avec délai croissant ; la file est conservée ; l'indicateur affiche le nombre d'éléments en attente.
- Rejet définitif d'une ligne par le serveur (donnée invalide) : la ligne est mise de côté, signalée dans Réglages → Synchronisation, et n'empêche pas l'envoi des autres.
- Imprimante absente ou en erreur : la vente est enregistrée ; message « Ticket non imprimé » avec « Réessayer ».
- Caméra refusée : message expliquant comment autoriser, et la recherche par nom reste disponible.
- Toutes les écritures d'une vente (vente, lignes, paiements, mouvements, file d'attente) se font dans **une seule transaction** : soit tout est enregistré, soit rien.

## 6. Ticket de caisse

Imprimante thermique Bluetooth 58 mm (ESC/POS), 32 caractères par ligne. Contenu : logo (si l'imprimante le permet), nom, adresse et téléphone de la boutique ; numéro de ticket, date et heure, caissier ; lignes (quantité × libellé, total ligne) ; total ; paiement(s), montant reçu, monnaie rendue ; message de fin. Le rapport de clôture s'imprime sur la même imprimante.

## 7. Organisation du code

Dépôt : `~/Documents/superette`.

```
src/
  domain/        logique pure, sans React ni base : calculs de panier, montants rapides,
                 monnaie rendue, stock, rapports, numéros de ticket, permissions
  data/          accès SQLite (schéma, migrations, requêtes), outbox
  sync/          envoi / réception Supabase, curseur, nouvelles tentatives
  devices/       interfaces Scanner et Printer + implémentations (simulée, Capacitor)
  ui/            composants communs (tuiles, pavé numérique, barre de navigation…)
  features/      un dossier par écran : pos, payment, sales, products, stock,
                 purchases, reports, cash-session, settings, auth
  demo/          données de démonstration (~100 produits de supérette)
supabase/        migrations SQL (tables, RLS, trigger server_seq)
```

- `domain/` ne dépend de rien. C'est là que vivent les règles métier, testées en priorité.
- `devices/` expose des interfaces (`Scanner.scan()`, `Printer.print(ticket)`). Pendant la phase de design, des versions **simulées** sont utilisées : le scan propose une liste de codes et l'impression affiche un aperçu du ticket à l'écran.

## 8. Tests

- **Unitaires (`domain/`)** : total du panier, montants rapides en espèces, monnaie rendue, paiement partagé, calcul du stock à partir des mouvements, annulation, chiffres des rapports et variations, écart de clôture, numérotation des tickets, permissions par rôle.
- **Données et synchronisation** : enregistrement d'une vente en une transaction ; renvoi de la file sans doublon ; scénario « deux appareils hors ligne vendent le même produit » → stock correct après synchronisation.
- **Écrans** : parcours principal de caisse (ajout par scan simulé → paiement espèces → ticket simulé) avec Testing Library.
- **Sur appareil (phase 3)** : essais manuels du scan caméra, de la douchette et de l'imprimante sur la tablette réelle.

## 9. Étapes

1. **Design** : écrans React avec données de démonstration, scan et impression simulés, base locale dans le navigateur. Itérations avec la gérante jusqu'à validation visuelle sur tablette et téléphone.
2. **Fonctionnement** : base SQLite complète, ventes, stock, achats, rapports, sessions de caisse, employés et PIN, synchronisation Supabase, tests.
3. **Appareils** : projets Android et iOS Capacitor, scan ML Kit, impression Bluetooth réelle, essais sur la tablette de la boutique.
4. **Déploiement** : comptes développeur (Google Play environ 25 $ une fois, Apple 99 $ par an), publication sur les stores.

Chaque étape fera l'objet de son propre plan de mise en œuvre.
