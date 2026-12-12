# Migration Netlify → OVHcloud

Objectif : héberger sfx1.org et salleducentre.sfx1.org chez OVHcloud, puis supprimer Netlify.

## Repères

| Élément | Valeur |
|---|---|
| Hébergement OVH | Pro — `ftwcuim.cluster130.hosting.ovh.net` (compte equipe.site@sfx1.org) |
| IPv4 / IPv6 | `145.239.37.162` / `2001:41d0:301::30` |
| SFTP | `ftp.cluster130.hosting.ovh.net`, port 22, login `ftwcuim` |
| Dossiers | `www/` → sfx1.org et www.sfx1.org · `salleducentre/` → salleducentre.sfx1.org |
| Identifiants SMTP | `~/config-sfx1/smtp.php` (hors de `www`, jamais dans le dépôt) |
| Dépôt GitHub | `Equipe-Site-SFX1/Site-SFX1`, branche `main` |
| Mise en ligne | `.github/workflows/deploy-ovh.yml` à chaque push sur `main` (secrets `OVH_SFTP_HOST`, `OVH_SFTP_USER`, `OVH_SFTP_PASSWORD`) |

Tant que GoDaddy pointe vers Netlify, chaque modification met à jour les deux hébergements ;
les visiteurs voient Netlify.

## Avancement

- [x] Organisation GitHub `Equipe-Site-SFX1`, dépôt transféré, `admin/config.yml` mis à jour
- [x] Hébergement OVH Pro commandé
- [x] Multisite : sfx1.org et www.sfx1.org → `./www` ; TXT `ovhcontrol` ajouté chez GoDaddy
- [x] Secrets SFTP dans GitHub ; premier envoi réussi (30/11/2026)
- [x] Version OVH : formulaire via `contact.php`, mentions légales « OVH SAS », `.htaccess` (adresses sans .html,
      /portes-ouvertes/inscriptions, en-têtes de sécurité)
