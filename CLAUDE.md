# Site du Collège Saint-François-Xavier I (SFX1) — Verviers

Site officiel de l'école, en production sur **https://sfx1.org** (www.sfx1.org redirige vers sfx1.org).
Collège Saint-François-Xavier I, Rue de Rome 18, 4800 Verviers · 087 39 39 39 · info@sfx1.org.
Responsable : Anthony Cipolla (directeur, anthony.cipolla@sfx1.org). Langue du site et des échanges : **français**.

## Règles à respecter (cahier des charges, toujours d'application)

- Ne jamais supprimer une rubrique ou un contenu de référence sans validation explicite.
- Respecter les textes institutionnels et les documents officiels (projet éducatif, ROI, grilles) : pas de réécriture du fond.
- Ne pas inventer d'actualités, de chiffres ou de dates présentés comme réels. En cas de doute, demander.
- RGPD : prudence sur les photos d'élèves (mineurs, autorisations) et sur les formulaires.
- Accessibilité (textes alternatifs, contrastes, focus visible, navigation clavier) et performance (images optimisées, pas de dépendance lourde).
- Conserver tous les fichiers sources.
- **DNS GoDaddy : ne jamais toucher aux enregistrements MX ni TXT existants** (messagerie Google Workspace). Le domaine reste enregistré chez GoDaddy. Enregistrements du site (depuis le 30/11/2026, hébergement OVH) : A @ et A salleducentre → 145.239.37.162 ; AAAA @ et AAAA salleducentre → 2001:41d0:301::30 ; CNAME www → sfx1.org ; TXT ovhcontrol et ovhcontrol.salleducentre (vérification OVH).
- Le site est publié (mode production) : aucune mention « à valider », aucune bannière de test.
- Ne jamais mentionner SFX2 / Institut Saint-François-Xavier 2 / Saints-Anges dans les contenus (exception : articles de presse existants sur la semaine jésuite).

## Architecture

Site **statique généré en Python** (aucun framework).

