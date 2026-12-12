# Pong Hero — Académie & Simulateur 3D de Tennis de Table

Apprendre le ping-pong simplement et sans jargon : comprendre la physique des effets, réussir et retourner chaque service (coupé, lifté, pioche, marteau, faux-coupé mou), regarder les meilleures vidéos gratuites en français, tester ses réflexes tactiques en quiz et s’entraîner dans un **simulateur jeu vidéo 3D** avec l’avatar 3D du coach.

Construit sur **Anthony Design System (ADS 1.0 — Atlas × Blueprint)**, autonome et sans backend.

## Démarrer en local

Servir le dossier `docs/` avec un serveur HTTP local (requis pour le chargement des modules ES Three.js dans `simulateur.html`) :

```bash
python3 -m http.server 8080 --directory docs
```

Puis ouvrir `http://localhost:8080`.

## Fonctionnalités principales

- **Académie vulgarisée (`docs/index.html`)** :
  - **Fondations débutant** : prise orthodoxe souple (3/10), lancer réglementaire de 16 cm main ouverte, posture d’attente, diagnostic des 5 erreurs classiques et checklist de progression persistée dans `localStorage`.
  - **Laboratoire physique interactif des 5 effets** : simulation SVG animée en temps réel (vue de profil + vue du dessus) permettant de régler l’inclinaison verticale (`-40°` à `+45°`) et la visée latérale (`-30°` à `+30°`) sur chaque effet, avec contrôle Pause/Lecture conforme WCAG 2.2.2.
  - **Encyclopédie Services & Remises** : 6 fiches côte à côte (*Comment le faire* vs *Comment le renvoyer*) reliées directement aux exercices du simulateur 3D.
  - **Vidéothèque gratuite en français** : 12 tutoriels vérifiés (Jean-Philippe Gatien, Sikana FR / FFTT, Joé Seyfried, NSJTT Nantes, Tactique & Stratégie TT) filtrables par thème et mot-clé, avec lecteur `<dialog>` `youtube-nocookie.com`.
  - **Grand Quiz Tactique (15 questions, 2 parcours)** : situations réelles de match commentées par le Coach 3D avec score, série et gain d’XP.
- **Simulateur Jeu Vidéo 3D (`docs/simulateur.html`)** :
  - Arène 3D WebGL (Three.js embarqué localement dans `docs/assets/vendor/`) avec **Avatar 3D animé** (lancer à 16 cm, préparation et gestes distincts pour coupé, lifté, pioche, marteau et faux-coupé), balle bi-colore pour visualiser l’axe de rotation et effets sonores Web Audio synthétisés.
  - **Mode 1 — Retour de service** : lecture d’effet (avec ou sans Vision Rayons-X et Ralenti `0.7×`), contrôle de l’inclinaison (`1/2/3` ou molette) et de la visée latérale (`Q/S/D`), diagnostic physique immédiat après chaque coup.
  - **Mode 2 — À toi de servir (Avatar 3D)** : caméra derrière ton avatar 3D, sphère interactive de point de frottement sur la balle, réglage du toucher (frotté fin, rapide, feinte à plat) et du 1er rebond (court à 2 rebonds ou long) avec 4 missions guidées.
  - **Mode 3 — Match officiel en 11 points** : échanges continus, service alterné tous les 2 points et lecture réelle sans indice préalable.

## Structure

- `design-tokens.json` & `docs/assets/tokens.css` : tokens ADS 1.0 (thèmes clair glacier et sombre bleu nuit).
- `docs/assets/components.css` & `docs/assets/ads.js` : composants et comportements de base ADS.
- `docs/assets/pong.css` : styles métier Pong Hero utilisant exclusivement les variables CSS ADS.
- `docs/assets/academy.js` : logique interactive de l’académie, du labo 2D, des vidéos et des quiz.
- `docs/assets/simulator3d.js` : moteur 3D WebGL, physique Magnus/caoutchouc et avatar 3D.
- `docs/assets/img/` : visuels 3D générés à partir de la mascotte du coach.
- `tests/validate.py` : vérification statique des pages HTML, IDs uniques, liens/ancres, parité des tokens et absence de couleurs hexadécimales codées en dur.

## Validation

```bash
python3 tests/validate.py
node --check docs/assets/ads.js
node --check docs/assets/academy.js
node --check docs/assets/simulator3d.js
```
