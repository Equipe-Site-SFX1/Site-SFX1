/**
 * Point d'entrée pour la page de réservation hébergée sur salleducentre.sfx1.org/reservation/
 * (la page Apps Script ne s'ouvre pas sur de nombreux téléphones).
 * Seules les fonctions utilisées par la page publique sont autorisées ; elles ne renvoient
 * aucune donnée personnelle (consulterReservation exige la référence ET l'e-mail ;
 * planPartage exige la clé secrète du lien de partage et ne renvoie aucun nom ;
 * inscrireAttente enregistre une inscription sur la liste d'attente et ne renvoie que la position ;
 * refuserAttente enregistre le refus d'une proposition de la liste d'attente (code personnel) et ne renvoie rien).
 */
function doPost(e) {
  var AUTORISEES = {
    getConfig: getConfig,
    reserver: reserver,
    consulterReservation: consulterReservation,
    verifierPaiement: verifierPaiement,
    planPartage: planPartage,
    inscrireAttente: inscrireAttente,
    refuserAttente: refuserAttente
  };
  var sortie;
  try {
    var demande = JSON.parse((e && e.postData && e.postData.contents) || '{}');
    var fonction = Object.prototype.hasOwnProperty.call(AUTORISEES, demande.fn) ? AUTORISEES[demande.fn] : null;
    if (!fonction) throw new Error('Action non autorisée.');
    sortie = { ok: true, data: fonction.apply(null, demande.args || []) };
  } catch (err) {
    sortie = { ok: false, error: String((err && err.message) || err) };
  }
  return ContentService.createTextOutput(JSON.stringify(sortie))
    .setMimeType(ContentService.MimeType.JSON);
}