- `build.py` — générateur unique : gabarits en f-strings, une fonction par page décorée par `@page("fichier.html", titre, description, …)`, fonctions de blocs (`section()`, `btn()`, `pic()`, `kid_*` pour le fondamental, `salle_band()`, `grands_projets_html()`…).
- `data/contenus/*.json` — **un fichier JSON par rubrique** (actualités, équipe, fondamental, immersion_v2, tronc_commun, portes_ouvertes, salle, grands_projets, pedagogie, partenaires, options_site…). Chargés dans le dictionnaire `C`.
- `data/schema.json` — normalisation dictionnaires ↔ listes pour l'interface d'administration.
- `data/grilles.json` — grilles horaires des 2e et 3e degrés.
- `css/v5.css` (styles), `js/site.js` (menu, filtres, formulaire, crayons d'administration, barre mobile), `img/` (photos en .jpg + .webp, variantes 800/1600), `documents/` (PDF), `fonts/`, `icons/`.
- `admin/index.html` + `admin/config.yml` — interface d'administration **Sveltia CMS** (compatible Decap), backend GitHub sur ce dépôt ; bouton « Se connecter avec GitHub » géré par `admin/auth.php` sur OVH (application OAuth GitHub de l'organisation, identifiants dans `~/config-sfx1/github-oauth.php`, hors dépôt, écrit par `deploy-ovh.yml` depuis les secrets `GH_OAUTH_CLIENT_ID` / `GH_OAUTH_CLIENT_SECRET`), sans Netlify. Toute nouvelle rubrique JSON doit être déclarée dans `config.yml` ET reliée à sa section via le dictionnaire `EDIT` de `build.py` (titre de la section → nom de l'entrée) pour afficher le crayon.
- `.github/workflows/deploy-ovh.yml` — à chaque push sur `main`, GitHub Actions génère le site (`SFX1_HEBERGEUR=ovh python build.py public`) et l'envoie par SFTP dans `www/` chez OVH, ainsi que `salleducentre/` dans le dossier `salleducentre/`. Secrets du dépôt : `OVH_SFTP_HOST`, `OVH_SFTP_USER`, `OVH_SFTP_PASSWORD`.
- `netlify.toml` — ancienne construction Netlify, encore active jusqu'à la suppression de Netlify (voir MIGRATION-OVH.md).
- `outils/verifier-site.py` — vérification automatique (liens, ancres, images, débordements, erreurs console, bureau + mobile).
- `outil-pdf-grilles.py` — génération des PDF de grilles horaires.
- `deploy/` — fichiers copiés à la racine du site : `.htaccess` (OVH : en-têtes, https, www → sfx1.org, adresses sans .html, /portes-ouvertes/inscriptions) et `contact.php` (formulaire envoyé via Google Workspace SMTP ; identifiants dans `~/config-sfx1/smtp.php` sur le serveur, hors du dépôt).
- `salleducentre/` — site d'une page de la Salle du Centre (indépendant de `build.py`).
- `MIGRATION-OVH.md` — repères OVH, avancement et étapes restantes de la sortie de Netlify.

### Options du site (`data/contenus/options_site.json`)
`publication: true` (production : désactive `tbv()`, bannière de démo et noindex), `afficher_videos: false`, `adresse_site: https://sfx1.org`, `portail_url: https://monespace.sfx1.org/portail` (portail des enseignants dans Mon espace — remplace l’ancien Google Site —, page Espace numérique, lien du pied de page), `monespace_url: https://monespace.sfx1.org` (bouton « Mon espace » de l’en-tête et du menu mobile, lien de la phrase de l’Agenda ; depuis le 12/12/2026).

## Commandes

```bash
pip install -r requirements.txt            # Pillow
python build.py ../SFX1_TEST               # génère le site dans un dossier de test (hors du dépôt)
python -m http.server 8000 -d ../SFX1_TEST # aperçu local sur http://localhost:8000
python outils/verifier-site.py ../SFX1_TEST ../captures   # vérification (pip install playwright && playwright install chromium)
```

Le dossier `public/` est ignoré par git : GitHub Actions le génère lui-même. `SFX1_HEBERGEUR=ovh` produit la version OVH (formulaire `contact.php`, hébergeur OVH SAS dans les mentions légales).

## Publication

- Hébergement : **OVHcloud, offre Pro** (`ftwcuim.cluster130.hosting.ovh.net`, compte equipe.site@sfx1.org), certificats Let's Encrypt. Multisite : sfx1.org et www.sfx1.org → `./www`, salleducentre.sfx1.org → `./salleducentre`.
- Dépôt GitHub privé **Equipe-Site-SFX1/Site-SFX1** (organisation, propriétaires : anthonycipolla83 et le compte equipe.site), branche `main`. Chaque push publie le site chez OVH en environ 1 minute (suivi : onglet Actions du dépôt).
- Les modifications de contenu faites dans `/admin/` (crayons) créent des commits directement sur `main` : **toujours faire `git pull` avant de travailler**.
- Toujours générer le site et lancer `outils/verifier-site.py` avant un commit (résultat attendu : « AUCUN PROBLÈME »). Vérifier aussi visuellement la page modifiée en 1280 px et 390 px.
- Ne jamais committer de jeton, mot de passe ou fichier `.env`.

## Points de contenu importants

- **Immersion en néerlandais** (heures par semaine, cours de néerlandais compris) : S1 8 h · S2 10 h · S3 10 h · 3e 11 h (maximum) · 4e 9 h (4 néerlandais + 2 histoire + 2 géographie + 1 actualité ; sciences en français) · 5e-6e 8 h. Ne pas écrire « ancien système » pour la 4e. Les cours en immersion sont **surlignés en jaune** dans les grilles (néerlandais compris).
- **Tronc commun** : S1 dès 2026-2027, S2 dès 2027-2028, S3 dès 2028-2029. Grille S1-S2-S3 sans colonne « Observations » ni remarques sous le total.
- **Sortie de midi** : les S1, S2 et S3 (1re, 2e, 3e) ne peuvent pas sortir.
- **Fondamental** : garderie gratuite de 7h30 à 15h30 ; maternelle (M1-M3) journée dès 8h15 ; primaire cours dès 8h30 ; reprise 13h00 (cours, ou activités/sieste en maternelle). Projets : les lois d'Elmer, théâtre, spectacle de Noël. Gestionnaire économe : M. Bernard Goedseels, 087 39 39 10.
- **Pédagogie** : 4C, cycle ignatien, six thèmes d'année (Cura personalis, Discernement, Foi et justice, A priori favorable, Exercices, Excellence).
- **Grands projets** (page Vie à SFX1) : Vélo3 (toutes les 3e, 3 jours, environ 180 km, départ variable) et Gospel (plus de 40 ans, avant Pâques, une cause solidaire différente chaque année).
- **Salle du Centre** : https://salleducentre.sfx1.org (bouton à côté de « Mon espace », bandeau au-dessus des portes ouvertes sur l'accueil, lien dans le menu « Vie à SFX1 »). Sources dans `salleducentre/`.
- **Billetterie de la Salle du Centre** : page hébergée `salleducentre/reservation/index.html` (copie de l'interface Apps Script + pont qui remplace `google.script.run`). Sources du script dans `billetterie/apps-script/` (Code.gs, API.gs — nommé `verifierpaiement.gs` dans Apps Script —, Index.html, AdminPaiements.html) ; guide `billetterie/INSTALLATION-STRIPE.md`, tests `billetterie/tests/test-code.js`. `doPost` liste blanche : `getConfig`, `reserver`, `consulterReservation`, `verifierPaiement`, `planPartage`, `inscrireAttente`, `refuserAttente`. **Liste d’attente** (onglet `LISTE_ATTENTE`, créé automatiquement) : quand la salle est complète, le public s’inscrit (consentement RGPD) ; tant qu’une personne est active sur la liste, la vente publique reste « Complet » et les places libérées ne se réservent qu’avec le lien personnel `salleducentre.sfx1.org/reservation/?attente=CODE` envoyé depuis le panneau admin ; alerte e-mail aux administrateurs (contrôle toutes les 5 min) ; menu « Liste d’attente : tout effacer » après l’événement. **Redistribution automatique** (depuis le 15/12/2026, `redistribuer_`, tests `billetterie/tests/test-redistribution.js`) : le panneau libère des sièges cliqués sur le plan, quelle que soit la réservation (`libererSiegesPlan` : invités → remise en vente, payée → désistement, virement / sur place → retrait partiel avec montant recalculé, Stripe en cours → toutes ses places ; sièges accompagnants PMR violets → remis à disposition avant 72 h/24 h, propriété `SFX_ACC_LIBERES`, bouton « Remettre en réserve PMR »), puis « Lancer la redistribution » propose les places libres dans l’ordre d’inscription (min(places demandées, places restantes)), 48 h pour payer par Stripe uniquement (échéance au plus tard 3 h avant l’événement), places retenues pendant le délai ; non payé → `DELAI_DEPASSE`, lien « Je ne souhaite plus ces places » (`?attente=CODE&refus=1`) → `REFUSE`, payé → `A_RESERVE` ; demande PMR proposée seulement si un emplacement fauteuil est libre ; bilan e-mail aux administrateurs ; bouton Pause. Les liens personnels fonctionnent même vente terminée. Paiement **Stripe** (clé `STRIPE_SECRET_KEY` dans les propriétés du script, mode réel depuis le 01/12/2026, clé restreinte « Checkout Sessions : écriture »), cases « Paiement Stripe / virement (QR code) / sur place » dans l'onglet CONFIGURATION ; SumUp retiré. **Placement des sièges** (`allocateOrdinary_`, simulations dans `billetterie/tests/`) : zones C–J, puis K–L, puis A, B et M–T ensemble (le plus central ; géométrie du plan : siège n°1 en bas, rangées courtes P–S centrées (P1 derrière O3-O4), passage entre I et J — pas de devant/derrière à travers ce passage) ; sièges isolés laissés en bout de rangée ; si un groupe ne tient plus côte à côte : devant/derrière (2 rangées qui se suivent), et le visiteur confirme avant le paiement. Accompagnants PMR (J1–J4, J12–J15) remis en vente 72 h avant si aucun emplacement PMR réservé (J1–J4), tous 24 h avant ; les emplacements fauteuil restent réservables. **Plan partagé** (organisateur, sans aucun nom) : `salleducentre/plan/#CLÉ`, fonction `planPartage` (liste blanche de `API.gs`), clé `PLAN_PARTAGE_CLE` créée/changée par le menu « Lien de partage du plan ». Panneau admin : « Désistement » sur une réservation payée (toutes les places ou celles cliquées ; `desisterReservation`, remboursement éventuel à faire à la main), export CSV par réservation et export « liste par siège ». Après modification d'`Index.html`, régénérer la page hébergée et republier le script (Déployer > Gérer > Nouvelle version). Si l'interface change dans Apps Script, mettre à jour la copie. Même principe pour les portes ouvertes (`formulaires/inscriptions-portes-ouvertes.html`).
- **Cache des CSS/JS** : OVH les garde 7 jours dans le navigateur. `build.py` ajoute `?v=<empreinte du contenu>` à `css/base.css`, `css/v5.css` et `js/site.js` (fonction `ressource()`) : une modification est vue tout de suite, sans mélange page récente / ancienne feuille de style. Nouveau CSS/JS commun : passer aussi par `ressource()`.
- **Calendrier public** : `calendrier/index.html` (page autonome copiée par `build.py`, servie sur https://sfx1.org/calendrier/, hors menu et hors sitemap, `noindex` tant qu'elle n'est pas annoncée). Activités, style et script viennent de Mon espace (`https://monespace.sfx1.org/calendrier/public.json`, `/assets/calendrier/public.js|css?v=N`) : rien à recopier ici. Mise en page simplifiée : vues « Mois » (carte du mois, pastilles) et « Année » (une ligne par mois, clic = activités du mois), quatre couleurs. Augmenter `?v=N` quand ces fichiers changent dans Mon espace (cache navigateur 7 jours). Seules les activités cochées « Visible au public » dans Mon espace sont affichées, et seulement si l'interrupteur « Calendrier public » y est allumé (sinon « indisponible »). Pour l’annoncer : retirer la balise `robots` et ajouter le lien au menu (l’année scolaire affichée vient des données). **Page Agenda** (`agenda.html`, Vie à SFX1 › Agenda) : bandeau rose court (fil d’Ariane, « Vie scolaire · Agenda », h1 « Calendrier de l’école », année scolaire remplie par public.js via `data-annee="cal-annee"`), puis sur fond blanc la phrase `CAL_INTRO` (lien vers Mon espace, `data-intro`) et le calendrier (`p_agenda()`, `#cal-public[data-integre][data-repli="agenda-bientot"]`, CSP de cette page élargie à `MONESPACE`) ; tant que l’interrupteur est éteint, le message « L’agenda arrive bientôt » reste affiché, puis le calendrier le remplace automatiquement (délai : 5 minutes de cache). Version des fichiers : `CAL_VERSION` dans `build.py`.
- Formulaire de contact : `contact.php` → info@sfx1.org via le SMTP Google Workspace de equipe.site@sfx1.org (le SPF `~all` ne reconnaît que Google : un envoi direct depuis OVH finirait en spam). Instagram : https://www.instagram.com/collegesfx1/.
- Portes ouvertes : samedi 30 janvier 2027 (créneaux 9h, 11h, 14h, 16h).

## En attente

- Adresse de l'application de réservation des portes ouvertes (`portes_ouvertes.json` : `inscription_url`, `reservation_ouverte`).
- Adresse de l'application d'agenda (`agenda_app.json`).
- Dernière version des grilles du 2e et du 3e degré (PDF) ; choix religion/morale et langues de LM II ; thème de l'année en cours.
- Vidéos (MP4 ou chaîne YouTube) ; logos des partenaires ; vraies photos du fondamental (avec autorisations).
- Référencement : propriété de domaine sfx1.org dans Google Search Console (TXT chez GoDaddy) + envoi de sitemap.xml. Fiche d'établissement Google : faite. Données structurées schema.org (école, site, portes ouvertes) dans `build.py`.
- Formulaire de contact : mot de passe d'application Google de equipe.site@sfx1.org à créer, puis `~/config-sfx1/smtp.php` sur OVH.
- Connexion à /admin/ sans Netlify : `admin/auth.php` prêt ; reste l'application OAuth GitHub + `~/config-sfx1/github-oauth.php` (MIGRATION-OVH.md), test par les 4 éditeurs (equipe.site, anthony.cipolla, cedric.schmetz, bruno.dethier) ; puis suppression de Netlify.
