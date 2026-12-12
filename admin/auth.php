<?php
/* SFX1 — connexion à l'administration (/admin/, Sveltia CMS) avec GitHub, SANS Netlify.

   Remplace le service de connexion de Netlify : Sveltia ouvre cette page dans une petite fenêtre,
   GitHub demande à la personne d'autoriser l'application « Administration du site SFX1 », puis
   cette page renvoie le jeton GitHub à /admin/ (même site uniquement) et se ferme.
   Seules les personnes qui ont un accès en écriture au dépôt Equipe-Site-SFX1/Site-SFX1 peuvent
   ensuite modifier le site : GitHub vérifie lui-même les droits à chaque enregistrement.

   Identifiants de l'application OAuth GitHub : PAS dans le dépôt. Fichier déposé une seule fois sur
   le serveur, HORS du dossier www (à côté de smtp.php) :   ~/config-sfx1/github-oauth.php

     <?php return [
       'client_id'     => 'Ov23li…',
       'client_secret' => '…',
     ];
*/
const ORIGINE = 'https://sfx1.org';            // seule page autorisée à recevoir le jeton
const RAPPEL  = ORIGINE . '/admin/auth.php';    // « Authorization callback URL » de l'application GitHub

header('Cache-Control: no-store');
header('X-Robots-Tag: noindex, nofollow');
header('Referrer-Policy: no-referrer');

function fin($etat, $contenu) {
  // Protocole Decap / Sveltia : la fenêtre annonce « authorizing:github », /admin/ répond,
  // puis la fenêtre envoie « authorization:github:success|error:{…} » à cette origine uniquement.
  $message = 'authorization:github:' . $etat . ':' . json_encode($contenu, JSON_UNESCAPED_SLASHES);
  $js_message = json_encode($message, JSON_HEX_TAG | JSON_HEX_AMP | JSON_HEX_APOS | JSON_HEX_QUOT);
  $js_origine = json_encode(ORIGINE);
  header('Content-Type: text/html; charset=utf-8');
  echo '<!doctype html><html lang="fr"><meta charset="utf-8"><title>Connexion · SFX1</title>'
     . '<p style="font:16px system-ui;margin:2em">' . ($etat === 'success' ? 'Connexion réussie, cette fenêtre va se fermer…' : 'Connexion impossible. Fermez cette fenêtre et réessayez.') . '</p>'
     . "<script>(function(){var o=$js_origine,m=$js_message;if(!window.opener)return;"
     . "window.addEventListener('message',function(e){if(e.origin!==o||e.data!=='authorizing:github')return;"
     . "window.opener.postMessage(m,o);setTimeout(function(){window.close()},500);});"
     . "window.opener.postMessage('authorizing:github',o);})();</script></html>";
  exit;
}
function erreur($texte) { error_log('admin/auth.php : ' . $texte); fin('error', ['provider' => 'github', 'message' => $texte]); }

$cfg_fichier = dirname(__DIR__, 2) . '/config-sfx1/github-oauth.php';
$cfg = is_file($cfg_fichier) ? (include $cfg_fichier) : null;
if (!is_array($cfg) || empty($cfg['client_id']) || empty($cfg['client_secret'])) {
  erreur('connexion GitHub pas encore configurée sur le serveur (fichier github-oauth.php absent)');
}

$cookie = ['expires' => time() + 600, 'path' => '/admin/', 'secure' => true, 'httponly' => true, 'samesite' => 'Lax'];

// 1) Départ : /admin/ ouvre  auth.php?provider=github&scope=repo  → on envoie vers GitHub.
if (!isset($_GET['code']) && !isset($_GET['error'])) {
  if (($_GET['provider'] ?? 'github') !== 'github') erreur('fournisseur inconnu');
  $scope = in_array($_GET['scope'] ?? '', ['repo', 'repo,user', 'public_repo'], true) ? $_GET['scope'] : 'repo';
  $etat = bin2hex(random_bytes(16));
  setcookie('sfx1_oauth_etat', $etat, $cookie);
  header('Location: https://github.com/login/oauth/authorize?' . http_build_query([
    'client_id' => $cfg['client_id'], 'redirect_uri' => RAPPEL, 'scope' => $scope, 'state' => $etat,
  ]));
  exit;
}

// 2) Retour de GitHub : vérifier l'état (anti-falsification), échanger le code contre un jeton.
$attendu = $_COOKIE['sfx1_oauth_etat'] ?? '';
setcookie('sfx1_oauth_etat', '', ['expires' => 1] + $cookie);
if (isset($_GET['error'])) erreur('autorisation refusée sur GitHub');
if ($attendu === '' || !hash_equals($attendu, (string)($_GET['state'] ?? ''))) erreur('session expirée, réessayez');

$ch = curl_init('https://github.com/login/oauth/access_token');
curl_setopt_array($ch, [
  CURLOPT_POST => true,
  CURLOPT_POSTFIELDS => http_build_query([
    'client_id' => $cfg['client_id'], 'client_secret' => $cfg['client_secret'],
    'code' => (string)$_GET['code'], 'redirect_uri' => RAPPEL,
  ]),
  CURLOPT_HTTPHEADER => ['Accept: application/json', 'User-Agent: SFX1-admin'],
  CURLOPT_RETURNTRANSFER => true, CURLOPT_TIMEOUT => 15,
]);
$reponse = curl_exec($ch);
curl_close($ch);
$donnees = is_string($reponse) ? json_decode($reponse, true) : null;
if (empty($donnees['access_token'])) erreur('GitHub n’a pas délivré de jeton' . (isset($donnees['error']) ? ' (' . $donnees['error'] . ')' : ''));

fin('success', ['token' => $donnees['access_token'], 'provider' => 'github']);
