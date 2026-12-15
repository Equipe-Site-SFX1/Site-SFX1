# Billetterie SFX1 — passage de SumUp à Stripe

Sources du script Google de la billetterie (Google Sheet « Billetterie », menu Extensions > Apps Script) :

| Fichier du dépôt | Fichier dans Apps Script |
|---|---|
| `apps-script/Code.gs` | `Code.gs` |
| `apps-script/API.gs` | `API.gs` |
| `apps-script/Index.html` | `Index` (page de réservation servie par Google) |
| `apps-script/AdminPaiements.html` | `AdminPaiements` (panneau d'administration) |

La page publique est `salleducentre/reservation/index.html`, générée à partir de `Index.html` + un pont
vers le script (voir CLAUDE.md). Après toute modification de `Index.html`, la régénérer.

## Ce qui change

- **Stripe remplace SumUp** : carte bancaire, Bancontact (selon les moyens activés dans le tableau de bord
  Stripe). Le visiteur paie sur la page sécurisée de Stripe, puis revient sur la page de réservation, qui
  confirme le paiement automatiquement. Le script vérifie aussi les paiements toutes les 5 minutes.
- **Trois cases à cocher dans l'onglet CONFIGURATION** : « Paiement Stripe (carte, Bancontact) »,
  « Paiement par virement (QR code) », « Paiement sur place ». Seuls les modes cochés sont proposés.
  Au départ : Stripe seul.
- **Paiement sur place** : places réservées (statut `A_PAYER_SUR_PLACE`), sans délai ; validation dans le
  panneau d'administration (« Valider le paiement reçu sur place ») → e-mail de confirmation.
- Délai de paiement Stripe : 45 minutes. Passé ce délai, la page de paiement Stripe est fermée et les places
  sont libérées. Un paiement arrivé malgré tout après libération est signalé « PAIEMENT TARDIF » (jamais perdu).
- Les anciennes réservations SumUp éventuelles restent suivies (clés SumUp conservées si présentes).

## Mise à jour du 15/12/2026 : libération de places et redistribution de la liste d'attente

- Panneau > Plan de salle : cliquer des sièges occupés (contour rouge) > « Libérer pour la liste d'attente ».
- Panneau > Liste d'attente : « Lancer la redistribution ». Les places libres sont proposées par e-mail dans
  l'ordre d'inscription (places demandées, ou les dernières places restantes), 48 h pour payer par Stripe ;
  sans paiement ou en cas de refus, elles passent à la personne suivante. Bouton « Mettre en pause ».
- Installation : recopier les 4 fichiers, **Déployer > Gérer les déploiements > Nouvelle version**, puis
  exécuter `installerMiseAJour2027` (ajoute 3 colonnes à LISTE_ATTENTE) et `verifierInstallation`.
- Tests : `node billetterie/tests/test-redistribution.js`.

## Installation (une fois, sur ordinateur, ~15 minutes)

1. **Copie de sécurité** : Fichier > Créer une copie de la Google Sheet.
2. **Apps Script** (Extensions > Apps Script) : pour chacun des 4 fichiers, ouvrir le fichier, tout
   sélectionner (Ctrl + A), coller le contenu du fichier du dépôt, enregistrer (disquette).
3. **Clé Stripe** : ⚙ Paramètres du projet > Propriétés du script > Ajouter une propriété :
   nom `STRIPE_SECRET_KEY`, valeur = clé secrète de test `sk_test_…` (plus tard : clé restreinte `rk_live_…`
   avec le seul droit « Checkout Sessions : écriture »). Enregistrer.
4. **Mise à jour du classeur** : dans l'éditeur, choisir la fonction `installerMiseAJour2027` > Exécuter.
   Elle ajoute les 3 cases dans CONFIGURATION (Stripe coché) sans toucher aux réservations.
5. **Vérification** : exécuter `verifierInstallation` (lecture seule) et `testerConnexionStripe`.
6. **Déployer** > Gérer les déploiements > crayon > Version : **Nouvelle version** > Déployer
   (ne pas créer de « Nouveau déploiement » : l'adresse /exec changerait).
7. Prévenir le développeur : la nouvelle page `salleducentre/reservation/` est alors mise en ligne.

## Test en mode test Stripe

1. Vente ouverte (menu Billetterie SFX1 > Vente : OUVRIR), sur la page de réservation, réserver 1 place.
2. Sur la page Stripe : carte `4242 4242 4242 4242`, date future quelconque, CVC `123`.
3. Retour automatique : « Paiement reçu, merci ! » ; ligne `PAYE` dans RESERVATIONS ; e-mail de confirmation.
4. Libérer la réservation de test dans le panneau d'administration, ou la laisser (mode test).
5. Tester aussi « Sur place » (cocher la case) puis « Valider le paiement reçu sur place ».

## Passage en paiement réel

1. Stripe : activer le compte (informations de l'ASBL, compte bancaire), quitter le mode test.
2. Créer une **clé restreinte** (Développeurs > Clés API > Créer une clé restreinte) : seul droit
   « Checkout Sessions : écriture ». Remplacer la valeur de `STRIPE_SECRET_KEY` par cette clé `rk_live_…`.
3. Exécuter `testerConnexionStripe` (doit indiquer MODE RÉEL), puis une réservation réelle de contrôle.

Ne jamais écrire une clé Stripe dans la feuille, dans un e-mail ou dans le dépôt GitHub.
