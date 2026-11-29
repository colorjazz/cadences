# Cadence — entraînement en famille

Application web pour téléphone (Android et iPhone) qui donne à chaque membre de la famille son propre programme sur les machines du gym et un aperçu de la progression des autres.

Elle s’installe sur l’écran d’accueil comme une app, fonctionne sans réseau au gym et synchronise les données de toute la famille avec Firebase.

## Fonctions

- **Accueil** : ligne de la semaine (dépliable en calendrier du mois, flamme sur chaque jour où un entraînement est fait), grande carte de la séance du jour avec le bouton Démarrer, résumé de la semaine.
- **Programme selon l’objectif** (perte de poids, masse, force, endurance, tonification, santé) et le niveau, planifié sur les jours choisis.
- **46 exercices sur machines, poulies, haltères et cardio** avec illustration du mouvement, consignes et erreur fréquente.
- **Invitations** : planifier une séance et inviter des membres ; ils reçoivent la notification sur leur téléphone et acceptent ou déclinent.
- **Séance guidée** : ressenti avant/après, charges et répétitions, minuterie de repos, écran qui reste allumé, « avec qui ».
- **Entraînements personnalisés**, **santé** (poids, sommeil, pouls, tension, stress), **badges**, **séries**, **coach IA** (Gemini), **Spotify**.

## Mise en ligne pas à pas

Le site est hébergé sur Netlify et se met à jour à chaque `git push` sur `main`. Sans Firebase, chaque téléphone garde ses propres données. Les étapes ci-dessous activent le stockage partagé.

### 1. Créer le projet Firebase (gratuit)

1. Aller sur https://console.firebase.google.com et cliquer **Créer un projet** (ex. `cadence-famille`). Google Analytics n’est pas nécessaire.
2. Menu **Build > Authentication > Commencer**, onglet **Sign-in method**, activer **Adresse e-mail/Mot de passe**.
3. Toujours dans Authentication, onglet **Paramètres > Domaines autorisés** : ajouter `cadencesapp.netlify.app`.
4. Menu **Build > Firestore Database > Créer une base de données**. Emplacement : `northamerica-northeast1 (Montréal)`. Démarrer en **mode production**.
5. Dans Firestore, onglet **Règles** : remplacer tout le contenu par celui du fichier [`firestore.rules`](firestore.rules) de ce dépôt, puis **Publier**.
6. Roue dentée **Paramètres du projet > Général > Vos applications** : cliquer l’icône **Web** (`</>`), donner un nom, ne pas cocher Hosting. Firebase affiche un bloc `firebaseConfig` : garder `apiKey`, `authDomain`, `projectId` et `appId` pour l’étape 3.

### 2. Obtenir la clé Gemini (coach IA)

1. Aller sur https://aistudio.google.com/apikey et cliquer **Create API key**.
2. Copier la clé. Elle reste secrète : elle ira seulement dans Netlify, jamais dans le code.

### 3. Configurer Netlify

Dans Netlify : **Site configuration > Environment variables > Add a variable**. Ajouter :

| Variable | Valeur |
| --- | --- |
| `VITE_FIREBASE_API_KEY` | `apiKey` de l’étape 1.6 |
| `VITE_FIREBASE_AUTH_DOMAIN` | `authDomain` |
| `VITE_FIREBASE_PROJECT_ID` | `projectId` |
| `VITE_FIREBASE_APP_ID` | `appId` |
| `FIREBASE_PROJECT_ID` | le même `projectId` (sert à réserver le coach IA aux membres connectés) |
| `GEMINI_API_KEY` | la clé de l’étape 2 |

Puis **Deploys > Trigger deploy > Deploy site**. Les variables `VITE_…` sont lues au moment de la construction : il faut redéployer après chaque changement.

### 4. Premier lancement

1. Sur ton téléphone, ouvrir https://cadencesapp.netlify.app et **Créer un compte**.
2. **Créer la famille**. Si ce téléphone contenait déjà des données (ex. ton profil), coche « Mettre en ligne les données de ce téléphone ».
3. Dans **Plus > Mon profil**, le **code de famille** (6 caractères) s’affiche avec un bouton Partager.
4. Chaque membre ouvre le lien, crée son compte, choisit **Rejoindre avec un code**, puis crée son profil (ou choisit son profil s’il existait déjà).

### 5. Installer sur l’écran d’accueil

- **Android (Chrome)** : bouton **Installer** sur l’accueil de l’app, ou menu ⋮ > **Ajouter à l’écran d’accueil**.
- **iPhone (Safari)** : bouton **Partager** > **Sur l’écran d’accueil**. Sur iPhone, les notifications ne fonctionnent que depuis l’app installée (iOS 16.4 ou plus récent).

### 6. Spotify (facultatif)

1. https://developer.spotify.com/dashboard > **Create app**. Redirect URI : `https://cadencesapp.netlify.app/`. Cocher **Web API**.
2. Copier le **Client ID** dans la variable Netlify `VITE_SPOTIFY_CLIENT_ID`, puis redéployer.
3. Tant que l’app Spotify est en mode développement, ajouter le courriel Spotify de chaque membre dans **User Management**.

Sans cette étape, on peut quand même coller des liens de listes Spotify ; elles jouent dans le lecteur intégré.

## Développement

```bash
npm install
cp .env.example .env
npm run dev
```

Pour tester sans vrai projet Firebase, avec les émulateurs (Java requis) :

```bash
npx firebase-tools emulators:start --only auth,firestore --project demo-cadence
```

```bash
VITE_FIREBASE_API_KEY=demo VITE_FIREBASE_PROJECT_ID=demo-cadence VITE_FIREBASE_EMULATOR=1 npm run dev
```

## Comment les données sont stockées

- `families/{id}` : nom, code d’invitation, comptes membres.
- `families/{id}/members|sessions|invitations|notifications|health|templates|playlists|unlocked/{id}` : un document par élément, pour que deux téléphones puissent écrire en même temps.
- Firestore garde une copie sur le téléphone : l’app fonctionne sans réseau et se synchronise ensuite.
- Les règles (`firestore.rules`) empêchent une famille de lire les données d’une autre.

## Limites connues

- Les notifications arrivent quand l’app est ouverte (ou en arrière-plan récent). Recevoir une invitation app fermée demande des notifications push (Firebase Cloud Messaging) : prochaine étape possible.
- Les illustrations des exercices ont été générées par IA (`npm run images` pour les régénérer) ; elles sont indicatives.

## Structure

- `src/lib/cloud.ts` — Firebase : comptes, famille, synchronisation
- `src/lib/store.ts` — état de l’app, invitations, notifications
- `src/lib/program.ts` — génération du programme et planification
- `src/lib/gamification.ts` — XP, niveaux, séries, badges
- `netlify/functions/gemini.mts` — relais sécurisé vers Gemini
- `public/sw.js`, `public/manifest.webmanifest` — installation et mode hors ligne
- `src/pages/*` — écrans
