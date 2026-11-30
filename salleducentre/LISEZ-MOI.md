# Salle du Centre — salleducentre.sfx1.org

Site d'une page, indépendant du générateur `build.py`.
Il est envoyé tel quel par GitHub Actions dans le dossier `salleducentre` de l'hébergement OVH
(entrée Multisite `salleducentre.sfx1.org` → `./salleducentre`).

- `index.html` : la page (styles et scripts intégrés).
- `img/` : photos de la salle (variantes 800 et 1600 px).
- `.htaccess` : en-têtes de sécurité, cache, HTTPS forcé (à activer après le certificat SSL).

Pour modifier la page : éditer `index.html`, puis enregistrer sur la branche `main` ;
la mise en ligne est automatique.
