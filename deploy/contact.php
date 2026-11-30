<?php
/* SFX1 — envoi du formulaire de contact (hébergement OVHcloud).
   Utilisé quand le site est construit en mode OVH (SFX1_HEBERGEUR=ovh dans GitHub Actions).

   Les messages partent À TRAVERS Google Workspace (SMTP authentifié), car les règles SPF du domaine
   sfx1.org n'autorisent que Google à envoyer des mails « @sfx1.org ».
   Les identifiants ne sont PAS dans le dépôt : ils sont lus dans un fichier déposé une seule fois
   sur le serveur, HORS du dossier www :   ~/config-sfx1/smtp.php   avec ce contenu :

     <?php return [
       'utilisateur'  => 'equipe.site@sfx1.org',
       'mot_de_passe' => 'mot de passe d’application Google (16 lettres)',
     ];
*/
$destinataire = 'info@sfx1.org';

if ($_SERVER['REQUEST_METHOD'] !== 'POST') { header('Location: contact.html'); exit; }
if (!empty($_POST['site-web'])) { header('Location: merci.html'); exit; }   // robot (champ piège)

function champ($n, $max) { return trim(mb_substr(strip_tags($_POST[$n] ?? ''), 0, $max)); }
$nom = champ('nom', 120); $email = champ('email', 160); $sujet = champ('sujet', 80); $message = champ('message', 5000);
if ($nom === '' || $message === '' || !filter_var($email, FILTER_VALIDATE_EMAIL) || empty($_POST['consentement'])) {
  http_response_code(400); echo 'Formulaire incomplet. <a href="contact.html">Retour</a>'; exit;
}
$nom = str_replace(["\r", "\n"], ' ', $nom); $sujet = str_replace(["\r", "\n"], ' ', $sujet);
$corps = "Message envoyé depuis le site sfx1.org\n\nNom : $nom\nEmail : $email\nSujet : $sujet\n\n$message\n";
$objet = '=?UTF-8?B?' . base64_encode('[Site] ' . ($sujet !== '' ? $sujet : 'Message')) . '?=';

/* Envoi SMTP minimal via Google Workspace (smtp.gmail.com, port 465, SSL). */
function envoyer_smtp($cfg, $a, $objet, $corps, $repondre_a) {
  $de = $cfg['utilisateur'];
  $s = @stream_socket_client($cfg['hote'] ?? 'ssl://smtp.gmail.com:465', $errno, $errstr, 20);
  if (!$s) { error_log("SMTP connexion : $errstr"); return false; }
  stream_set_timeout($s, 20);
  $lire = function () use ($s) { $r = ''; while (($l = fgets($s, 515)) !== false) { $r .= $l; if (isset($l[3]) && $l[3] === ' ') break; } return $r; };
  $cmd = function ($c, $attendu) use ($s, $lire) {
    if ($c !== null) fwrite($s, $c . "\r\n");
    $r = $lire();
    if (substr($r, 0, 3) !== $attendu) { error_log('SMTP : ' . trim($r)); return false; }
    return true;
  };
  $msg = "From: =?UTF-8?B?" . base64_encode('Site SFX1') . "?= <$de>\r\n"
       . "To: <$a>\r\nReply-To: <$repondre_a>\r\nSubject: $objet\r\n"
       . "Date: " . date('r') . "\r\nMIME-Version: 1.0\r\n"
       . "Content-Type: text/plain; charset=UTF-8\r\nContent-Transfer-Encoding: base64\r\n\r\n"
       . chunk_split(base64_encode($corps));
  $ok = $cmd(null, '220') && $cmd('EHLO sfx1.org', '250')
     && $cmd('AUTH LOGIN', '334') && $cmd(base64_encode($de), '334')
     && $cmd(base64_encode($cfg['mot_de_passe']), '235')
     && $cmd("MAIL FROM:<$de>", '250') && $cmd("RCPT TO:<$a>", '250')
     && $cmd('DATA', '354') && $cmd(str_replace("\r\n.", "\r\n..", $msg) . "\r\n.", '250');
  fwrite($s, "QUIT\r\n"); fclose($s);
  return $ok;
}

$fichier_cfg = dirname(__DIR__) . '/config-sfx1/smtp.php';
$cfg = is_readable($fichier_cfg) ? include $fichier_cfg : null;
if (is_array($cfg) && !empty($cfg['utilisateur']) && !empty($cfg['mot_de_passe'])) {
  $ok = envoyer_smtp($cfg, $destinataire, $objet, $corps, $email);
} else {
  error_log('contact.php : fichier ~/config-sfx1/smtp.php absent, envoi impossible');
  $ok = false;
}
header('Location: ' . ($ok ? 'merci.html' : 'contact.html?erreur=1')); exit;