- [x] Salle du Centre ajoutée au dépôt (`salleducentre/`) et envoyée automatiquement chez OVH
- [x] Tester http://ftwcuim.cluster130.hosting.ovh.net/ (fonctionne)
- [x] Multisite : `salleducentre.sfx1.org` → `./salleducentre` ; TXT `ovhcontrol.salleducentre` ajouté chez GoDaddy
- [ ] Formulaire : mot de passe d'application Google + fichier `~/config-sfx1/smtp.php`
- [ ] Connexion à /admin/ sans Netlify : `admin/auth.php` sur OVH (voir « Connexion à l'administration sans Netlify ») — application OAuth GitHub + fichier `~/config-sfx1/github-oauth.php` à créer
- [x] Bascule DNS faite le 30/11/2026 ; certificats Let's Encrypt actifs ; redirections https et www → sfx1.org activées
- [ ] Suppression de Netlify (ci-dessous)

## Formulaire de contact (Google Workspace)

Le SPF de sfx1.org (`v=spf1 include:_spf.google.com ~all`) ne reconnaît que Google : OVH ne peut pas
envoyer lui-même de mails « @sfx1.org ». `contact.php` envoie donc via `smtp.gmail.com` (port 465).

1. Compte Google equipe.site@sfx1.org : activer la validation en deux étapes
   (myaccount.google.com → Sécurité). Si l'option n'apparaît pas, l'administrateur Google Workspace
   doit l'autoriser (admin.google.com → Sécurité → Validation en deux étapes).
2. myaccount.google.com/apppasswords → nom « Site SFX1 » → copier le code de 16 lettres.
3. OVH → Hébergement → FTP-SSH → « Explorer mon client FTP » (ou FileZilla en SFTP) :
   à la racine (à côté de `www`, PAS dedans), créer le dossier `config-sfx1`, puis le fichier `smtp.php` :

   ```php
   <?php return [
     'utilisateur'  => 'equipe.site@sfx1.org',
     'mot_de_passe' => 'abcdabcdabcdabcd',
   ];
   ```
4. Tester l'envoi depuis http://ftwcuim.cluster130.hosting.ovh.net/contact.html → le message arrive
   dans info@sfx1.org, expéditeur « Site SFX1 », « Répondre » vise le visiteur.

## Jour de la bascule (GoDaddy)

**La veille** : capture de toute la zone DNS ; TTL à 600 s pour `A @`, `CNAME www`, `CNAME salleducentre`.

**Le jour J** (moment calme, pas autour des portes ouvertes du 30/01/2027) :

| Enregistrement | Avant (Netlify) | Après (OVH) |
|---|---|---|
| `A @` | 75.2.60.5 | 145.239.37.162 |
| `AAAA @` (nouveau) | — | 2001:41d0:301::30 |
| `CNAME www` | monumental-meringue-9d1d8d.netlify.app | sfx1.org |
| `CNAME salleducentre` | dreamy-smakager-6c27f5.netlify.app | **à supprimer**, remplacé par les deux lignes suivantes |
| `A salleducentre` (nouveau) | — | 145.239.37.162 |
| `AAAA salleducentre` (nouveau) | — | 2001:41d0:301::30 |

⛔ Ne jamais toucher : MX, TXT (`google-site-verification`, `v=spf1…`, `ovhcontrol`, `ovhcontrol.salleducentre`), NS, SOA, `_domainconnect`.

Ensuite chez OVH → Mes sites (Multisite) : activer SSL sur les trois entrées → onglet SSL →
« Régénérer le certificat ». Une fois le cadenas présent : décommenter les blocs « À ACTIVER LE JOUR
DE LA BASCULE » de `deploy/.htaccess` et `salleducentre/.htaccess`.

**Retour arrière** : remettre les valeurs « Avant » (et supprimer `A`/`AAAA salleducentre`) ; Netlify reprend en quelques minutes.

## Connexion à l'administration sans Netlify

Le bouton « Se connecter avec GitHub » de /admin/ passe par `admin/auth.php` (serveur OVH) au lieu de Netlify
(`base_url: https://sfx1.org`, `auth_endpoint: admin/auth.php` dans `admin/config.yml`). Les crayons, l'adresse
sfx1.org/admin et les comptes GitHub des éditeurs ne changent pas.

1. GitHub → organisation **Equipe-Site-SFX1** → Settings → Developer settings → **OAuth Apps** → New OAuth App :
   - Application name : `Administration du site SFX1`
   - Homepage URL : `https://sfx1.org`
   - Authorization callback URL : `https://sfx1.org/admin/auth.php`
   - (« Enable Device Flow » : laisser décoché) → Register application.
2. Sur la page de l'application : copier le **Client ID**, puis « Generate a new client secret » et copier le secret
   (affiché une seule fois). Ne jamais les envoyer par e-mail ni dans une conversation.
3. **Méthode simple (sans FTP)** : GitHub → dépôt Site-SFX1 → Settings → Secrets and variables → Actions →
   New repository secret : `GH_OAUTH_CLIENT_ID` (Client ID) puis `GH_OAUTH_CLIENT_SECRET` (secret). À chaque mise en
   ligne, `deploy-ovh.yml` écrit lui-même `~/config-sfx1/github-oauth.php` (droits 600).
   **Ou à la main** (FileZilla, SFTP ; le client FTP web d'OVH n'existe plus) : dossier `config-sfx1`, à côté de `www`, fichier `github-oauth.php` :

   ```php
   <?php return [
     'client_id'     => 'Ov23li…',
     'client_secret' => '…',
   ];
   ```
4. Fusionner la PR qui active `auth.php` (ordre : fichier d'abord, sinon la connexion affiche « pas encore configurée »).
5. Test : sfx1.org/admin → « Se connecter avec GitHub » → autoriser l'application (une fois par personne) → les crayons
   fonctionnent. Les 4 éditeurs (equipe.site, Anthony, Cédric, Bruno) doivent avoir un accès en écriture au dépôt.
   Secours : « Se connecter avec un jeton » (jeton personnel GitHub) fonctionne toujours.

## Suppression de Netlify (quelques jours après)

1. Netlify → site-sfx1 → Forms → télécharger l'historique (CSV).
2. Supprimer les deux projets, puis le compte Netlify.
3. GitHub → Settings → Applications : retirer Netlify (et l'application OAuth Netlify de l'organisation).
4. Dans le dépôt : supprimer `netlify.toml`, `deploy/netlify.toml`, le mode « netlify » du formulaire,
   mettre à jour GUIDE-ADMINISTRATION.md.
