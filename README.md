# FRONTLINE — Guerre & Marché

Prototype web responsive de stratégie multijoueur : lobby par code à 6 chiffres, partie de 60 minutes, carte de provinces, armée de départ et marché de ressources avec ordres à cours limité.

## 1. Configurer Supabase

1. Créez un projet gratuit sur https://supabase.com.
2. Dans **Authentication → Sign In / Providers**, activez **Anonymous Sign-Ins**.
3. Dans **SQL Editor**, collez et exécutez `supabase/setup.sql`.
4. Dans **Project Settings → API**, copiez l'URL du projet et la clé publique `publishable` (ou l'ancienne clé `anon`). Ne copiez jamais `service_role` / `secret`.
5. Ouvrez `config.js` et remplacez les deux valeurs de démonstration.

## 2. Tester

Ouvrez `index.html` avec un serveur web local (pas en double-cliquant sur le fichier, car les modules ES sont bloqués par certains navigateurs). Par exemple avec Python :

```bash
python -m http.server 8000
```

Puis ouvrez http://localhost:8000.

## 3. Publier gratuitement sur GitHub Pages

1. Créez un dépôt GitHub.
2. Téléversez tous les fichiers et le dossier `supabase`.
3. Dans **Settings → Pages**, choisissez `Deploy from a branch`, branche `main`, dossier `/ (root)`.
4. Attendez la publication et ouvrez l'adresse affichée par GitHub Pages.

Chaque joueur ouvre la même adresse, choisit un pseudonyme et saisit le code de session à 6 chiffres.

## Fonctionnalités présentes

- Interface responsive navigateur PC/téléphone.
- Authentification anonyme (aucun email ni mot de passe demandé).
- Création et accès à une session privée par code numérique.
- Lobby avec présence des joueurs et lancement par l'organisateur.
- Chronomètre de 60 minutes synchronisé sur l'heure de départ serveur.
- Carte de provinces de démonstration et sélection de province.
- Marché avec ordres achat/vente à cours limité, appariement atomique côté PostgreSQL et réservation des ressources / liquidités.
- Mode aperçu local sans Supabase pour explorer l'interface.

## Version 2 — modules jouables en démonstration locale

- Production de ressources toutes les 30 secondes selon les provinces contrôlées.
- Cours indicatifs qui évoluent régulièrement dans le mode démonstration.
- Carnet de marché avec liquidité simulée par un adversaire IA et exécution des ordres croisés.
- Recrutement de 25 soldats.
- Déplacements et attaques instantanés entre provinces voisines.
- Résolution automatique des combats et changement de propriétaire.
- Fin de partie locale avec score territorial, trésorerie et effectifs.

## Limites du prototype multijoueur en ligne

Les mécaniques de conquête, production et évolution des prix sont jouables dans le mode démonstration local sur un seul navigateur. Elles ne sont pas encore synchronisées entre les participants distants. En mode Supabase, le lobby et le marché sont connectés à la base ; le moteur militaire multijoueur persistant, les bots serveur, la diplomatie et les conditions de victoire partagées restent à développer. Les ordres non exécutés restent réservés jusqu'à la fin de partie : l'annulation et le remboursement des ordres en attente seront ajoutés ensuite.

## Sécurité

Le navigateur utilise uniquement la clé publique Supabase. Les opérations sensibles du marché sont exécutées dans des fonctions PostgreSQL, pas dans le client. Les tables ont RLS activé et les lectures sont limitées aux membres d'une session.


## Publication GitHub Pages (nouveau dépôt)

1. Créez un dépôt public séparé nommé `Frontline` dans le compte GitHub `Vindetta0228` (ne pas réutiliser `Loup-Garou`).
2. Téléversez le contenu de ce dossier à la racine du dépôt, y compris `.github/workflows/pages.yml` et `.nojekyll`.
3. Dans GitHub, ouvrez **Settings → Pages** et sélectionnez **GitHub Actions** comme source.
4. Le workflow publiera automatiquement le site à chaque push sur `main`.
5. Avant le premier test en ligne, configurez `config.js` avec l'URL et la clé publique d'un projet Supabase dédié à FRONTLINE, puis exécutez `supabase/setup.sql` et activez les connexions anonymes.

Le dépôt `Loup-Garou` existant n'est pas modifié.
