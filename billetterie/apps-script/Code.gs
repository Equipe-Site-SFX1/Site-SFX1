/** SFX1 BILLETTERIE — Google Sheets + Apps Script + Stripe — version du 15/12/2026.
 * 15/12/2026 : libération de places depuis le plan du panneau + redistribution automatique de la liste d'attente
 *   (propositions dans l'ordre d'inscription, 48 h pour payer par Stripe, lien « Je ne souhaite plus ces places »).
 * Moyens de paiement réglables dans l'onglet CONFIGURATION (cases à cocher) :
 *   « Paiement Stripe (carte, Bancontact) » · « Paiement par virement (QR code) » · « Paiement sur place ».
 * SumUp n'est plus proposé au public ; son code est conservé pour suivre d'éventuelles anciennes réservations SumUp.
 * Classeur EXISTANT : exécuter installerMiseAJour2027 puis verifierInstallation (jamais installerBilletterie).
 * installerBilletterie est réservé à un classeur NEUF et vide.
 * Ne jamais transmettre les clés Stripe ou SumUp aux navigateurs : elles restent dans les propriétés du script
 * (STRIPE_SECRET_KEY). Aucune fonction d'installation ne crée de paiement.
 */
const SFX = Object.freeze({
  SHEET:'RESERVATIONS', SEATS:'SIEGES', SET:'CONFIGURATION', ADMIN:'ADMINISTRATION', LOG:'JOURNAL',
  ADMINS:['anthony.cipolla@sfx1.org','cedric.schmetz@sfx1.org'],
  PRICE:8, SHOW:'Conférence de Simon Gronowski', DATE:'06/01/2027', TIME:'18h30',
  LOCATION:'Salle du Centre · Rue de Rome 18 · 4800 Verviers',
  IBAN:'BE09732630132057', BENEFICIARY:'Centre scolaire Saint François Xavier',
  HOLD_MIN:45, BANK_DAYS:5, MAX_PEOPLE:8,
  // Page de réservation publique : Stripe y renvoie le visiteur après le paiement (propriété STRIPE_RETURN_URL pour changer).
  STRIPE_RETURN:'https://salleducentre.sfx1.org/reservation/',
  // Colonnes 15-16 : identifiant et lien du paiement en ligne (Stripe ou, pour les anciennes lignes, SumUp). Libellés inchangés.
  HEADERS:['Référence','Créée le','Nom','Prénom','E-mail','Téléphone','Nb personnes','Nb PMR','Places fixes','Emplacements PMR','Montant EUR','Mode','Statut','Expiration','Checkout SumUp ID','Checkout SumUp URL','Code transaction','Payé le','E-mail paiement','Dernière vérification','Remarque']
});
const SFX_LOGO_B64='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';
function logoImage_(){return Utilities.newBlob(Utilities.base64Decode(SFX_LOGO_B64),'image/png','sfx.png');}
const STATUS={HOLD:'ATTENTE_SUMUP',STRIPE:'ATTENTE_STRIPE',BANK:'ATTENTE_VIREMENT',ONSITE:'A_PAYER_SUR_PLACE',PAID:'PAYE',EXPIRED:'EXPIRE',REVIEW:'A_VERIFIER',CANCEL:'ANNULE',GUEST:'INVITE'};
// Statuts qui occupent des sièges.
const ACTIVE=[STATUS.HOLD,STATUS.STRIPE,STATUS.BANK,STATUS.ONSITE,STATUS.PAID,STATUS.REVIEW,STATUS.GUEST];
// Modes payés en ligne (contrôlés automatiquement) et modes proposés au public avec leur ligne dans CONFIGURATION.
const ONLINE=['SUMUP','STRIPE'];
const PAY_ROWS=[['Paiement Stripe (carte, Bancontact)','STRIPE',true],['Paiement par virement (QR code)','VIREMENT',false],['Paiement sur place','SUR_PLACE',false]];
const PUBLIC_CACHE='SFX_PUBLIC_STATE_V2';
const SEAT_ROWS=JSON.parse('[[1,"A",1,0],[2,"A",2,1],[3,"A",3,2],[4,"A",4,3],[5,"A",5,4],[6,"A",6,5],[7,"A",7,6],[8,"A",8,7],[9,"A",9,8],[10,"A",10,9],[11,"A",11,10],[12,"A",12,11],[13,"A",13,12],[14,"A",14,13],[15,"B",1,0],[16,"B",2,1],[17,"B",3,2],[18,"B",4,3],[19,"B",5,4],[20,"B",6,5],[21,"B",7,6],[22,"B",8,7],[23,"B",9,8],[24,"B",10,9],[25,"B",11,10],[26,"B",12,11],[27,"B",13,12],[28,"B",14,13],[29,"B",15,14],[30,"C",1,0],[31,"C",2,1],[32,"C",3,2],[33,"C",4,3],[34,"C",5,4],[35,"C",6,5],[36,"C",7,6],[37,"C",8,7],[38,"C",9,8],[39,"C",10,9],[40,"C",11,10],[41,"C",12,11],[42,"C",13,12],[43,"C",14,13],[44,"C",15,14],[45,"D",1,0],[46,"D",2,1],[47,"D",3,2],[48,"D",4,3],[49,"D",5,4],[50,"D",6,5],[51,"D",7,6],[52,"D",8,7],[53,"D",9,8],[54,"D",10,9],[55,"D",11,10],[56,"D",12,11],[57,"D",13,12],[58,"D",14,13],[59,"D",15,14],[60,"E",1,0],[61,"E",2,1],[62,"E",3,2],[63,"E",4,3],[64,"E",5,4],[65,"E",6,5],[66,"E",7,6],[67,"E",8,7],[68,"E",9,8],[69,"E",10,9],[70,"E",11,10],[71,"E",12,11],[72,"E",13,12],[73,"E",14,13],[74,"E",15,14],[75,"F",1,0],[76,"F",2,1],[77,"F",3,2],[78,"F",4,3],[79,"F",5,4],[80,"F",6,5],[81,"F",7,6],[82,"F",8,7],[83,"F",9,8],[84,"F",10,9],[85,"F",11,10],[86,"F",12,11],[87,"F",13,12],[88,"F",14,13],[89,"F",15,14],[90,"G",1,0],[91,"G",2,1],[92,"G",3,2],[93,"G",4,3],[94,"G",5,4],[95,"G",6,5],[96,"G",7,6],[97,"G",8,7],[98,"G",9,8],[99,"G",10,9],[100,"G",11,10],[101,"G",12,11],[102,"G",13,12],[103,"G",14,13],[104,"G",15,14],[105,"G",16,15],[106,"H",1,0],[107,"H",2,1],[108,"H",3,2],[109,"H",4,3],[110,"H",5,4],[111,"H",6,5],[112,"H",7,6],[113,"H",8,7],[114,"H",9,8],[115,"H",10,9],[116,"H",11,10],[117,"H",12,11],[118,"H",13,12],[119,"H",14,13],[120,"H",15,14],[121,"I",1,0],[122,"I",2,1],[123,"I",3,2],[124,"I",4,3],[125,"I",5,4],[126,"I",6,5],[127,"I",7,6],[128,"I",8,7],[129,"I",9,8],[130,"I",10,9],[131,"I",11,10],[132,"I",12,11],[133,"I",13,12],[134,"I",14,13],[135,"I",15,14],[136,"I",16,15],[137,"J",1,0],[138,"J",2,1],[139,"J",3,2],[140,"J",4,3],[141,"J",5,4],[142,"J",6,5],[143,"J",7,6],[144,"J",8,7],[145,"J",9,8],[146,"J",10,9],[147,"J",11,10],[148,"J",12,11],[149,"J",13,12],[150,"J",14,13],[151,"J",15,14],[152,"K",1,0],[153,"K",2,1],[154,"K",3,2],[155,"K",4,3],[156,"K",5,4],[157,"K",6,5],[158,"K",7,6],[159,"K",8,7],[160,"K",9,8],[161,"K",10,9],[162,"K",11,10],[163,"K",12,11],[164,"K",13,12],[165,"K",14,13],[166,"K",15,14],[167,"K",16,15],[168,"L",1,0],[169,"L",2,1],[170,"L",3,2],[171,"L",4,3],[172,"L",5,4],[173,"L",6,5],[174,"L",7,6],[175,"L",8,7],[176,"L",9,8],[177,"L",10,9],[178,"L",11,10],[179,"L",12,11],[180,"L",13,12],[181,"L",14,13],[182,"L",15,14],[183,"M",1,0],[184,"M",2,1],[185,"M",3,2],[186,"M",4,3],[187,"M",5,4],[188,"M",6,5],[189,"M",7,6],[190,"M",8,7],[191,"M",9,8],[192,"M",10,9],[193,"M",11,10],[194,"M",12,11],[195,"M",13,12],[196,"M",14,13],[197,"M",15,14],[198,"M",16,15],[199,"N",1,0],[200,"N",2,1],[201,"N",3,2],[202,"N",4,3],[203,"N",5,4],[204,"N",6,5],[205,"N",7,6],[206,"N",8,7],[207,"N",9,8],[208,"N",10,9],[209,"N",11,10],[210,"N",12,11],[211,"N",13,12],[212,"N",14,13],[213,"N",15,14],[214,"O",1,0],[215,"O",2,1],[216,"O",3,2],[217,"O",4,3],[218,"O",5,4],[219,"O",6,5],[220,"O",7,6],[221,"O",8,7],[222,"O",9,8],[223,"O",10,9],[224,"O",11,10],[225,"O",12,11],[226,"O",13,12],[227,"O",14,13],[228,"O",15,14],[229,"O",16,15],[230,"P",1,0],[231,"P",2,1],[232,"P",3,2],[233,"P",4,3],[234,"P",5,4],[235,"P",6,5],[236,"P",7,6],[237,"P",8,7],[238,"P",9,8],[239,"P",10,9],[240,"P",11,10],[241,"Q",1,0],[242,"Q",2,1],[243,"Q",3,2],[244,"Q",4,3],[245,"Q",5,4],[246,"Q",6,5],[247,"Q",7,6],[248,"Q",8,7],[249,"Q",9,8],[250,"Q",10,9],[251,"Q",11,10],[252,"Q",12,11],[253,"R",1,0],[254,"R",2,1],[255,"R",3,2],[256,"R",4,3],[257,"R",5,4],[258,"R",6,5],[259,"R",7,6],[260,"R",8,7],[261,"R",9,8],[262,"R",10,9],[263,"R",11,10],[264,"S",1,0],[265,"S",2,1],[266,"S",3,2],[267,"S",4,3],[268,"S",5,4],[269,"S",6,5],[270,"S",7,6],[271,"S",8,7],[272,"S",9,8],[273,"S",10,9],[274,"S",11,10],[275,"S",12,11],[276,"T",1,0],[277,"T",2,1],[278,"T",3,2],[279,"T",4,3],[280,"T",5,4],[281,"T",6,5],[282,"T",7,6],[283,"T",8,7],[284,"T",9,8],[285,"T",10,9],[286,"T",11,10],[287,"T",12,11],[288,"T",13,12],[289,"T",14,13],[290,"T",15,14]]'); // chaque élément: [ancien numéro, rangée A-T, numéro dans la rangée, emplacement technique]
const ACC_LEFT=[137,138,139,140],ACC_RIGHT=[148,149,150,151];
const C={REF:0,DATE:1,LAST:2,FIRST:3,EMAIL:4,PHONE:5,COUNT:6,PMR:7,SEATS:8,PMRSLOTS:9,AMOUNT:10,MODE:11,STATUS:12,EXPIRES:13,CHECKOUT:14,PAYURL:15,TRANSACTION:16,PAIDAT:17,MAIL:18,CHECKED:19,NOTE:20};
function ss_(){
  const id=PropertiesService.getScriptProperties().getProperty('SFX_SHEET_ID');
  if(id)return SpreadsheetApp.openById(id);
  // Script lié au classeur : repli sûr sans propriété (n'écrit rien).
  const active=SpreadsheetApp.getActiveSpreadsheet();
  if(active)return active;
  throw Error('Classeur non relié au script : exécutez installerMiseAJour2027 depuis le classeur existant (ne pas lancer installerBilletterie).');
}
function notifier_(msg){Logger.log(msg);try{SpreadsheetApp.getUi().alert(msg);}catch(e){/* exécution depuis l'éditeur ou un déclencheur : pas d'interface */}}
// Empêche l'interprétation en formule (=, +, -, @) d'un texte saisi par le public.
function cellText_(s){s=String(s==null?'':s);return /^[=+\-@]/.test(s)?"'"+s:s;}
function ibanFmt_(s){return String(s||'').replace(/\s+/g,'').replace(/(.{4})/g,'$1 ').trim();}
function dateTxt_(v){return (v instanceof Date&&!isNaN(v.getTime()))?Utilities.formatDate(v,'Europe/Brussels','dd/MM/yyyy HH:mm'):String(v==null?'':v);}
function sheet_(name){ const s=ss_().getSheetByName(name);if(!s)throw Error('Onglet manquant : '+name);return s; }
function props_(){return PropertiesService.getScriptProperties();}
function stripeKey_(){return props_().getProperty('STRIPE_SECRET_KEY');}
function viderCache_(){try{CacheService.getScriptCache().remove(PUBLIC_CACHE);}catch(e){}}
function holdStatus_(mode){return mode==='STRIPE'?STATUS.STRIPE:STATUS.HOLD;}
function nomPaiement_(mode){return mode==='STRIPE'?'Stripe':mode==='SUMUP'?'SumUp':mode==='SUR_PLACE'?'sur place':'virement';}
// Case cochée, ou OUI / VRAI / 1 / X écrit dans la cellule.
function oui_(v){if(v===true)return true;const t=String(v==null?'':v).trim().toUpperCase().normalize('NFD').replace(/[̀-ͯ]/g,'');return ['OUI','TRUE','VRAI','1','X','ACTIF','ACTIVE','ON'].indexOf(t)>=0;}
function admin_(){const email=(Session.getActiveUser().getEmail()||'').trim().toLowerCase();if(!SFX.ADMINS.includes(email))throw Error('Accès administrateur refusé : '+(email||'identité indisponible'));}
// Les éléments de menu appellent uniquement des fonctions publiques (sans « _ » final), protégées par admin_.
function onOpen(){SpreadsheetApp.getUi().createMenu('Billetterie SFX1').addItem('Ouvrir le panneau de paiements','ouvrirAdministration').addItem('Vente : OUVRIR','ouvrirVente').addItem('Vente : pas encore ouverte','venteBientot').addItem('Vente : TERMINÉE','terminerVente').addSeparator().addItem('Synchroniser les paiements en ligne','synchroniserMaintenant').addItem('Tester la connexion Stripe','testerConnexionStripe').addItem('Rafraîchir le plan de salle admin','rafraichirPlanAdmin').addItem('Lien de partage du plan (organisateur)','lienPartagePlan').addItem('Changer le lien de partage du plan','changerLienPartagePlan').addItem('Actualiser le tableau de bord','actualiserTableauDeBord').addItem('Liste d’attente : tout effacer (après l’événement)','viderListeAttente').addSeparator().addItem('Vérifier l’installation (lecture seule)','verifierInstallation').addToUi();}
function configDefaults_(){return [
    ['Paramètre','Valeur'],['Spectacle',SFX.SHOW],['Date',"'"+SFX.DATE],['Heure',"'"+SFX.TIME],['Lieu',SFX.LOCATION],['Prix par personne',SFX.PRICE],['Banque',SFX.IBAN],['Bénéficiaire',SFX.BENEFICIARY],['Sièges fixes',290],['Emplacements fauteuil PMR',2],['Statut de réservation','OUVERT']].concat(PAY_ROWS.map(p=>[p[0],p[2]]));}
/** Ajoute dans CONFIGURATION les cases à cocher des moyens de paiement qui manquent (sans toucher aux autres lignes). */
function ajouterParametresPaiement_(){
  const sh=sheet_(SFX.SET),last=Math.max(1,sh.getLastRow()),keys=sh.getRange(1,1,last,1).getValues().map(r=>String(r[0]).trim()),added=[];
  const box=SpreadsheetApp.newDataValidation().requireCheckbox().build();
  PAY_ROWS.forEach(p=>{let line=keys.indexOf(p[0])+1;
    if(!line){line=sh.getLastRow()+1;sh.getRange(line,1).setValue(p[0]);sh.getRange(line,2).setDataValidation(box).setValue(p[2]);keys[line-1]=p[0];added.push(p[0]+(p[2]?' (coché)':' (décoché)'));}
    else{const cell=sh.getRange(line,2);if(!cell.getDataValidation()){const v=cell.getValue();cell.setDataValidation(box).setValue(oui_(v));}}});
  return added;
}
function installerBilletterie(){admin_();const ss=SpreadsheetApp.getActiveSpreadsheet();if(!ss)throw Error('Lancez depuis Extensions > Apps Script du nouveau classeur.');
  const old=ss.getSheetByName(SFX.SHEET);if(old&&old.getLastRow()>1)throw Error('Des réservations existent. Installer dans un classeur vierge pour ne rien écraser.');
  props_().setProperty('SFX_SHEET_ID',ss.getId());ss.setSpreadsheetTimeZone('Europe/Brussels');
  const reservations=old||ss.insertSheet(SFX.SHEET); ensureCols_(reservations,SFX.HEADERS.length);reservations.getRange(1,1,1,SFX.HEADERS.length).setValues([SFX.HEADERS]);style_(reservations,SFX.HEADERS.length);reservations.setFrozenRows(1);
  reservations.getRange('B:B').setNumberFormat('dd/MM/yyyy HH:mm');reservations.getRange('N:N').setNumberFormat('dd/MM/yyyy HH:mm');reservations.getRange('R:R').setNumberFormat('dd/MM/yyyy HH:mm');
  const seats=ss.getSheetByName(SFX.SEATS)||ss.insertSheet(SFX.SEATS);ensureCols_(seats,6);seats.clear();seats.getRange(1,1,1,6).setValues([['Siège public','Rangée','N° dans la rangée','Ancien numéro','Classe','Position']]);
  seats.getRange(2,1,SEAT_ROWS.length,6).setValues(SEAT_ROWS.map(x=>[x[1]+x[2],x[1],x[2],x[0],ACC_LEFT.includes(x[0])?'ACCOMPAGNANT_PMR_1':ACC_RIGHT.includes(x[0])?'ACCOMPAGNANT_PMR_2':'STANDARD',x[3]]));style_(seats,6);seats.setFrozenRows(1);
  const config=ss.getSheetByName(SFX.SET)||ss.insertSheet(SFX.SET);config.clear();const defs=configDefaults_();config.getRange(1,1,defs.length,2).setValues(defs);style_(config,2);ajouterParametresPaiement_();
  const admin=ss.getSheetByName(SFX.ADMIN)||ss.insertSheet(SFX.ADMIN);ensureCols_(admin,23);admin.clear();admin.getRange('A1').setValue('SFX1 — PLAN DE SALLE · rouge = réservé · bordeaux = payé · bleu = PMR');admin.getRange('A2').setValue('Administration accessible uniquement aux comptes autorisés.');
  const log=ss.getSheetByName(SFX.LOG)||ss.insertSheet(SFX.LOG);if(log.getLastRow()===0)log.getRange(1,1,1,4).setValues([['Horodatage','Référence','Action','Détail']]);style_(log,4);
  ['synchroniserPaiements','rafraichirSuiviAuto'].forEach(name=>{if(!ScriptApp.getProjectTriggers().some(t=>t.getHandlerFunction()===name))ScriptApp.newTrigger(name).timeBased().everyMinutes(5).create();});
  rafraichirAdministration_(); notifier_('Classeur neuf prêt. Ajoutez STRIPE_SECRET_KEY dans les propriétés du script, puis déployez l’application publique.');
}
function ensureCols_(sheet,n){if(sheet.getMaxColumns()<n)sheet.insertColumnsAfter(sheet.getMaxColumns(),n-sheet.getMaxColumns());}
function style_(sh,n){sh.getRange(1,1,1,n).setBackground('#a50e2e').setFontColor('white').setFontWeight('bold').setWrap(true);sh.setFrozenRows(1);sh.setColumnWidths(1,n,142);}
function data_(){const sh=sheet_(SFX.SHEET),last=sh.getLastRow(),n=SFX.HEADERS.length;if(last<2)return [];
  // Tolère un ancien onglet plus étroit (colonnes manquantes complétées à vide en lecture).
  const w=Math.min(n,sh.getMaxColumns());return sh.getRange(2,1,last-1,w).getValues().map(r=>{while(r.length<n)r.push('');return r;});}
function same_(a,b){return String(a).toLowerCase().trim()===String(b).toLowerCase().trim();}
function booked_(rows){const seats=new Set(),pmr=new Set();rows.forEach(r=>{if(ACTIVE.includes(String(r[C.STATUS]))){String(r[C.SEATS]||'').split(',').forEach(x=>{if(x.trim())seats.add(x.trim());});String(r[C.PMRSLOTS]||'').split(',').forEach(x=>{if(x.trim())pmr.add(x.trim());});}});return {seats,pmr};}
/* ---------------------------------------------------------------- PLACEMENT AUTOMATIQUE (version du 02/12/2026)
 * 1. Zones remplies dans l'ordre : C–J, puis K–L, puis A, B et M–T ensemble.
 *    Zones 1 et 2 : à coût égal, la rangée la plus proche de la scène, puis le bloc le plus central.
 *    Zone 3 : à coût égal, le bloc le plus central, puis la rangée la plus proche de la scène.
 *    On ne passe à la zone suivante que si le groupe ne tient plus côte à côte dans la zone en cours.
 * 2. Dans une zone, chaque emplacement possible reçoit un coût ; le moins coûteux est choisi :
 *    - laisser un siège libre isolé au milieu d'une rangée coûte cher ; en bout de rangée, peu ;
 *    - combler exactement un trou est favorisé ;
 *    - zones 1 et 2 : tant que la zone est remplie à moins de SPACING_UNTIL, coller un autre groupe est pénalisé ;
 * 3. Si aucune rangée de la salle n'a n sièges qui se suivent, le groupe est réparti
 *    DEVANT / DERRIÈRE (2 rangées qui se suivent, sièges l'un derrière l'autre), puis sur la même rangée
 *    avec un petit écart, puis sur 3 rangées qui se suivent, et en dernier recours en le moins de morceaux possible.
 *    Le visiteur est prévenu avant le paiement (reserver renvoie confirmation:true).
 * 4. Sièges accompagnants PMR (J1–J4, J12–J15) : réservés aux demandes PMR, puis remis en vente :
 *    72 h avant le spectacle si aucun emplacement PMR n'est réservé (J1–J4) ; 24 h avant, tous ceux qui sont libres.
 *    Les emplacements fauteuil restent réservables jusqu'au bout (accompagnants placés au plus près).
 */
const ZONES=['CDEFGHIJ','KL','ABMNOPQRST'],ZONE_CENTRE=[false,false,true],SPACING_UNTIL=0.6;
const HALL_ROWS=(function(){const o=[];SEAT_ROWS.forEach(x=>{if(o.indexOf(x[1])<0)o.push(x[1]);});return o;})();
const ROW_SIZE=(function(){const o={};SEAT_ROWS.forEach(x=>{o[x[1]]=(o[x[1]]||0)+1;});return o;})();
function isAcc_(id){return ACC_LEFT.includes(id)||ACC_RIGHT.includes(id);}
function accLabels_(){return ACC_LEFT.concat(ACC_RIGHT).map(labelById_);}
/** Sièges accompagnants remis en vente au public (étiquettes), selon l'heure du spectacle et les emplacements PMR réservés. */
function accLiberes_(busy,debut,now){
  // Sièges accompagnants libérés à la main par l'administration (panneau > plan > « Libérer pour la liste d'attente »).
  const out=accForces_();if(!(debut instanceof Date)||isNaN(debut.getTime()))return out;
  const h=(debut.getTime()-(now||new Date()).getTime())/3600000;
  if(h<=24)accLabels_().forEach(l=>out.add(l));
  else if(h<=72&&!busy.pmr.size)ACC_LEFT.map(labelById_).forEach(l=>out.add(l));
  return out;
}
const ACC_FORCE_KEY='SFX_ACC_LIBERES';
function accForces_(){let s='';try{s=props_().getProperty(ACC_FORCE_KEY)||'';}catch(e){}const ok=new Set(accLabels_());return new Set(s.split(',').map(x=>x.trim()).filter(x=>ok.has(x)));}
function candidates_(reserved,liberes){liberes=liberes||new Set();return SEAT_ROWS.filter(x=>(!isAcc_(x[0])||liberes.has(x[1]+x[2]))&&!reserved.has(x[1]+x[2]));}
/** Nombre de places proposées au public (hors emplacements fauteuil). */
function placesLibres_(busy,liberes){return candidates_(busy.seats,liberes).length;}
/* Géométrie réelle (plan de la salle) : toutes les rangées sont centrées dans la salle
 * (ex. P1 se trouve derrière O3-O4) ; passage transversal entre I et J. */
const PASSAGES=['IJ'];
/** Position du siège par rapport à l'axe central de la salle (en sièges ; 0 = centre). */
function posCentre_(L,num){return num-(ROW_SIZE[L]+1)/2;}
/** Deux rangées qui se suivent sans passage entre elles. */
function voisines_(L1,L2){return Math.abs(HALL_ROWS.indexOf(L1)-HALL_ROWS.indexOf(L2))===1&&PASSAGES.indexOf(L1+L2)<0&&PASSAGES.indexOf(L2+L1)<0;}
/** Le placement retenu est-il « côte à côte » (une seule rangée, sans trou) ? */
function estCoteACote_(labels){if(labels.length<2)return true;const rows=new Set(labels.map(x=>x.charAt(0)));if(rows.size>1)return false;
  const n=labels.map(x=>Number(x.slice(1))).sort((a,b)=>a-b);return n[n.length-1]-n[0]===n.length-1;}
/** « D3-D4 et E3 » : description lisible d'un placement. */
function decrirePlaces_(labels){const by={};labels.forEach(l=>{(by[l.charAt(0)]=by[l.charAt(0)]||[]).push(Number(l.slice(1)));});
  const parts=[];HALL_ROWS.forEach(L=>{if(!by[L])return;const a=by[L].sort((x,y)=>x-y);let i=0;while(i<a.length){let j=i;while(j+1<a.length&&a[j+1]===a[j]+1)j++;parts.push(i===j?L+a[i]:L+a[i]+'-'+L+a[j]);i=j+1;}});
  return parts.length>1?parts.slice(0,-1).join(', ')+' et '+parts[parts.length-1]:parts.join('');}
function allocateOrdinary_(n,reserved,liberes){
  if(n===0)return [];
  const free={};
  candidates_(reserved,liberes).forEach(s=>{(free[s[1]]=free[s[1]]||[]).push(s);});
  Object.keys(free).forEach(L=>free[L].sort((a,b)=>a[2]-b[2]));
  const total=Object.keys(free).reduce((t,L)=>t+free[L].length,0);
  if(total<n)throw Error('Plus assez de sièges disponibles.');
  const taken=(L,num)=>reserved.has(L+num);
  const runsOf=L=>{const seats=free[L]||[],out=[];for(let i=0;i<seats.length;){let j=i;while(j+1<seats.length&&seats[j+1][2]===seats[j][2]+1)j++;out.push(seats.slice(i,j+1));i=j+1;}return out;};
  // Coût des sièges laissés de part et d'autre d'un bloc pris dans une suite libre.
  const resteCout=(L,run,a,b,spacing)=>{let c=0;const len=run.length;
    [[a,run[0][2],taken(L,run[0][2]-1)],[b,run[len-1][2],taken(L,run[len-1][2]+1)]].forEach(([rest,edgeNum,bound])=>{
      if(rest===1)c+=(edgeNum===1||edgeNum===ROW_SIZE[L])?8:(spacing&&bound)?20:60; // siège isolé : toléré en bout de rangée
      if(spacing&&bound&&rest===0)c+=100;                                         // groupe collé à un autre en début de vente
    });
    if(a===0&&b===0)c-=30;return c;};
  // 1. Côte à côte, zone par zone.
  for(let z=0;z<ZONES.length;z++){
    const letters=ZONES[z].split('');
    const cap=letters.reduce((t,L)=>t+SEAT_ROWS.filter(s=>s[1]===L&&(!isAcc_(s[0])||(liberes&&liberes.has(s[1]+s[2])))).length,0);
    const left=letters.reduce((t,L)=>t+(free[L]||[]).length,0);
    const spacing=!ZONE_CENTRE[z]&&cap>0&&(cap-left)/cap<SPACING_UNTIL; // espacement en zones 1-2 seulement
    let best=null;
    letters.forEach((L,rank)=>{
      runsOf(L).forEach(run=>{const len=run.length;if(len<n)return;
        for(let a=0;a<=len-n;a++){const b=len-n-a,block=run.slice(a,a+n);
          const centre=Math.abs((posCentre_(L,block[0][2])+posCentre_(L,block[n-1][2]))/2);
          let cost=ZONE_CENTRE[z]?centre+HALL_ROWS.indexOf(L)*0.02:rank*10+centre;
          cost+=resteCout(L,run,a,b,spacing);
          if(!best||cost<best.cost)best={seats:block,cost};}
      });
    });
    if(best)return best.seats;
  }
  // Préférence de rangée pour les groupes répartis : zone, puis proximité de la scène (zones 1-2).
  const zoneOf=L=>ZONES.findIndex(zn=>zn.indexOf(L)>=0);
  const rowPref=L=>{const z=zoneOf(L);return z*25+(ZONE_CENTRE[z]?0:ZONES[z].indexOf(L)*2);};
  // Tous les blocs libres de longueur k dans la rangée L, avec leur coût de « reste ».
  const blocs=(L,k)=>{const out=[];runsOf(L).forEach(run=>{const len=run.length;if(len<k)return;for(let a=0;a<=len-k;a++){const blk=run.slice(a,a+k);
    out.push({L,seats:blk,c0:posCentre_(L,blk[0][2]),c1:posCentre_(L,blk[k-1][2]),reste:resteCout(L,run,a,len-k-a,false)});}});return out;};
  const chevauche=(p,q)=>Math.min(p.c1,q.c1)-Math.max(p.c0,q.c0)>=-0.5; // au moins un siège l'un derrière l'autre
  const ecart=(p,q)=>Math.abs((p.c0+p.c1)/2-(q.c0+q.c1)/2);
  const morceauCout=k=>k===1?12:0;
  // 2. Devant / derrière : deux rangées qui se suivent.
  let best=null;
  for(let i=0;i+1<HALL_ROWS.length;i++){const L1=HALL_ROWS[i],L2=HALL_ROWS[i+1];if(!voisines_(L1,L2))continue;
    for(let a=1;a<n;a++){const b=n-a,B1=blocs(L1,a);if(!B1.length)continue;const B2=blocs(L2,b);
      B1.forEach(p=>B2.forEach(q=>{if(!chevauche(p,q))return;
        const cost=ecart(p,q)*3+Math.abs(a-b)+morceauCout(a)+morceauCout(b)+p.reste+q.reste+(rowPref(L1)+rowPref(L2))/2+Math.abs((p.c0+q.c1)/2)*0.5;
        if(!best||cost<best.cost)best={seats:p.seats.concat(q.seats),cost};}));}}
  if(best)return best.seats;
  // 3. Même rangée, avec au plus 2 sièges d'écart au total.
  const memeRangee=maxGap=>{let r=null;HALL_ROWS.forEach(L=>{const c=free[L]||[];for(let q=0;q+n<=c.length;q++){const sec=c.slice(q,q+n),gap=sec[n-1][2]-sec[0][2]-(n-1);
    if(gap>maxGap)continue;const cost=gap*10+rowPref(L);if(!r||cost<r.cost)r={seats:sec,cost};}});return r;};
  best=memeRangee(2);if(best)return best.seats;
  // 4. Trois rangées qui se suivent (grands groupes).
  if(n>=3){for(let i=0;i+2<HALL_ROWS.length;i++){const L1=HALL_ROWS[i],L2=HALL_ROWS[i+1],L3=HALL_ROWS[i+2];if(!voisines_(L1,L2)||!voisines_(L2,L3))continue;
    for(let a=1;a<n-1;a++)for(let b=1;a+b<n;b++){const c=n-a-b,B1=blocs(L1,a);if(!B1.length)continue;const B2=blocs(L2,b);if(!B2.length)continue;const B3=blocs(L3,c);if(!B3.length)continue;
      B2.forEach(q=>{const P=B1.filter(p=>chevauche(p,q)),R=B3.filter(r=>chevauche(q,r));
        P.forEach(p=>R.forEach(r=>{const cost=(ecart(p,q)+ecart(q,r))*3+morceauCout(a)+morceauCout(b)+morceauCout(c)+p.reste+q.reste+r.reste+(rowPref(L1)+rowPref(L2)+rowPref(L3))/3;
          if(!best||cost<best.cost)best={seats:p.seats.concat(q.seats,r.seats),cost};}));});}}
    if(best)return best.seats;}
  // 5. Même rangée, quel que soit l'écart.
  best=memeRangee(99);if(best)return best.seats;
  // 6. Dernier recours : le moins de morceaux possible (plus grandes suites libres d'abord, rangées proches).
  const runs=[];HALL_ROWS.forEach(L=>runsOf(L).forEach(r=>runs.push({L,r})));
  runs.sort((x,y)=>y.r.length-x.r.length||rowPref(x.L)-rowPref(y.L));
  const result=[];for(const x of runs){for(const s of x.r){result.push(s);if(result.length===n)return result;}}
  throw Error('Plus assez de sièges disponibles.');
}
/** Places des accompagnants qui ne trouvent plus de siège accompagnant libre : les plus proches de l'emplacement PMR. */
function placesProches_(k,exclus,liberes,cote){if(k<=0)return [];
  const ancre=cote==='PMR1'?posCentre_('J',2.5):posCentre_('J',13.5),iJ=HALL_ROWS.indexOf('J');
  return candidates_(exclus,liberes).map(s=>({s,d:Math.abs(HALL_ROWS.indexOf(s[1])-iJ)*3+Math.abs(posCentre_(s[1],s[2])-ancre)})).sort((a,b)=>a.d-b.d).slice(0,k).map(x=>x.s[1]+x.s[2]);}
function allocatePMR_(count,pmrCount,busy,liberes){const companion=count-pmrCount;if(pmrCount<1||pmrCount>2||companion<0||companion>4*pmrCount)throw Error('Pour un emplacement PMR, 4 accompagnants maximum par fauteuil.');
  const sides=[{slot:'PMR1',ids:ACC_LEFT},{slot:'PMR2',ids:ACC_RIGHT}].filter(z=>!busy.pmr.has(z.slot));
  if(sides.length<pmrCount)throw Error('Les emplacements PMR demandés ne sont plus disponibles.');
  const libresCote=s=>s.ids.map(labelById_).filter(l=>!busy.seats.has(l));
  const pris=new Set(busy.seats);const prendre=l=>{pris.add(l);return l;};
  if(pmrCount===1){
    // Côté où les accompagnants sont côte à côte (PMR1 d'abord), sinon assez de sièges, sinon celui qui en a le plus.
    const suite=s=>{const l=libresCote(s).slice(0,companion);return l.length===companion&&estCoteACote_(l);};
    const side=sides.find(suite)||sides.find(s=>libresCote(s).length>=companion)||sides.slice().sort((a,b)=>libresCote(b).length-libresCote(a).length)[0];
    const seats=libresCote(side).slice(0,companion).map(prendre);
    const reste=placesProches_(companion-seats.length,pris,liberes,side.slot);
    if(seats.length+reste.length<companion)throw Error('Plus assez de places disponibles pour les accompagnants.');
    return {seats:seats.concat(reste),slots:[side.slot]};}
  const avail=sides.map(libresCote);
  let left=Math.min(Math.ceil(companion/2),avail[0].length);let right=Math.min(companion-left,avail[1].length);if(left+right<companion)left+=Math.min(companion-left-right,avail[0].length-left);
  const seats=avail[0].slice(0,left).concat(avail[1].slice(0,right)).map(prendre);
  const reste=placesProches_(companion-seats.length,pris,liberes,'PMR1');
  if(seats.length+reste.length<companion)throw Error('Plus assez de places disponibles pour les accompagnants.');
  return{seats:seats.concat(reste),slots:sides.map(s=>s.slot)};
}
function labelById_(id){const s=SEAT_ROWS.find(x=>x[0]===id);return s[1]+s[2];}
function validate_(v){const first=String(v.first||'').trim(),last=String(v.last||'').trim(),email=String(v.email||'').trim(),phone=String(v.phone||'').trim();const count=Number(v.count),pmr=Number(v.pmr||0),mode=String(v.mode||'STRIPE').toUpperCase();if(first.length<2||last.length<2||!/^\S+@\S+\.\S+$/.test(email))throw Error('Indiquez un nom, un prénom et un e-mail valide.');if(!Number.isInteger(count)||count<1||count>SFX.MAX_PEOPLE||!Number.isInteger(pmr)||pmr<0||pmr>2||pmr>count||!['STRIPE','VIREMENT','SUR_PLACE'].includes(mode))throw Error('Nombre de places ou mode de paiement invalide.');return {first,last,email,phone,count,pmr,mode,accepterSepare:v.accepterSepare===true,code:codeAttente_(v.code)};}
function log_(ref,action,detail){try{sheet_(SFX.LOG).appendRow([new Date(),ref,action,String(detail||'')]);}catch(e){console.warn(e);}}
function safeText_(s){return String(s||'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));}
// Affichage en français sans conversion de Date en texte technique anglais.
function formatDateFR_(value){
  var months=['janvier','février','mars','avril','mai','juin','juillet','août','septembre','octobre','novembre','décembre'];
  var days=['dimanche','lundi','mardi','mercredi','jeudi','vendredi','samedi'];
  var d,m,y;
  if(Object.prototype.toString.call(value)==='[object Date]' && !isNaN(value.getTime())){
    var iso=Utilities.formatDate(value,'Europe/Brussels','dd/MM/yyyy');
    var parts=iso.split('/');d=Number(parts[0]);m=Number(parts[1]);y=Number(parts[2]);
  }else{
    var text=String(value||'').trim();
    var match=text.match(/^(\d{1,2})[\/.-](\d{1,2})[\/.-](\d{4})$/);
    if(match){d=Number(match[1]);m=Number(match[2]);y=Number(match[3]);}
    else {
      match=text.match(/^(\d{4})-(\d{2})-(\d{2})/);
      if(match){d=Number(match[3]);m=Number(match[2]);y=Number(match[1]);}
      else return text;
    }
  }
  var dateUTC=new Date(Date.UTC(y,m-1,d));
  if(dateUTC.getUTCDate()!==d || dateUTC.getUTCMonth()!==m-1 || dateUTC.getUTCFullYear()!==y) return String(value);
  return days[dateUTC.getUTCDay()]+' '+d+' '+months[m-1]+' '+y;
}
function formatHeureFR_(value){
  if(Object.prototype.toString.call(value)==='[object Date]' && !isNaN(value.getTime())){
    return Utilities.formatDate(value,'Europe/Brussels','HH')+'h'+Utilities.formatDate(value,'Europe/Brussels','mm');
  }
  var t=String(value||'').trim();
  var match=t.match(/^(\d{1,2})[:hH](\d{2})$/);
  if(match) return Number(match[1])+'h'+match[2];
  return t;
}
function config_(){
  const s=sheet_(SFX.SET);
  const n=Math.min(60,s.getLastRow()-1);
  const vals=n>0?s.getRange(2,1,n,2).getValues():[];
  const obj={}; vals.forEach(r=>obj[String(r[0]).trim()]=r[1]);
  // Moyens de paiement : case de CONFIGURATION, ou valeur par défaut tant que la ligne n'existe pas.
  const pay={};PAY_ROWS.forEach(p=>{pay[p[1]]=Object.prototype.hasOwnProperty.call(obj,p[0])?oui_(obj[p[0]]):p[2];});
  return {
    title:String(obj.Spectacle||SFX.SHOW),
    date:formatDateFR_(obj.Date||SFX.DATE),
    time:formatHeureFR_(obj.Heure||SFX.TIME),
    location:String(obj.Lieu||SFX.LOCATION),
    price:Number(obj['Prix par personne']||SFX.PRICE),
    open:saleState_(obj['Statut de réservation'])==='OUVERT',
    sale:saleState_(obj['Statut de réservation']),
    debut:debutSpectacle_(obj.Date||SFX.DATE,obj.Heure||SFX.TIME),
    pay
  };
}
/** Date et heure du spectacle (heure de Bruxelles) ; null si illisibles. */
function debutSpectacle_(date,heure){
  let d,m,y,h=0,mi=0;
  if(Object.prototype.toString.call(date)==='[object Date]'&&!isNaN(date.getTime())){const p=Utilities.formatDate(date,'Europe/Brussels','dd/MM/yyyy').split('/');d=+p[0];m=+p[1];y=+p[2];}
  else{const t=String(date||'').trim().replace(/^'/,'');let k=t.match(/^(\d{1,2})[\/.-](\d{1,2})[\/.-](\d{4})$/);if(k){d=+k[1];m=+k[2];y=+k[3];}else{k=t.match(/^(\d{4})-(\d{2})-(\d{2})/);if(!k)return null;d=+k[3];m=+k[2];y=+k[1];}}
  if(Object.prototype.toString.call(heure)==='[object Date]'&&!isNaN(heure.getTime())){h=+Utilities.formatDate(heure,'Europe/Brussels','H');mi=+Utilities.formatDate(heure,'Europe/Brussels','m');}
  else{const k=String(heure||'').trim().replace(/^'/,'').match(/^(\d{1,2})\s*[:hH]\s*(\d{2})?/);if(k){h=+k[1];mi=+(k[2]||0);}}
  const utc=Date.UTC(y,m-1,d,h,mi);if(isNaN(utc))return null;
  // Décalage de Bruxelles ce jour-là (+0100 ou +0200).
  const off=String(Utilities.formatDate(new Date(utc),'Europe/Brussels','Z')).match(/^([+-])(\d{2})(\d{2})$/);
  const min=off?(off[1]==='-'?-1:1)*(Number(off[2])*60+Number(off[3])):60;
  return new Date(utc-min*60000);
}
/** État de la vente lu dans CONFIGURATION : OUVERT · BIENTOT (pas encore ouverte) · TERMINE · FERME (ancienne valeur « FERMÉ »). */
function saleState_(v){const t=String(v==null||v===''?'OUVERT':v).trim().toUpperCase().normalize('NFD').replace(/[̀-ͯ]/g,'');
  if(t==='OUVERT'||t==='OUVERTE')return 'OUVERT';if(/BIENTOT|PAS ENCORE|AVANT|PROCHAIN/.test(t))return 'BIENTOT';if(/TERMIN|COMPLET|FINI/.test(t))return 'TERMINE';return 'FERME';}
const SALE_MSG={BIENTOT:'La vente des billets n’est pas encore ouverte.',TERMINE:'La vente des billets est terminée.',FERME:'Les réservations sont actuellement fermées.'};
/** Modes réellement proposés : cochés dans CONFIGURATION (et, pour Stripe, clé présente). */
function modesPublics_(c){return {STRIPE:!!(c.pay.STRIPE&&stripeKey_()),VIREMENT:!!c.pay.VIREMENT,SUR_PLACE:!!c.pay.SUR_PLACE};}
function etatPublic_(code){const c=config_(),rows=data_(),b=booked_(rows),modes=modesPublics_(c),lib=accLiberes_(b,c.debut);
  const show={title:c.title,date:c.date,time:c.time,location:c.location,price:c.price,open:c.open,sale:c.sale};
  const out={show,remaining:placesLibres_(b,lib),pmrRemaining:2-b.pmr.size,payModes:modes,onlineConfigured:modes.STRIPE};
  // LISTE D'ATTENTE : tant que des inscrits attendent (ou qu'une proposition est ouverte), les places libérées ne sont proposées qu'à eux, par lien personnel.
  const all=attente_(),wait=all.filter(x=>WAIT_ACTIVE.includes(x.status));
  if(code){const e=wait.find(x=>x.code===code&&x.status!==WAIT.WAITING),pb=e?problemeLien_(e,rows):messageLien_(all,code);
    if(!pb){const off=e.status===WAIT.OFFER,h=reserveOffres_(all,rows,e.id);
      // Lien personnel : utilisable même quand la vente publique est terminée.
      show.open=true;show.sale='OUVERT';
      out.remaining=Math.max(0,out.remaining-h.seats);out.pmrRemaining=Math.max(0,out.pmrRemaining-h.pmr);
      // Proposition automatique : places retenues pour cette personne, paiement Stripe uniquement.
      if(off){out.remaining=e.offer;out.pmrRemaining=e.offerPmr;out.payModes={STRIPE:!!stripeKey_(),VIREMENT:false,SUR_PLACE:false};out.onlineConfigured=out.payModes.STRIPE;}
      out.invite={first:e.first,places:off?e.offer:e.places,demande:e.places,offre:off,echeance:off?dateTxt_(e.deadline):''};
      return out;}
    out.inviteError=pb;}
  if(wait.length){out.remaining=0;out.pmrRemaining=0;}
  out.waitOpen=!!(c.open&&out.remaining<1);out.waitCount=wait.length;
  return out;}
function reserver(v){const input=validate_(v),lock=LockService.getScriptLock();
  if(!lock.tryLock(30000))throw Error('Beaucoup de réservations simultanées : patientez quelques secondes puis réessayez. Aucune place n’a été bloquée.');
  let row,ref,paymentUrl='',payload,showTitle=SFX.SHOW,invite=null,reprise=false;
  try{const cfg=config_();showTitle=cfg.title;
    const all=attente_(),wait=all.filter(x=>WAIT_ACTIVE.includes(x.status)),active=data_();
    if(input.code){invite=wait.find(x=>x.code===input.code&&x.status!==WAIT.WAITING);
      if(!invite)throw Error(messageLien_(all,input.code));
      const pb=problemeLien_(invite,active);if(pb)throw Error(pb);}
    // Vente publique fermée : seuls les liens personnels de la liste d'attente permettent encore de réserver.
    if(!cfg.open&&!invite)throw Error(SALE_MSG[cfg.sale]||SALE_MSG.FERME);
    const offre=!!invite&&invite.status===WAIT.OFFER;
    if(offre){if(input.mode!=='STRIPE'||!stripeKey_())throw Error('Les places proposées via la liste d’attente se paient en ligne (carte bancaire, Bancontact).');}
    else if(!modesPublics_(cfg)[input.mode])throw Error('Ce mode de paiement n’est pas disponible pour cet événement. Rechargez la page et choisissez un autre mode.');
    const busy=booked_(active),lib=accLiberes_(busy,cfg.debut);let chosen,slots=[];
    if(invite){const max=offre?invite.offer:invite.places;
      if(input.count>max)throw Error('Ce lien permet de réserver au maximum '+max+' place(s).');
      if(offre&&input.pmr>invite.offerPmr)throw Error(invite.offerPmr?'Ce lien permet de réserver au maximum '+invite.offerPmr+' emplacement(s) PMR.':'Aucun emplacement PMR n’est prévu dans cette proposition : choisissez « Aucun » pour les personnes en fauteuil roulant, ou contactez la Salle du Centre.');
      // Proposition déjà réservée (paiement Stripe en cours) : on renvoie la même réservation au lieu d'en créer une seconde.
      const deja=offre&&invite.ref?active.find(x=>String(x[C.REF])===invite.ref&&ACTIVE.includes(String(x[C.STATUS]))):null;
      if(deja){const exp=deja[C.EXPIRES]?new Date(deja[C.EXPIRES]).getTime():0;
        if(String(deja[C.STATUS])!==STATUS.STRIPE||!(exp>Date.now()+60000)||!/^https:\/\//.test(String(deja[C.PAYURL]||'')))throw Error('Une réservation est déjà en cours avec ce lien (référence '+invite.ref+'). Retrouvez-la avec « Déjà réservé ? » ou réessayez dans quelques minutes.');
        payload=deja;ref=invite.ref;paymentUrl=String(deja[C.PAYURL]);reprise=true;}
      else{// Les places retenues pour les autres propositions en cours ne sont jamais attribuées à ce lien.
        const h=reserveOffres_(all,active,invite.id),libres=placesLibres_(busy,lib)-h.seats,pmrLibres=2-busy.pmr.size-h.pmr;
        if(input.count-input.pmr>libres||input.pmr>pmrLibres)throw Error('Il ne reste plus assez de places pour cette demande ('+Math.max(0,libres)+' place(s) disponible(s)'+(input.pmr?', '+Math.max(0,pmrLibres)+' emplacement(s) PMR':'')+'). Réduisez le nombre de places.');}}
    else if(wait.length)throw Error('Complet : les places qui se libèrent sont proposées aux personnes inscrites sur la liste d’attente.');
    if(!reprise){
    if(input.pmr){const p=allocatePMR_(input.count,input.pmr,busy,lib);chosen=p.seats;slots=p.slots;}else chosen=allocateOrdinary_(input.count,busy.seats,lib).map(x=>x[1]+x[2]);
    // Places non côte à côte : le visiteur confirme avant que la réservation (et le paiement) soient créés.
    if(!input.pmr&&!estCoteACote_(chosen)&&!input.accepterSepare){
      return {confirmation:true,seats:chosen,message:'Il ne reste plus '+input.count+' places côte à côte. Vos places seraient : '+decrirePlaces_(chosen)+'. Les accepter ?'};}
    const now=new Date();ref='SFX-'+Utilities.getUuid().slice(0,8).toUpperCase();const amount=cfg.price*input.count;
    // Délai : 45 min pour payer en ligne, 5 jours pour un virement, aucun pour le paiement sur place.
    const deadline=input.mode==='STRIPE'?new Date(now.getTime()+SFX.HOLD_MIN*60000):input.mode==='VIREMENT'?new Date(now.getTime()+SFX.BANK_DAYS*86400000):'';
    let checkout=null;
    // La création du paiement Stripe précède l'enregistrement ; aucune place n'est bloquée si Stripe échoue.
    if(input.mode==='STRIPE'){checkout=creerSessionStripe_(ref,cfg,input,amount);paymentUrl=checkout.url;}
    const status=input.mode==='STRIPE'?STATUS.STRIPE:input.mode==='VIREMENT'?STATUS.BANK:STATUS.ONSITE;
    payload=[ref,now,input.last,input.first,input.email,input.phone,input.count,input.pmr,chosen.join(', '),slots.join(', '),amount,input.mode,status,deadline,checkout?checkout.id:'',paymentUrl,'','','','',''];
    // Version « feuille » : textes du public protégés contre les formules, téléphone conservé en texte (0 initial, +32).
    const sheetRow=payload.map((x,i)=>i===C.PHONE?(x?"'"+x:''):([C.LAST,C.FIRST,C.EMAIL].includes(i)?cellText_(x):x));
    const s=sheet_(SFX.SHEET);row=s.getLastRow()+1;s.getRange(row,1,1,SFX.HEADERS.length).setValues([sheetRow]);SpreadsheetApp.flush();log_(ref,'CREATION',input.mode);
    // Proposition automatique : l'inscrit passe à A_RESERVE seulement quand le paiement est reçu (redistribuer_).
    if(invite&&offre){majAttente_(invite.line,{ref:ref});log_(ref,'ATTENTE_RESERVATION','n°'+invite.id+' (proposition)');}
    else if(invite){majAttente_(invite.line,{status:WAIT.BOOKED,ref:ref});log_(ref,'ATTENTE_RESERVE','n°'+invite.id);}
    }
  }finally{lock.releaseLock();}
  if(!reprise){
    try{mailReservation_(payload);}catch(err){log_(ref,'EMAIL_ERREUR',err.message);}
    // Ne pas recalculer le plan (centaines d'écritures Sheets) ni le tableau de bord dans le parcours public.
    // Le déclencheur rafraichirSuiviAuto les reconstruit toutes les 5 minutes.
    viderCache_();}
  const exp=payload[C.EXPIRES];
  return {ref,seats:String(payload[C.SEATS]||'').split(',').map(x=>x.trim()).filter(Boolean),pmr:String(payload[C.PMRSLOTS]||'').split(',').map(x=>x.trim()).filter(Boolean),amount:payload[C.AMOUNT],deadline:exp instanceof Date?exp.toISOString():'',mode:payload[C.MODE],paymentUrl:paymentUrl,first:input.first,title:showTitle};
}
/* ---------------------------------------------------------------- LISTE D'ATTENTE (version simple, option B)
 * Quand la salle est complète, le public s'inscrit (onglet LISTE_ATTENTE). Tant qu'au moins un inscrit attend,
 * la billetterie publique reste « Complet » : les places libérées ne sont réservables qu'avec le lien personnel
 * (?attente=CODE) que l'administration envoie depuis le panneau. Alerte e-mail aux administrateurs quand des
 * places se libèrent (contrôle toutes les 5 minutes). RGPD : consentement obligatoire, effacement après l'événement. */
const WAIT_SHEET='LISTE_ATTENTE';
const WAIT_HEADERS=['N°','Inscrit le','Nom','Prénom','E-mail','Téléphone','Places','Dont PMR','Statut','Code','Lien envoyé le','Réservation','Remarque','Places proposées','Dont PMR proposés','Proposition valable jusqu’au'];
const W={ID:0,DATE:1,LAST:2,FIRST:3,EMAIL:4,PHONE:5,PLACES:6,PMR:7,STATUS:8,CODE:9,SENT:10,REF:11,NOTE:12,OFFER:13,OFFERPMR:14,DEADLINE:15};
// PROPOSITION : places proposées par la redistribution automatique, à payer avant l'échéance.
// DELAI_DEPASSE / REFUSE : proposition non utilisée, les places sont passées à la personne suivante.
const WAIT={WAITING:'EN_ATTENTE',SENT:'LIEN_ENVOYE',CALLED:'APPELE',BOOKED:'A_RESERVE',NO:'PLUS_INTERESSE',OFFER:'PROPOSITION',LATE:'DELAI_DEPASSE',REFUSED:'REFUSE'};
const WAIT_ACTIVE=[WAIT.WAITING,WAIT.SENT,WAIT.CALLED,WAIT.OFFER];
function codeAttente_(v){const c=String(v||'').trim().toUpperCase();return /^[A-Z0-9]{12}$/.test(c)?c:'';}
function attenteSheet_(){const ss=ss_(),n=WAIT_HEADERS.length;let sh=ss.getSheetByName(WAIT_SHEET);
  if(!sh){sh=ss.insertSheet(WAIT_SHEET);sh.getRange(1,1,1,n).setValues([WAIT_HEADERS]);try{style_(sh,n);}catch(e){}}
  // Ancien onglet (13 colonnes) : ajoute les colonnes de la redistribution, sans toucher aux inscriptions.
  else if(sh.getMaxColumns()<n||String(sh.getRange(1,n).getValue())!==WAIT_HEADERS[n-1]){ensureCols_(sh,n);sh.getRange(1,1,1,n).setValues([WAIT_HEADERS]);try{style_(sh,n);}catch(e){}}
  return sh;}
function attente_(){const ss=ss_(),sh=ss.getSheetByName(WAIT_SHEET);if(!sh)return [];const last=sh.getLastRow();if(last<2)return [];
  const n=WAIT_HEADERS.length,w=Math.min(n,sh.getMaxColumns());
  return sh.getRange(2,1,last-1,w).getValues().map((r,i)=>{while(r.length<n)r.push('');return {line:i+2,id:Number(r[W.ID])||i+1,date:r[W.DATE],last:String(r[W.LAST]),first:String(r[W.FIRST]),
    email:String(r[W.EMAIL]),phone:String(r[W.PHONE]),places:Number(r[W.PLACES])||1,pmr:Number(r[W.PMR])||0,status:String(r[W.STATUS]),code:String(r[W.CODE]),sent:r[W.SENT],ref:String(r[W.REF]),note:String(r[W.NOTE]),
    offer:Number(r[W.OFFER])||0,offerPmr:Number(r[W.OFFERPMR])||0,deadline:r[W.DEADLINE]};});}
function attenteActive_(){return attente_().filter(x=>WAIT_ACTIVE.includes(x.status));}
function majAttente_(line,v){const sh=attenteSheet_();
  if(v.status)sh.getRange(line,W.STATUS+1).setValue(v.status);if(v.code)sh.getRange(line,W.CODE+1).setValue(v.code);
  if(v.sent)sh.getRange(line,W.SENT+1).setValue(v.sent);if(v.ref!=null)sh.getRange(line,W.REF+1).setValue(v.ref);
  if(v.note!=null)sh.getRange(line,W.NOTE+1).setValue(cellText_(v.note));
  if(v.offer!=null)sh.getRange(line,W.OFFER+1).setValue(v.offer);if(v.offerPmr!=null)sh.getRange(line,W.OFFERPMR+1).setValue(v.offerPmr);
  if(v.deadline!=null)sh.getRange(line,W.DEADLINE+1).setValue(v.deadline);}
function lienAttente_(code){const ret=String(props_().getProperty('STRIPE_RETURN_URL')||SFX.STRIPE_RETURN).split('?')[0];return ret+'?attente='+code;}
/** PUBLIC (liste blanche de API.gs) : inscription sur la liste d'attente, seulement quand la billetterie affiche « Complet ». */
function inscrireAttente(v){v=v||{};
  const first=String(v.first||'').trim(),last=String(v.last||'').trim(),email=String(v.email||'').trim(),phone=String(v.phone||'').trim();
  const places=Number(v.count),pmr=Number(v.pmr||0);
  if(first.length<2||last.length<2||!/^\S+@\S+\.\S+$/.test(email))throw Error('Indiquez un nom, un prénom et un e-mail valide.');
  if(!Number.isInteger(places)||places<1||places>SFX.MAX_PEOPLE||!Number.isInteger(pmr)||pmr<0||pmr>2||pmr>places)throw Error('Nombre de places invalide.');
  if(v.consent!==true)throw Error('Cochez la case d’accord pour que nous puissions vous contacter.');
  const lock=LockService.getScriptLock();if(!lock.tryLock(30000))throw Error('Beaucoup de demandes simultanées : réessayez dans quelques secondes.');
  let pos,id,deja=false,cfg;
  try{cfg=config_();if(!cfg.open)throw Error(SALE_MSG[cfg.sale]||SALE_MSG.FERME);
    const st=etatPublic_();if(!st.waitOpen)throw Error('Des places sont encore disponibles : réservez-les directement.');
    const act=attenteActive_(),mine=act.find(x=>same_(x.email,email));
    if(mine){deja=true;id=mine.id;pos=act.indexOf(mine)+1;}
    else{const sh=attenteSheet_(),all=attente_();id=all.reduce((m,x)=>Math.max(m,x.id),0)+1;
      const row=[id,new Date(),cellText_(last),cellText_(first),cellText_(email),phone?"'"+phone:'',places,pmr,WAIT.WAITING,'','','',''];
      sh.getRange(sh.getLastRow()+1,1,1,row.length).setValues([row]);SpreadsheetApp.flush();pos=act.length+1;log_('ATT-'+id,'ATTENTE_INSCRIPTION',places+' place(s)');}
  }finally{lock.releaseLock();}
  viderCache_();
  if(!deja){try{mailAttenteInscription_(first,email,places,pos,cfg);}catch(e){log_('ATT-'+id,'EMAIL_ERREUR',e.message);}}
  return {position:pos,places:places,deja:deja};}
function mailAttenteInscription_(first,email,places,pos,cfg){const e=safeText_;
  const html=mailLayout_('Liste d’attente','Vous êtes inscrit(e) sur la liste d’attente',
    'Bonjour '+e(first)+', votre demande de <strong>'+places+' place(s)</strong> est enregistrée. Vous êtes actuellement <strong>n° '+pos+'</strong> sur la liste d’attente.',
    '<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="border-collapse:separate;border-spacing:0 6px;margin:16px 0;">'+mailBox_('Événement',e(cfg.title))+mailBox_('Quand',e(mailDateFr_(cfg.date))+' · '+e(cfg.time))+mailBox_('Lieu',e(cfg.location))+'</table>',
    '<div style="border-left:4px solid #a50e2e;padding:10px 13px;background:#fbf5f7;color:#584c55;font-size:13px;line-height:20px;"><strong>Aucun paiement maintenant.</strong> L’inscription ne garantit pas de place. Si des places se libèrent, l’équipe de la Salle du Centre vous enverra un lien personnel pour réserver. Vos coordonnées servent uniquement à cela et seront effacées après l’événement.</div>');
  MailApp.sendEmail({to:email,name:'Billetterie SFX1',subject:'SFX1 · Liste d’attente — '+cfg.title,htmlBody:html,inlineImages:{sfxlogo:logoImage_()},
    body:'Vous êtes inscrit(e) sur la liste d’attente ('+places+' place(s), n° '+pos+') pour '+cfg.title+'. Aucun paiement maintenant ; si des places se libèrent, nous vous enverrons un lien personnel.'});}
/** Alerte aux administrateurs quand le nombre de places réellement libres augmente et que des inscrits attendent. */
function alerteAttente_(rows){const act=attenteActive_(),p=props_(),key='SFX_ATTENTE_LIBRES';
  const c=config_(),b=booked_(rows||data_()),libres=placesLibres_(b,accLiberes_(b,c.debut)),avant=Number(p.getProperty(key)||0);
  p.setProperty(key,String(libres));
  if(redistributionActive_())return ''; // la redistribution automatique envoie son propre bilan
  if(!act.length||libres<=avant||libres<1)return '';
  const e=safeText_,attend=act.filter(x=>x.status===WAIT.WAITING).slice(0,6);
  const liste=attend.map(x=>'<tr><td style="padding:9px 12px;border:1px solid #ecdee3;background:#fff;font-size:14px;"><strong>'+x.id+'. '+e(x.first)+' '+e(x.last)+' — '+x.places+' place(s)'+(x.places<=libres?' ✔':'')+'</strong><br><span style="color:#81747d;font-size:13px;">'+(x.places<=libres?e(x.email)+(x.phone?' · '+e(x.phone):''):'trop de places demandées pour l’instant')+'</span></td></tr>').join('');
  const html=mailLayout_('Alerte liste d’attente',libres+' place(s) libre(s)',
    'Des places se sont libérées pour <strong>'+e(c.title)+'</strong>. La billetterie publique reste « Complet » : '+act.length+' personne(s) sur la liste d’attente.',
    '<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="border-collapse:separate;border-spacing:0 6px;margin:12px 0;">'+(liste||'<tr><td style="padding:9px 12px;">Tous les inscrits ont déjà reçu un lien.</td></tr>')+'</table>',
    '<div style="font-size:13px;color:#584c55;">Ouvrez le classeur, menu « Billetterie SFX1 » &gt; « Ouvrir le panneau de paiements », section « Liste d’attente », puis « Envoyer le lien » au suivant.</div>');
  MailApp.sendEmail({to:SFX.ADMINS.join(','),name:'Billetterie SFX1',subject:'SFX1 · '+libres+' place(s) libérée(s) — liste d’attente',htmlBody:html,inlineImages:{sfxlogo:logoImage_()},
    body:libres+' place(s) libre(s) pour '+c.title+'. '+act.length+' personne(s) en liste d’attente. Panneau de paiements > Liste d’attente.'});
  log_('ATTENTE','ALERTE',libres+' place(s) libre(s)');return 'alerte envoyée';}
/** ADMIN : liste d'attente pour le panneau. */
function listeAttente(){admin_();const c=config_(),rows=data_(),b=booked_(rows),libres=placesLibres_(b,accLiberes_(b,c.debut)),all=attente_(),h=reserveOffres_(all,rows,null);let rang=0;
  return {libres:Math.max(0,libres-h.seats),retenues:h.seats+h.pmr,pmrLibres:Math.max(0,2-b.pmr.size-h.pmr),redistribution:redistributionActive_(),delai:OFFER_HOURS,
    entries:all.map(x=>({id:x.id,date:dateTxt_(x.date),name:x.first+' '+x.last,email:x.email,phone:x.phone,places:x.places,pmr:x.pmr,status:x.status,
    rank:WAIT_ACTIVE.includes(x.status)?++rang:0,sent:dateTxt_(x.sent),ref:x.ref,note:x.note,lien:x.code?lienAttente_(x.code):'',
    offer:x.offer,offerPmr:x.offerPmr,deadline:x.status===WAIT.OFFER?dateTxt_(x.deadline):'',paiement:x.status===WAIT.OFFER&&ACTIVE.includes(statutRef_(rows,x.ref))}))};}
/** ADMIN : envoie (ou renvoie) à l'inscrit son lien personnel de réservation. */
function envoyerLienAttente(id){admin_();id=Number(id);
  const pre=attente_().find(y=>y.id===id);
  if(pre&&pre.status===WAIT.OFFER){mailProposition_(pre,config_());log_('ATT-'+id,'ATTENTE_PROPOSITION_RENVOYEE',Session.getActiveUser().getEmail());return 'Proposition renvoyée à '+pre.first+' '+pre.last+' (échéance inchangée : '+dateTxt_(pre.deadline)+').';}
  const lock=adminLock_();let x,code;
  try{x=attente_().find(y=>y.id===id);if(!x)throw Error('Inscrit introuvable.');if(!WAIT_ACTIVE.includes(x.status))throw Error('Cet inscrit n’est plus en attente ('+x.status+').');
    code=x.code||Utilities.getUuid().replace(/-/g,'').slice(0,12).toUpperCase();
    majAttente_(x.line,{status:WAIT.SENT,code:code,sent:new Date()});SpreadsheetApp.flush();}finally{lock.releaseLock();}
  viderCache_();const c=config_(),e=safeText_,url=lienAttente_(code);
  const html=mailLayout_('Liste d’attente','Des places se sont libérées !',
    'Bonjour '+e(x.first)+', bonne nouvelle : vous pouvez maintenant réserver jusqu’à <strong>'+x.places+' place(s)</strong>. Ce lien vous est personnel ; les places sont attribuées dans l’ordre des réservations, ne tardez pas.',
    '<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="border-collapse:separate;border-spacing:0 6px;margin:16px 0;">'+mailBox_('Événement',e(c.title))+mailBox_('Quand',e(mailDateFr_(c.date))+' · '+e(c.time))+mailBox_('Lieu',e(c.location))+'</table>'+
    '<p style="text-align:center;margin:22px 0;"><a href="'+e(url)+'" style="display:inline-block;background:#a50e2e;color:#fff;text-decoration:none;font-weight:800;padding:14px 26px;border-radius:999px;">Réserver mes places</a></p>',
    '<div style="font-size:12px;color:#746b73;">Si le bouton ne fonctionne pas, copiez ce lien : '+e(url)+'<br>Plus intéressé(e) ? Répondez simplement à cet e-mail pour laisser votre place à la personne suivante.</div>');
  MailApp.sendEmail({to:x.email,name:'Billetterie SFX1',replyTo:Session.getActiveUser().getEmail()||SFX.ADMINS[0],subject:'SFX1 · Des places se sont libérées pour vous — '+c.title,htmlBody:html,inlineImages:{sfxlogo:logoImage_()},
    body:'Bonjour '+x.first+', des places se sont libérées pour '+c.title+'. Réservez jusqu’à '+x.places+' place(s) avec votre lien personnel : '+url});
  log_('ATT-'+id,'ATTENTE_LIEN',Session.getActiveUser().getEmail()+' → '+x.email);
  return 'Lien envoyé à '+x.first+' '+x.last+' ('+x.email+').';}
/** ADMIN : change le statut d'un inscrit (APPELE, A_RESERVE, PLUS_INTERESSE ou EN_ATTENTE). */
function marquerAttente(id,status){admin_();id=Number(id);status=String(status||'');
  if(![WAIT.CALLED,WAIT.BOOKED,WAIT.NO,WAIT.WAITING].includes(status))throw Error('Statut inconnu.');
  const lock=adminLock_();let x;
  try{x=attente_().find(y=>y.id===id);if(!x)throw Error('Inscrit introuvable.');
    majAttente_(x.line,{status:status,note:(x.note?x.note+' · ':'')+status+' par '+Session.getActiveUser().getEmail()+' le '+dateTxt_(new Date())});SpreadsheetApp.flush();}finally{lock.releaseLock();}
  viderCache_();log_('ATT-'+id,'ATTENTE_STATUT',status);
  return x.first+' '+x.last+' : '+status.replace(/_/g,' ').toLowerCase()+'.';}
/** ADMIN (menu) : efface toutes les données de la liste d'attente (RGPD, après l'événement). */
function viderListeAttente(){admin_();const sh=ss_().getSheetByName(WAIT_SHEET);
  if(!sh||sh.getLastRow()<2){const m='Liste d’attente déjà vide.';notifier_(m);return m;}
  try{const ui=SpreadsheetApp.getUi();if(ui.alert('Effacer définitivement toute la liste d’attente ?',ui.ButtonSet.YES_NO)!==ui.Button.YES)return 'Annulé.';}catch(e){}
  const n=sh.getLastRow()-1;sh.getRange(2,1,n,Math.min(WAIT_HEADERS.length,sh.getMaxColumns())).clearContent();viderCache_();log_('ATTENTE','EFFACEMENT',n+' ligne(s)');
  const m=n+' inscription(s) effacée(s).';notifier_(m);return m;}
/* ---------------------------------------------------------------- REDISTRIBUTION AUTOMATIQUE DE LA LISTE D'ATTENTE (15/12/2026)
 * 1. L'administration libère des places depuis le plan du panneau (« Libérer pour la liste d'attente »).
 * 2. « Lancer la redistribution » : à chaque passage (lancement, refus, déclencheur rafraichirSuiviAuto toutes les 5 min),
 *    les places libres sont proposées dans l'ordre d'inscription. Chaque inscrit reçoit par e-mail
 *    min(places demandées, places restantes) et un lien personnel valable OFFER_HOURS heures (paiement Stripe uniquement).
 *    Ces places lui sont retenues : personne d'autre ne peut les réserver pendant le délai.
 * 3. Payé → A_RESERVE. Délai dépassé sans paiement → DELAI_DEPASSE. Refus (lien de l'e-mail) → REFUSE.
 *    Les places non utilisées reviennent dans le stock et sont proposées à la personne suivante.
 * 4. Demande avec fauteuil roulant : proposée seulement si un emplacement PMR est libre ; sinon la personne garde son rang
 *    et la suivante est servie.
 * 5. Pause possible à tout moment : plus de nouvelle proposition ; celles déjà envoyées restent valables jusqu'à leur échéance.
 * 6. Aucune proposition à moins de 3 h du début de l'événement (l'échéance est ramenée au plus tard 3 h avant). */
const OFFER_HOURS=48,REDIST_KEY='SFX_REDISTRIBUTION',REDIST_FIN='SFX_REDIST_FIN';
function redistributionActive_(){return props_().getProperty(REDIST_KEY)==='ON';}
function dateMs_(v){const d=v instanceof Date?v.getTime():new Date(v).getTime();return isNaN(d)?NaN:d;}
function offreEchue_(e,now){const d=dateMs_(e.deadline);return !isNaN(d)&&d<(now||Date.now());}
function statutRef_(rows,ref){if(!ref)return '';const r=rows.find(x=>String(x[C.REF])===ref);return r?String(r[C.STATUS]):'';}
/** Places retenues pour les propositions ouvertes qui n'ont pas encore de réservation (sauf l'inscrit exceptId). */
function reserveOffres_(all,rows,exceptId){let seats=0,pmr=0;const now=Date.now();
  all.forEach(x=>{if(x.status!==WAIT.OFFER||x.id===exceptId)return;
    if(ACTIVE.includes(statutRef_(rows,x.ref)))return; // déjà de vrais sièges dans RESERVATIONS
    if(offreEchue_(x,now))return;                         // échue : clôturée au prochain passage
    seats+=Math.max(0,x.offer-x.offerPmr);pmr+=x.offerPmr;});
  return {seats,pmr};}
/** Message d'un lien personnel qui ne fonctionne plus. */
function messageLien_(all,code){const e=(all||attente_()).find(x=>x.code===code),s=e?e.status:'';
  if(s===WAIT.LATE)return 'Le délai pour réserver ces places est dépassé : elles ont été proposées à la personne suivante de la liste d’attente.';
  if(s===WAIT.REFUSED)return 'Vous avez renoncé à ces places : elles ont été proposées à la personne suivante. Merci !';
  if(s===WAIT.BOOKED)return 'Ce lien a déjà servi à réserver vos places. Retrouvez votre réservation avec « Déjà réservé ? ».';
  return 'Ce lien de la liste d’attente n’est plus valable (déjà utilisé ou retiré). Contactez la Salle du Centre si besoin.';}
/** '' si le lien d'un inscrit actif peut servir ; sinon le message à afficher. */
function problemeLien_(e,rows){if(e.status!==WAIT.OFFER)return '';
  const st=statutRef_(rows,e.ref);
  if(st===STATUS.PAID)return 'Vos places sont déjà réservées et payées (référence '+e.ref+').';
  if(!ACTIVE.includes(st)&&offreEchue_(e))return messageLien_([{code:e.code,status:WAIT.LATE}],e.code);
  return '';}
/** Un passage de la redistribution (sous verrou ; e-mails envoyés après). */
function redistribuer_(){
  const lock=LockService.getScriptLock();if(!lock.tryLock(20000))return 'verrou occupé, nouvel essai au prochain passage.';
  const envois=[],fins=[],payes=[],sautes=[];let c=null,fin=null,changed=false;
  try{
    const all=attente_();if(!all.length)return '';
    const actif=redistributionActive_();
    if(!actif&&!all.some(x=>x.status===WAIT.OFFER))return '';
    const rows=data_(),now=Date.now();c=config_();
    // 1. Propositions ouvertes : payées → A_RESERVE ; délai dépassé sans réservation en cours → DELAI_DEPASSE.
    all.forEach(x=>{if(x.status!==WAIT.OFFER)return;const st=statutRef_(rows,x.ref);
      if(st===STATUS.PAID){majAttente_(x.line,{status:WAIT.BOOKED});x.status=WAIT.BOOKED;payes.push(x);log_(x.ref,'ATTENTE_PAYE','n°'+x.id);}
      else if(!ACTIVE.includes(st)&&offreEchue_(x,now)){majAttente_(x.line,{status:WAIT.LATE,note:(x.note?x.note+' · ':'')+'Délai dépassé le '+dateTxt_(new Date(now))});
        x.status=WAIT.LATE;fins.push(x);log_('ATT-'+x.id,'ATTENTE_DELAI_DEPASSE',x.offer+' place(s)');}});
    changed=payes.length+fins.length>0;
    if(actif){
      // 2. Stock = places libres − places retenues pour les propositions encore ouvertes.
      const busy=booked_(rows),lib=accLiberes_(busy,c.debut),h=reserveOffres_(all,rows,null);
      let dispo=Math.max(0,placesLibres_(busy,lib)-h.seats),pmrDispo=Math.max(0,2-busy.pmr.size-h.pmr);
      const limite=c.debut instanceof Date&&!isNaN(c.debut.getTime())?c.debut.getTime()-3*3600000:Infinity;
      const echeance=Math.min(now+OFFER_HOURS*3600000,limite);
      if(echeance-now>=3600000){
        // 3. Propositions dans l'ordre d'inscription : min(places demandées, places restantes).
        all.filter(x=>x.status===WAIT.WAITING).sort((a,b)=>a.id-b.id).forEach(x=>{
          if(dispo<1&&pmrDispo<1)return;
          let k=0;if(x.pmr>0){k=Math.min(x.pmr,pmrDispo);if(k<1){sautes.push(x);return;}} // fauteuil demandé, aucun emplacement libre : garde son rang
          const n=Math.min(x.places,dispo+k,k?5*k:x.places); // au plus 4 accompagnants par fauteuil
          if(n<1||n-k<0||(!k&&dispo<1))return;
          const code=x.code||Utilities.getUuid().replace(/-/g,'').slice(0,12).toUpperCase(),dl=new Date(echeance);
          majAttente_(x.line,{status:WAIT.OFFER,code:code,sent:new Date(now),ref:'',offer:n,offerPmr:k,deadline:dl});
          Object.assign(x,{status:WAIT.OFFER,code:code,offer:n,offerPmr:k,deadline:dl,ref:''});
          dispo-=n-k;pmrDispo-=k;envois.push(x);
          log_('ATT-'+x.id,'ATTENTE_PROPOSITION',n+' place(s)'+(k?' dont '+k+' PMR':'')+(n<x.places?' (sur '+x.places+' demandées)':'')+' jusqu’au '+dateTxt_(dl));});
      }
      changed=changed||envois.length>0;
      // 4. Liste épuisée : plus personne en attente ni de proposition ouverte, mais des places restent libres (un seul e-mail).
      const reste=all.filter(x=>[WAIT.WAITING,WAIT.OFFER].includes(x.status)).length;
      if(!reste&&dispo>0&&!props_().getProperty(REDIST_FIN)){props_().setProperty(REDIST_FIN,'1');fin=dispo;}
    }
    if(changed)SpreadsheetApp.flush();
  }finally{lock.releaseLock();}
  if(changed)viderCache_();
  envois.forEach(x=>{try{mailProposition_(x,c);}catch(e){log_('ATT-'+x.id,'EMAIL_ERREUR',e.message);}});
  if(envois.length||fins.length||fin!=null){try{mailBilanRedistribution_(envois,fins,payes,sautes,fin,c);}catch(e){console.error('BILAN: '+e.message);}}
  return envois.length+' proposition(s) envoyée(s) · '+fins.length+' délai(s) dépassé(s) · '+payes.length+' paiement(s) reçu(s).';}
/** E-mail à l'inscrit : places proposées, échéance, bouton de réservation et lien de refus. */
function mailProposition_(x,c){const e=safeText_,url=lienAttente_(x.code),refus=url+'&refus=1',quand=dateTxt_(x.deadline),moins=x.offer<x.places;
  const html=mailLayout_('Liste d’attente','Des places sont disponibles pour vous !',
    'Bonjour '+e(x.first)+', des places se sont libérées. Nous vous proposons <strong>'+x.offer+' place(s)</strong>'+(x.offerPmr?' (dont '+x.offerPmr+' emplacement(s) pour fauteuil roulant)':'')+
      (moins?'. Vous en aviez demandé '+x.places+' : ce sont les dernières places disponibles':'')+'.',
    '<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="border-collapse:separate;border-spacing:0 6px;margin:16px 0;">'+mailBox_('Événement',e(c.title))+mailBox_('Quand',e(mailDateFr_(c.date))+' · '+e(c.time))+mailBox_('Lieu',e(c.location))+mailBox_('À réserver et payer avant le',e(quand))+'</table>'+
    '<p style="text-align:center;margin:22px 0 12px;"><a href="'+e(url)+'" style="display:inline-block;background:#a50e2e;color:#fff;text-decoration:none;font-weight:800;padding:14px 26px;border-radius:999px;">Réserver et payer mes places</a></p>'+
    '<p style="text-align:center;margin:0 0 8px;font-size:13px;"><a href="'+e(refus)+'" style="color:#7c1930;">Je ne souhaite plus ces places</a></p>',
    '<div style="font-size:12px;color:#746b73;line-height:19px;">Ces places vous sont réservées jusqu’au <strong>'+e(quand)+'</strong>. Sans paiement à cette date, elles seront proposées à la personne suivante de la liste d’attente. Paiement en ligne uniquement (carte bancaire, Bancontact). Ce lien vous est personnel.<br>Si le bouton ne fonctionne pas, copiez ce lien : '+e(url)+'</div>');
  MailApp.sendEmail({to:x.email,name:'Billetterie SFX1',replyTo:SFX.ADMINS[0],subject:'SFX1 · '+x.offer+' place(s) disponible(s) pour vous — à réserver avant le '+quand,htmlBody:html,inlineImages:{sfxlogo:logoImage_()},
    body:'Bonjour '+x.first+', des places se sont libérées pour '+c.title+'. Nous vous proposons '+x.offer+' place(s)'+(moins?' (sur '+x.places+' demandées)':'')+', à réserver et payer en ligne avant le '+quand+' : '+url+'\nVous ne souhaitez plus ces places ? '+refus});}
/** Bilan aux administrateurs après un passage qui a changé quelque chose. */
function mailBilanRedistribution_(envois,fins,payes,sautes,fin,c){const e=safeText_;
  const ligne=t=>'<tr><td style="padding:8px 12px;border:1px solid #ecdee3;background:#fff;font-size:14px;">'+t+'</td></tr>';
  const bloc=(titre,items)=>items.length?'<div style="font-weight:800;margin:14px 0 4px;color:#7c1930;">'+titre+'</div><table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="border-collapse:collapse;">'+items.join('')+'</table>':'';
  const html=mailLayout_('Redistribution automatique','Liste d’attente : bilan',
    'Redistribution des places pour <strong>'+e(c.title)+'</strong>.'+(fin!=null?' <strong>La liste d’attente est épuisée : '+fin+' place(s) restent libres.</strong> Vous pouvez ouvrir la vente au public depuis le panneau.':''),
    bloc('Propositions envoyées',envois.map(x=>ligne(x.id+'. '+e(x.first)+' '+e(x.last)+' — '+x.offer+' place(s)'+(x.offerPmr?' dont '+x.offerPmr+' PMR':'')+(x.offer<x.places?' (sur '+x.places+' demandées)':'')+' · jusqu’au '+e(dateTxt_(x.deadline)))))+
    bloc('Délais dépassés (places proposées au suivant)',fins.map(x=>ligne(x.id+'. '+e(x.first)+' '+e(x.last)+' — '+x.offer+' place(s)')))+
    bloc('Paiements reçus',payes.map(x=>ligne(x.id+'. '+e(x.first)+' '+e(x.last)+' — '+e(x.ref))))+
    (envois.length?bloc('Passés (fauteuil demandé, aucun emplacement PMR libre)',sautes.map(x=>ligne(x.id+'. '+e(x.first)+' '+e(x.last)+' — '+x.pmr+' PMR'))):''),
    '<div style="font-size:13px;color:#584c55;">Suivi détaillé : menu « Billetterie SFX1 » &gt; « Ouvrir le panneau de paiements », section « Liste d’attente ».</div>');
  MailApp.sendEmail({to:SFX.ADMINS.join(','),name:'Billetterie SFX1',subject:'SFX1 · Liste d’attente : '+envois.length+' proposition(s), '+fins.length+' délai(s) dépassé(s)'+(fin!=null?' — liste épuisée':''),htmlBody:html,inlineImages:{sfxlogo:logoImage_()},
    body:'Redistribution : '+envois.length+' proposition(s) envoyée(s), '+fins.length+' délai(s) dépassé(s), '+payes.length+' paiement(s) reçu(s).'+(fin!=null?' Liste épuisée : '+fin+' place(s) libre(s).':'')});}
/** ADMIN : lance (ou relance) la redistribution automatique et fait un premier passage immédiat. */
function lancerRedistribution(){admin_();const p=props_();p.setProperty(REDIST_KEY,'ON');p.deleteProperty(REDIST_FIN);
  log_('ATTENTE','REDISTRIBUTION_LANCEE',Session.getActiveUser().getEmail());
  if(!stripeKey_())return 'Redistribution lancée, mais STRIPE_SECRET_KEY est absente : les personnes ne pourront pas payer. Ajoutez la clé Stripe.';
  return 'Redistribution automatique lancée ('+OFFER_HOURS+' h pour payer par Stripe). Premier passage : '+redistribuer_()+' Contrôle ensuite toutes les 5 minutes.';}
/** ADMIN : met la redistribution en pause (les propositions déjà envoyées restent valables jusqu'à leur échéance). */
function pauserRedistribution(){admin_();props_().setProperty(REDIST_KEY,'OFF');log_('ATTENTE','REDISTRIBUTION_PAUSE',Session.getActiveUser().getEmail());
  return 'Redistribution en pause : aucune nouvelle proposition. Les propositions déjà envoyées restent valables jusqu’à leur échéance.';}
/** PUBLIC (liste blanche de API.gs) : l'inscrit renonce aux places proposées (lien « Je ne souhaite plus ces places »).
 * Ne renvoie aucune donnée personnelle. */
function refuserAttente(v){const code=codeAttente_(v&&v.code);if(!code)throw Error('Lien invalide.');
  const lock=LockService.getScriptLock();if(!lock.tryLock(30000))throw Error('Système occupé : réessayez dans quelques secondes.');
  let x;
  try{x=attente_().find(y=>y.code===code);
    if(x&&x.status===WAIT.REFUSED)return {ok:true,deja:true};
    if(!x||!WAIT_ACTIVE.includes(x.status)||x.status===WAIT.WAITING)throw Error(messageLien_(null,code));
    if(x.ref&&ACTIVE.includes(statutRef_(data_(),x.ref)))throw Error('Une réservation est en cours avec ce lien (référence '+x.ref+') : elle ne peut pas être annulée ici. Contactez la Salle du Centre.');
    majAttente_(x.line,{status:WAIT.REFUSED,note:(x.note?x.note+' · ':'')+'A renoncé le '+dateTxt_(new Date())});SpreadsheetApp.flush();
  }finally{lock.releaseLock();}
  viderCache_();log_('ATT-'+x.id,'ATTENTE_REFUS',x.offer?x.offer+' place(s)':'');
  try{redistribuer_();}catch(e){console.error('REDISTRIBUTION: '+e.message);}
  return {ok:true};}
/* ---------------------------------------------------------------- STRIPE
 * Paiement par Stripe Checkout (page de paiement hébergée par Stripe : carte, Bancontact… selon les moyens
 * activés dans le tableau de bord Stripe). Clé dans la propriété du script STRIPE_SECRET_KEY : clé secrète
 * (sk_…) ou, de préférence, clé restreinte (rk_…) avec le seul droit « Checkout Sessions : écriture ».
 * Aucun webhook : le script interroge Stripe (retour du visiteur + déclencheur toutes les 5 minutes). */
function stripe_(method,path,params){
  const key=stripeKey_();if(!key)throw Error('Stripe non configuré : ajouter STRIPE_SECRET_KEY dans les propriétés du script.');
  const opt={method:method,headers:{Authorization:'Bearer '+key},muteHttpExceptions:true};
  if(params){opt.contentType='application/x-www-form-urlencoded';opt.payload=Object.keys(params).map(k=>encodeURIComponent(k)+'='+encodeURIComponent(params[k])).join('&');}
  return opt;
}
function appelStripe_(method,path,params,idem){
  const opt=stripe_(method,path,params);if(idem)opt.headers['Idempotency-Key']=idem;
  const res=UrlFetchApp.fetch('https://api.stripe.com/v1/'+path,opt),code=res.getResponseCode();let json={};try{json=JSON.parse(res.getContentText());}catch(e){}
  if(code<200||code>=300)throw Error('Stripe HTTP '+code+(json.error&&json.error.message?' : '+json.error.message:''));
  return json;
}
function creerSessionStripe_(ref,cfg,input,amount){
  const unit=Math.round(Number(cfg.price)*100);if(!(unit>0)||Math.round(Number(amount)*100)!==unit*input.count)throw Error('Prix invalide pour un paiement en ligne.');
  const ret=String(props_().getProperty('STRIPE_RETURN_URL')||SFX.STRIPE_RETURN),sep=ret.indexOf('?')<0?'?':'&',back=ret+sep+'ref='+encodeURIComponent(ref)+'&paiement=';
  const p={
    'mode':'payment','client_reference_id':ref,'customer_email':input.email,'locale':'fr',
    'line_items[0][quantity]':String(input.count),
    'line_items[0][price_data][currency]':'eur',
    'line_items[0][price_data][unit_amount]':String(unit),
    'line_items[0][price_data][product_data][name]':(cfg.title+' · '+cfg.date+' · '+cfg.time).slice(0,250),
    'line_items[0][price_data][product_data][description]':'Billetterie SFX1 · réservation '+ref,
    'metadata[reference]':ref,'payment_intent_data[metadata][reference]':ref,'payment_intent_data[description]':'Billetterie SFX1 '+ref,
    // Même délai que la réservation (Stripe impose au moins 30 minutes).
    'expires_at':String(Math.floor(Date.now()/1000)+Math.max(31,SFX.HOLD_MIN)*60),
    'success_url':back+'ok','cancel_url':back+'annule'
  };
  let s;try{s=appelStripe_('post','checkout/sessions',p,'sfx1-'+ref);}catch(e){throw Error('Le paiement en ligne n’a pas pu être préparé ('+e.message+'). Aucune place n’a été bloquée : réessayez dans un instant.');}
  if(!s.id||!/^https:\/\//.test(String(s.url||'')))throw Error('Réponse Stripe incomplète. Aucune place n’a été bloquée : réessayez dans un instant.');
  return s;
}
function sessionStripe_(id){return appelStripe_('get','checkout/sessions/'+encodeURIComponent(id));}
function expirerSessionStripe_(id){return appelStripe_('post','checkout/sessions/'+encodeURIComponent(id)+'/expire',{});}
function paiementStripeValide_(r,s){return s.id===String(r[C.CHECKOUT])&&s.client_reference_id===String(r[C.REF])&&s.status==='complete'&&s.payment_status==='paid'&&String(s.currency).toLowerCase()==='eur'&&Number(s.amount_total)===Math.round(Number(r[C.AMOUNT])*100);}
function etatStripe_(r,s){return {paid:paiementStripeValide_(r,s),expired:s.status==='expired',failed:false,open:s.status==='open',label:s.status+'/'+s.payment_status,tx:String(s.payment_intent||s.id||'')};}
/* ---------------------------------------------------------------- SUMUP (anciennes réservations uniquement) */
function checkout_(id){const key=props_().getProperty('SUMUP_API_KEY');if(!key)throw Error('Clé SumUp absente.');const res=UrlFetchApp.fetch('https://api.sumup.com/v0.1/checkouts/'+encodeURIComponent(id),{headers:{Authorization:'Bearer '+key},muteHttpExceptions:true});if(res.getResponseCode()!==200)throw Error('Lecture SumUp HTTP '+res.getResponseCode());return JSON.parse(res.getContentText());}
function paiementValide_(r,p){return p.status==='PAID'&&p.checkout_reference===r[C.REF]&&p.currency==='EUR'&&Math.abs(Number(p.amount)-Number(r[C.AMOUNT]))<0.001&&p.id===r[C.CHECKOUT];}
/** État d'un paiement en ligne (Stripe ou SumUp), sous une forme commune. */
function etatEnLigne_(r){
  if(r[C.MODE]==='STRIPE')return etatStripe_(r,sessionStripe_(r[C.CHECKOUT]));
  const p=checkout_(r[C.CHECKOUT]);return {paid:paiementValide_(r,p),expired:p.status==='EXPIRED',failed:p.status==='FAILED',open:false,label:String(p.status),tx:p.transaction_code||''};
}
/** Déclencheur toutes les 5 min. Publique (nécessaire au déclencheur) mais limitée à 1 passage / minute
 * et sans donnée renvoyée : un appel depuis la page publique ne révèle rien. */
function synchroniserPaiements(){
  try{const c=CacheService.getScriptCache();if(c.get('SFX_SYNC_RUN'))return;c.put('SFX_SYNC_RUN','1',60);}catch(e){}
  try{sync_();}catch(e){console.error('SYNC: '+e.message);}
}
function synchroniserMaintenant(){admin_();const m='Synchronisation des paiements en ligne : '+sync_();notifier_(m);return m;}
/** Décide, pour une réservation, du changement de statut à appliquer (null = rien à faire).
 * Les appels Stripe / SumUp sont faits ici, SANS verrou ; l'application se fait ensuite sous verrou. */
function planLigne_(r,now){
  const LATE=7*86400000,status=String(r[C.STATUS]),ref=String(r[C.REF]),mode=String(r[C.MODE]),nom=nomPaiement_(mode);
  const online=ONLINE.includes(mode)&&!!r[C.CHECKOUT];
  const exp=r[C.EXPIRES]?new Date(r[C.EXPIRES]).getTime():NaN,expired=!isNaN(exp)&&exp<now;
  const lateFlag=String(r[C.NOTE]).indexOf('PAIEMENT TARDIF')>=0;
  if(online&&(status===holdStatus_(mode)||(status===STATUS.REVIEW&&!lateFlag))){ // un paiement tardif signalé reste à trancher par l'administration
    let p;try{p=etatEnLigne_(r);}catch(e){return {ref,from:status,set:{},note:'Contrôle '+nom+' impossible : '+e.message};}
    // Stripe : délai dépassé et page de paiement encore ouverte → on la ferme pour qu'aucun paiement n'arrive après libération.
    if(mode==='STRIPE'&&status===STATUS.STRIPE&&expired&&p.open){try{p=etatStripe_(r,expirerSessionStripe_(r[C.CHECKOUT]));}catch(e){try{p=etatEnLigne_(r);}catch(e2){}}}
    const u={ref,from:status,set:{},fetched:true};
    if(p.paid){u.set={STATUS:STATUS.PAID,PAIDAT:new Date(),TRANSACTION:p.tx};u.log=['PAYE_'+mode,p.tx];u.mail=true;}
    else if(p.expired){u.set={STATUS:STATUS.EXPIRED};u.log=['EXPIRE_'+mode,'Paiement '+nom+' expiré : places libérées'];}
    else if(p.failed&&status!==STATUS.REVIEW){u.set={STATUS:STATUS.REVIEW};u.log=['ECHEC_'+mode+'_A_VERIFIER','Places conservées par sécurité'];}
    else if(status===holdStatus_(mode)&&expired){u.set={STATUS:STATUS.REVIEW};u.log=['CONTROLE_REQUIS',nom+' non terminé ('+p.label+') : places conservées'];}
    return u;
  }
  if(status===STATUS.BANK&&mode==='VIREMENT'&&expired)return {ref,from:status,set:{STATUS:STATUS.EXPIRED},log:['EXPIRE_VIREMENT',SFX.BANK_DAYS+' jours sans validation']};
  if(online&&(status===STATUS.EXPIRED||status===STATUS.CANCEL)&&now-new Date(r[C.DATE]).getTime()<LATE&&!lateFlag){
    // Filet de sécurité : un paiement arrivé APRÈS la libération des places n'est jamais perdu.
    let p;try{p=etatEnLigne_(r);}catch(e){return null;}
    if(p.paid)return {ref,from:status,fetched:true,set:{STATUS:STATUS.REVIEW,PAIDAT:new Date(),TRANSACTION:p.tx},
      note:'PAIEMENT TARDIF '+nom+' reçu après libération des places : vérifier les sièges (conflit possible), réattribuer ou rembourser.',log:['PAIEMENT_TARDIF',p.tx]};
  }
  return null;
}
/** Applique les changements sous verrou, uniquement si le statut n'a pas changé entre-temps. */
function appliquerPlan_(plan){
  if(!plan.length)return 'aucune réservation à contrôler.';
  const lock=LockService.getScriptLock();if(!lock.tryLock(20000))return 'verrou occupé, nouvel essai au prochain passage.';
  const mails=[];let changed=0;
  try{
    const sh=sheet_(SFX.SHEET),fresh=data_(),index={};fresh.forEach((r,i)=>{index[String(r[C.REF])]=i;});
    plan.forEach(u=>{
      const i=index[u.ref];if(i==null||String(fresh[i][C.STATUS])!==u.from)return;const line=i+2;
      if(u.fetched)sh.getRange(line,C.CHECKED+1).setValue(new Date());
      Object.keys(u.set).forEach(k=>sh.getRange(line,C[k]+1).setValue(u.set[k]));
      if(u.note!=null)sh.getRange(line,C.NOTE+1).setValue(u.note);
      if(u.log)log_(u.ref,u.log[0],u.log[1]);
      if(u.set.STATUS)changed++;
      if(u.mail)mails.push(line);
    });
    SpreadsheetApp.flush();
  }finally{lock.releaseLock();}
  mails.forEach(line=>{try{envoyerPaiement_(line);}catch(e){console.error(e);}});
  if(changed)viderCache_();
  return changed+' changement(s) de statut sur '+plan.length+' réservation(s) contrôlée(s).';
}
function sync_(){const now=Date.now();return appliquerPlan_(data_().map(r=>planLigne_(r,now)).filter(Boolean));}
/** Appelée par la page de réservation au retour de Stripe (API publique, liste blanche de API.gs).
 * Contrôle cette seule réservation auprès de Stripe (au plus une fois toutes les 8 secondes) et renvoie
 * uniquement son statut, sans aucune donnée personnelle. */
function verifierPaiement(v){
  const ref=String((v&&v.ref)||'').trim().toUpperCase();if(!/^SFX-[A-Z0-9]{8}$/.test(ref))throw Error('Référence invalide.');
  let r=data_().find(x=>String(x[C.REF])===ref);if(!r)throw Error('Réservation introuvable.');
  let status=String(r[C.STATUS]);const mode=String(r[C.MODE]);
  if(ONLINE.includes(mode)&&status===holdStatus_(mode)){
    let fresh=true;try{const c=CacheService.getScriptCache();if(c.get('SFX_VERIF_'+ref))fresh=false;else c.put('SFX_VERIF_'+ref,'1',8);}catch(e){}
    if(fresh){const u=planLigne_(r,Date.now());if(u){appliquerPlan_([u]);r=data_().find(x=>String(x[C.REF])===ref)||r;status=String(r[C.STATUS]);}}
  }
  return {ref,status,mode};
}
/** Gabarit e-mail responsive (styles inline compatibles Gmail et Outlook). */
function mailDevise_(value){return Number(value||0).toFixed(2).replace('.',',')+' €';}
function mailDateFr_(value){
  const raw=String(value||'').trim();
  let m=raw.match(/^(\d{2})\/(\d{2})\/(\d{4})$/);
  let d=m?new Date(Date.UTC(Number(m[3]),Number(m[2])-1,Number(m[1]),12)):new Date(raw);
  return isNaN(d.getTime())?raw:Utilities.formatDate(d,'Europe/Brussels','dd/MM/yyyy');
}
function mailSeats_(seats){
  const e=safeText_;
  const list=String(seats||'').split(',').map(x=>x.trim()).filter(Boolean);
  return list.length?list.map(x=>'<span style="display:inline-block;margin:0 6px 6px 0;padding:10px 13px;background-color:#f6e8ed;border:1px solid #ecd3dc;border-radius:9px;color:#90172f;font-weight:700;font-size:15px;">'+e(x)+'</span>').join(''):'<span style="color:#68616a">—</span>';
}
function mailBox_(label,body){
  return '<tr><td style="padding:12px 16px;border:1px solid #ecdee3;background-color:#fff;vertical-align:top;">'+
      '<div style="font-size:11px;line-height:18px;color:#81747d;text-transform:uppercase;letter-spacing:1px;font-weight:700;">'+label+'</div>'+
      '<div style="font-size:16px;line-height:24px;font-weight:700;color:#2b2028;">'+body+'</div></td></tr>';
}
function mailLayout_(eyebrow,title,lead,contents,footer){
  return '<!doctype html><html lang="fr"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"></head>'+
    '<body style="margin:0;padding:0;background-color:#f5f0f2;font-family:Arial,Helvetica,sans-serif;color:#282129;">'+
    '<table role="presentation" border="0" cellpadding="0" cellspacing="0" width="100%" style="background-color:#f5f0f2;"><tr><td align="center" style="padding:20px 10px 34px;">'+
    '<table role="presentation" border="0" cellpadding="0" cellspacing="0" width="100%" style="max-width:620px;background-color:#ffffff;border-radius:18px;overflow:hidden;">'+
    '<tr><td style="background-color:#a50e2e;padding:25px 28px;">'+
    '<table role="presentation" width="100%" cellpadding="0" cellspacing="0"><tr><td width="90" valign="middle"><img src="cid:sfxlogo" alt="SFX1" width="72" style="display:block;max-width:72px;background:#fff;border-radius:14px;padding:7px;"></td>'+
    '<td valign="middle" style="padding-left:12px;color:#ffffff;"><div style="font-size:11px;letter-spacing:1.6px;text-transform:uppercase;color:#ffe3eb;font-weight:700;">Centre scolaire Saint-François-Xavier</div><div style="font-size:22px;line-height:27px;font-weight:800;margin-top:5px;">Billetterie SFX1</div></td></tr></table>'+
    '</td></tr><tr><td style="padding:30px 28px 14px;">'+
    '<div style="color:#a50e2e;font-size:12px;letter-spacing:1.2px;text-transform:uppercase;font-weight:800;">'+eyebrow+'</div>'+
    '<h1 style="font-size:27px;line-height:34px;letter-spacing:-.5px;color:#241e25;margin:9px 0 12px;">'+title+'</h1>'+
    '<p style="font-size:15px;line-height:24px;color:#625763;margin:0 0 18px;">'+lead+'</p>'+contents+'</td></tr>'+
    '<tr><td style="padding:10px 28px 25px;">'+footer+'</td></tr>'+
    '<tr><td style="padding:19px 28px;background-color:#f9f5f6;border-top:1px solid #efdee3;">'+
    '<div style="font-size:12px;line-height:19px;color:#746b73;">Centre scolaire Saint-François-Xavier · Verviers<br>Ceci est un message automatique lié à votre réservation.</div>'+
    '</td></tr></table></td></tr></table></body></html>';
}
function mailInfos_(r,cfg){
  const e=safeText_;
  const ref=e(r[C.REF]);
  const pmr=String(r[C.PMRSLOTS]||'').trim();
  return '<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="border-collapse:separate;border-spacing:0 6px;margin:16px 0;">'+
    mailBox_('Événement',e(cfg.title))+
    mailBox_('Quand',e(mailDateFr_(cfg.date))+' · '+e(cfg.time))+
    mailBox_('Lieu',e(cfg.location))+
    mailBox_('Référence',ref)+
    mailBox_('Montant',mailDevise_(r[C.AMOUNT]))+'</table>'+
    '<div style="font-size:12px;letter-spacing:.8px;font-weight:800;color:#7b6672;text-transform:uppercase;margin:22px 0 10px;">Places attribuées</div>'+
    '<div style="margin-bottom:8px;">'+mailSeats_(r[C.SEATS])+'</div>'+
    (pmr?'<p style="margin:8px 0;color:#3b4e79;font-size:14px;"><strong>Emplacement(s) fauteuil :</strong> '+e(pmr)+'</p>':'');
}
function mailReservation_(r){
  const cfg=config_(),e=safeText_,mode=String(r[C.MODE]),isOnline=ONLINE.includes(mode),isOnsite=mode==='SUR_PLACE';
  const ref=e(r[C.REF]);
  let details='';
  if(isOnline){
    const url=e(String(r[C.PAYURL]||''));
    details='<p style="margin:18px 0 14px;font-size:14px;line-height:21px;color:#655b64;">Finalisez votre réservation en effectuant le paiement sécurisé. Vos places sont gardées '+SFX.HOLD_MIN+' minutes.</p>'+
      '<table role="presentation" cellpadding="0" cellspacing="0" width="100%"><tr><td align="center" bgcolor="#a50e2e" style="border-radius:12px;">'+
      '<a href="'+url+'" style="display:block;padding:16px 22px;color:#ffffff;text-decoration:none;font-weight:800;font-size:16px;">Payer maintenant</a></td></tr></table>'+
      '<div style="font-size:12px;text-align:center;color:#837580;margin:7px 0 15px;">'+(mode==='STRIPE'?'Paiement sécurisé via Stripe (carte bancaire, Bancontact)':'Paiement sécurisé via SumUp')+'</div>';
  }else if(isOnsite){
    details='<div style="padding:18px;background:#faf3f6;border:1px solid #f1dee5;border-radius:12px;margin-top:18px;">'+
      '<div style="font-size:14px;font-weight:800;color:#a50e2e;margin:0 0 10px;">Paiement sur place</div>'+
      '<div style="font-size:13px;line-height:23px;color:#53464f;">Montant à régler à l’entrée de la salle, le jour de l’événement : <strong>'+mailDevise_(r[C.AMOUNT])+'</strong><br>Référence à présenter : <strong>'+ref+'</strong></div></div>';
  }else{
    details='<div style="padding:18px;background:#faf3f6;border:1px solid #f1dee5;border-radius:12px;margin-top:18px;">'+
      '<div style="font-size:14px;font-weight:800;color:#a50e2e;margin:0 0 10px;">Votre virement bancaire</div>'+
      '<div style="font-size:13px;line-height:23px;color:#53464f;">Bénéficiaire : <strong>'+e(SFX.BENEFICIARY)+'</strong><br>IBAN : <strong>'+e(ibanFmt_(SFX.IBAN))+'</strong><br>Montant : <strong>'+mailDevise_(r[C.AMOUNT])+'</strong><br>Communication : <strong>'+ref+'</strong></div></div>';
  }
  const html=isOnsite?mailLayout_('Votre réservation','Places réservées',
      'Bonjour '+e(r[C.FIRST])+', vos places sont réservées. <strong>Le paiement se fait sur place</strong>, le jour de l’événement.',
      mailInfos_(r,cfg)+details,
      '<div style="border-left:4px solid #d7a6b5;padding:10px 13px;color:#584c55;background:#fbf5f7;font-size:13px;line-height:20px;"><strong>Statut : à payer sur place.</strong> Conservez cet e-mail : il contient votre référence et vos places pour le contrôle à l’entrée.</div>')
    :mailLayout_('Votre réservation','Réservation enregistrée',
      'Bonjour '+e(r[C.FIRST])+', votre demande a bien été enregistrée. <strong>Vos billets ne sont pas encore confirmés</strong> : le paiement doit d’abord être validé.',
      mailInfos_(r,cfg)+details,
      '<div style="border-left:4px solid #d7a6b5;padding:10px 13px;color:#584c55;background:#fbf5f7;font-size:13px;line-height:20px;"><strong>Statut : paiement en attente.</strong> Les places seront définitivement confirmées après vérification du règlement.</div>');
  const how=isOnline?'Payer en ligne ('+nomPaiement_(mode)+') : '+r[C.PAYURL]:isOnsite?'Paiement sur place le jour de l’événement : '+mailDevise_(r[C.AMOUNT])+' - Référence : '+r[C.REF]:'Virement : '+ibanFmt_(SFX.IBAN)+' ('+SFX.BENEFICIARY+')'+' - Communication : '+r[C.REF];
  const plain='SFX1 - '+(isOnsite?'Places réservées (paiement sur place)':'Réservation enregistrée (paiement en attente)')+'\nRéférence : '+r[C.REF]+'\nÉvénement : '+cfg.title+'\nDate : '+mailDateFr_(cfg.date)+' '+cfg.time+'\nPlaces : '+r[C.SEATS]+'\nPMR : '+r[C.PMRSLOTS]+'\nTotal : '+mailDevise_(r[C.AMOUNT])+'\n'+how;
  MailApp.sendEmail({to:r[C.EMAIL],name:'Billetterie SFX1',subject:'SFX1 · Votre réservation '+r[C.REF]+(isOnsite?' — paiement sur place':' — paiement en attente'),htmlBody:html,inlineImages:{sfxlogo:logoImage_()},body:plain});
}
function envoyerPaiement_(line){
  const sh=sheet_(SFX.SHEET),r=sh.getRange(line,1,1,SFX.HEADERS.length).getValues()[0];
  if(r[C.STATUS]!==STATUS.PAID||r[C.MAIL]==='ENVOYE')return;
  const cfg=config_(),e=safeText_;
  const html=mailLayout_('Paiement validé','Vos places sont confirmées !',
    'Bonjour '+e(r[C.FIRST])+', nous avons bien reçu votre règlement. <strong>Votre réservation est maintenant confirmée.</strong>',
    '<div style="background:#eaf6ee;color:#17653a;padding:13px 15px;border-radius:11px;font-size:14px;font-weight:800;">✓ Paiement reçu · '+mailDevise_(r[C.AMOUNT])+'</div>'+mailInfos_(r,cfg),
    '<div style="border-left:4px solid #a50e2e;padding:10px 13px;background:#fbf5f7;color:#584c55;font-size:13px;line-height:20px;">' +
    '<strong>Conservez cet e-mail.</strong> Il contient votre référence et vos places pour le contrôle à l’entrée.</div>');
  const plain='SFX1 - PAIEMENT CONFIRMÉ\nRéférence : '+r[C.REF]+'\nÉvénement : '+cfg.title+'\nDate : '+mailDateFr_(cfg.date)+' '+cfg.time+'\nLieu : '+cfg.location+'\nPlaces : '+r[C.SEATS]+'\nPMR : '+r[C.PMRSLOTS]+'\nMontant reçu : '+mailDevise_(r[C.AMOUNT]);
  try{
    MailApp.sendEmail({to:r[C.EMAIL],name:'Billetterie SFX1',subject:'SFX1 · Vos places sont confirmées — '+r[C.REF],htmlBody:html,inlineImages:{sfxlogo:logoImage_()},body:plain});
    sh.getRange(line,C.MAIL+1).setValue('ENVOYE');log_(r[C.REF],'EMAIL_CONFIRME','');
  }catch(err){
    sh.getRange(line,C.MAIL+1).setValue('ERREUR: '+err.message);log_(r[C.REF],'EMAIL_ERREUR',err.message);
  }
}
function consulterReservation(v){v=v||{};const ref=String(v.ref||'').trim().toUpperCase(),email=String(v.email||'').trim();if(!ref||!email)throw Error('Indiquez la référence et l’e-mail utilisés lors de la réservation.');const r=data_().find(x=>String(x[C.REF])===ref&&same_(x[C.EMAIL],email));if(!r)throw Error('Réservation introuvable avec cette référence et cet e-mail.');const list=x=>String(x||'').split(',').map(s=>s.trim()).filter(Boolean);
  const st=String(r[C.STATUS]);
  return{ref,status:st,seats:list(r[C.SEATS]),pmr:list(r[C.PMRSLOTS]),amount:Number(r[C.AMOUNT])||0,paymentUrl:(st===STATUS.HOLD||st===STATUS.STRIPE)?String(r[C.PAYURL]||''):'',expiration:dateTxt_(r[C.EXPIRES]),name:String(r[C.FIRST])+' '+String(r[C.LAST]),mode:String(r[C.MODE])};}
// NB : google.script.run renvoie null au navigateur si l'objet contient une Date ; toutes les dates sont donc converties en texte.
function doGet(e){return HtmlService.createHtmlOutputFromFile('Index').setTitle('Billetterie SFX1').addMetaTag('viewport','width=device-width,initial-scale=1');}
function entriesAdmin_(rows){return rows.map(r=>({ref:String(r[C.REF]),date:dateTxt_(r[C.DATE]),name:String(r[C.FIRST])+' '+String(r[C.LAST]),email:String(r[C.EMAIL]),phone:String(r[C.PHONE]||''),count:Number(r[C.COUNT])||0,pmr:Number(r[C.PMR])||0,seats:String(r[C.SEATS]||''),spaces:String(r[C.PMRSLOTS]||''),amount:Number(r[C.AMOUNT])||0,mode:String(r[C.MODE]),status:String(r[C.STATUS]),expires:dateTxt_(r[C.EXPIRES]),mail:String(r[C.MAIL]||''),note:String(r[C.NOTE]||'')})).reverse();}
function listeAdmin(){admin_();return entriesAdmin_(data_());}
function adminLock_(){const lock=LockService.getScriptLock();if(!lock.tryLock(30000))throw Error('Système occupé (réservations en cours) : réessayez dans quelques secondes.');return lock;}
function seatList_(x){return String(x||'').split(',').map(s=>s.trim()).filter(Boolean);}
/** Validation d'un virement reçu ou d'un paiement encaissé sur place.
 * Un virement « EXPIRE » (arrivé en retard) n'est validé que si ses places sont encore libres. */
function validerPaiementManuel(ref){admin_();ref=String(ref||'').trim();const lock=adminLock_();let line,late=false,lateOnline=false,mode='';
  try{const rows=data_(),idx=rows.findIndex(r=>String(r[C.REF])===ref);if(idx<0)throw Error('Réservation introuvable.');const r=rows[idx];mode=String(r[C.MODE]);
    lateOnline=ONLINE.includes(mode)&&r[C.STATUS]===STATUS.REVIEW&&String(r[C.NOTE]).indexOf('PAIEMENT TARDIF')>=0;
    if(mode!=='VIREMENT'&&mode!=='SUR_PLACE'&&!lateOnline)throw Error('Seuls les virements, les paiements sur place (et les paiements en ligne tardifs signalés) se valident manuellement ; Stripe et SumUp sont confirmés automatiquement après contrôle du paiement.');
    if((mode==='VIREMENT'&&r[C.STATUS]===STATUS.EXPIRED)||lateOnline){
      const others=booked_(rows.filter((x,i)=>i!==idx));
      const clash=seatList_(r[C.SEATS]).filter(s=>others.seats.has(s)).concat(seatList_(r[C.PMRSLOTS]).filter(s=>others.pmr.has(s)));
      if(clash.length)throw Error('Paiement tardif : les places '+clash.join(', ')+' ont été réattribuées. Validation impossible sans réattribution manuelle des sièges.');
      late=true;
    }else if(!(mode==='VIREMENT'&&r[C.STATUS]===STATUS.BANK)&&!(mode==='SUR_PLACE'&&r[C.STATUS]===STATUS.ONSITE))throw Error('Statut '+r[C.STATUS]+' : validation manuelle impossible.');
    line=idx+2;const sh=sheet_(SFX.SHEET);sh.getRange(line,C.STATUS+1).setValue(STATUS.PAID);sh.getRange(line,C.PAIDAT+1).setValue(new Date());
    if(late)sh.getRange(line,C.NOTE+1).setValue((lateOnline?'PAIEMENT TARDIF '+nomPaiement_(mode):'Virement tardif')+' validé le '+dateTxt_(new Date())+' (places encore libres).');
    SpreadsheetApp.flush();log_(ref,late?'PAYE_MANUEL_TARDIF':mode==='SUR_PLACE'?'PAYE_SUR_PLACE':'PAYE_MANUEL',Session.getActiveUser().getEmail());
  }finally{lock.releaseLock();}
  envoyerPaiement_(line);viderCache_();
  return (mode==='SUR_PLACE'?'Paiement sur place validé':'Paiement validé')+(late?' (paiement tardif)':'')+' ; e-mail de confirmation traité. Tableau de bord actualisé au prochain passage automatique (5 min max).';}
/** Libère les places d'une réservation non payée (ANNULE), après contrôle en direct du paiement en ligne.
 * Si Stripe ou SumUp indique un paiement valide, la réservation est confirmée au lieu d'être libérée. */
function libererReservation(ref){admin_();ref=String(ref||'').trim();
  const r0=data_().find(x=>String(x[C.REF])===ref);if(!r0)throw Error('Réservation introuvable.');
  const from=String(r0[C.STATUS]),mode=String(r0[C.MODE]),nom=nomPaiement_(mode);
  if(![STATUS.REVIEW,STATUS.HOLD,STATUS.STRIPE,STATUS.BANK,STATUS.ONSITE].includes(from))throw Error('Seules les réservations en attente ou à vérifier peuvent être libérées.');
  let paid=null;const lateOnline=String(r0[C.NOTE]).indexOf('PAIEMENT TARDIF')>=0;
  if(ONLINE.includes(mode)&&r0[C.CHECKOUT]&&!lateOnline){
    let p;try{p=etatEnLigne_(r0);}catch(e){throw Error(nom+' ne répond pas ('+e.message+') : places conservées, réessayez plus tard.');}
    if(p.paid)paid=p;
    else if(from===holdStatus_(mode)&&r0[C.EXPIRES]&&new Date(r0[C.EXPIRES]).getTime()>Date.now())throw Error('Paiement '+nom+' encore possible (délai de '+SFX.HOLD_MIN+' min non écoulé) : attendez avant de libérer.');
    else if(mode==='STRIPE'&&p.open){
      // Ferme la page de paiement Stripe avant de libérer : plus aucun paiement possible ensuite.
      try{const p2=etatStripe_(r0,expirerSessionStripe_(r0[C.CHECKOUT]));if(p2.paid)paid=p2;}catch(e){throw Error('Stripe ne répond pas ('+e.message+') : places conservées, réessayez plus tard.');}
    }
  }
  const lock=adminLock_();let line;
  try{const rows=data_(),idx=rows.findIndex(x=>String(x[C.REF])===ref);if(idx<0||String(rows[idx][C.STATUS])!==from)throw Error('La réservation a changé entre-temps : actualisez puis recommencez.');
    line=idx+2;const sh=sheet_(SFX.SHEET),who=Session.getActiveUser().getEmail();
    if(paid){sh.getRange(line,C.STATUS+1).setValue(STATUS.PAID);sh.getRange(line,C.PAIDAT+1).setValue(new Date());sh.getRange(line,C.TRANSACTION+1).setValue(paid.tx||'');log_(ref,'PAYE_'+mode,paid.tx||'');}
    else{sh.getRange(line,C.STATUS+1).setValue(STATUS.CANCEL);sh.getRange(line,C.NOTE+1).setValue((lateOnline?'PAIEMENT TARDIF reçu — REMBOURSEMENT à effectuer dans '+nom+'. ':'')+'Places libérées par '+who+' le '+dateTxt_(new Date())+' (ancien statut '+from+').');log_(ref,'LIBERATION',who+' · '+from);}
    SpreadsheetApp.flush();
  }finally{lock.releaseLock();}
  viderCache_();
  if(paid){envoyerPaiement_(line);return nom+' indique un paiement reçu : réservation confirmée, places conservées.';}
  return 'Places libérées (statut ANNULE).'+(lateOnline?' Paiement reçu : effectuez le remboursement dans '+nom+'.':'')+' Aucun e-mail n’est envoyé automatiquement au spectateur.';}
/** INVITÉS — l'administration bloque des sièges précis (statut INVITE, 0 €) puis peut les remettre en vente
 * en totalité ou en partie. Les sièges invités ne sont jamais attribués au public. */
// Confirmation des places invités : envoyée à la personne qui bloque et à l'e-mail invité (s'il est indiqué).
function mailInvites_(ref,who){
  const sh=sheet_(SFX.SHEET),rows=sh.getRange(1,1,sh.getLastRow(),SFX.HEADERS.length).getValues();
  const i=rows.findIndex(x=>String(x[C.REF])===ref);if(i<1)return [];
  const r=rows[i],line=i+1,cfg=config_(),e=safeText_;
  const guest=String(r[C.EMAIL]||'').trim(),blocker=String(who||'').trim();
  const dest=[];[guest,blocker].forEach(x=>{if(x&&/^\S+@\S+\.\S+$/.test(x)&&!dest.some(d=>same_(d,x)))dest.push(x);});
  if(!dest.length){sh.getRange(line,C.MAIL+1).setValue('SANS_EMAIL');return [];}
  const name=String(r[C.LAST]||'').trim(),count=Number(r[C.COUNT])||0;
  const html=mailLayout_('Places invités','Vos places sont réservées',
    'Bonjour, '+count+' place(s) ont été réservées pour <strong>'+e(name)+'</strong>. Ces places sont offertes : aucun paiement n’est demandé.',
    '<div style="background:#eaf6ee;color:#17653a;padding:13px 15px;border-radius:11px;font-size:14px;font-weight:800;">✓ Places invités confirmées · '+count+' place(s)</div>'+mailInfos_(r,cfg),
    '<div style="border-left:4px solid #a50e2e;padding:10px 13px;background:#fbf5f7;color:#584c55;font-size:13px;line-height:20px;">'+
    '<strong>Conservez cet e-mail.</strong> Il contient la référence et les places pour le contrôle à l’entrée.</div>');
  const plain='SFX1 - PLACES INVITÉS\nRéférence : '+r[C.REF]+'\nInvités : '+name+'\nÉvénement : '+cfg.title+'\nDate : '+mailDateFr_(cfg.date)+' '+cfg.time+'\nLieu : '+cfg.location+'\nPlaces : '+r[C.SEATS]+'\nPMR : '+r[C.PMRSLOTS]+'\nMontant : 0 € (places offertes)';
  const sent=[],errs=[];
  dest.forEach(to=>{try{
    MailApp.sendEmail({to,name:'Billetterie SFX1',subject:'SFX1 · Places invités réservées — '+r[C.REF],htmlBody:html,inlineImages:{sfxlogo:logoImage_()},body:plain});sent.push(to);
  }catch(err){errs.push(to+' : '+err.message);}});
  sh.getRange(line,C.MAIL+1).setValue(errs.length?'ERREUR: '+errs.join(' | '):'ENVOYE');
  if(sent.length)log_(ref,'EMAIL_INVITES',sent.join(', '));
  if(errs.length)log_(ref,'EMAIL_ERREUR',errs.join(' | '));
  return sent;
}
function reserverInvites(v){admin_();v=v||{};
  const name=String(v.name||'').trim(),email=String(v.email||'').trim(),note=String(v.note||'').trim();
  const seats=[...new Set((v.seats||[]).map(x=>String(x).trim().toUpperCase()).filter(Boolean))];
  const slots=[...new Set((v.pmr||[]).map(x=>String(x).trim().toUpperCase()).filter(Boolean))];
  if(name.length<2)throw Error('Indiquez un nom pour ces invités (ex. « Invités direction »).');
  if(email&&!/^\S+@\S+\.\S+$/.test(email))throw Error('E-mail invité invalide (laisser vide si inutile).');
  if(!seats.length&&!slots.length)throw Error('Sélectionnez au moins un siège sur le plan.');
  const valid=new Set(SEAT_ROWS.map(x=>x[1]+x[2]));const bad=seats.filter(s=>!valid.has(s)).concat(slots.filter(s=>s!=='PMR1'&&s!=='PMR2'));
  if(bad.length)throw Error('Sièges inconnus : '+bad.join(', '));
  const lock=adminLock_(),who=Session.getActiveUser().getEmail();let ref;
  try{const busy=booked_(data_());
    const clash=seats.filter(s=>busy.seats.has(s)).concat(slots.filter(s=>busy.pmr.has(s)));
    if(clash.length)throw Error('Déjà réservés entre-temps : '+clash.join(', ')+'. Actualisez le plan puis recommencez.');
    const now=new Date();ref='INV-'+Utilities.getUuid().slice(0,8).toUpperCase();
    const order=s=>SEAT_ROWS.findIndex(x=>x[1]+x[2]===s);seats.sort((a,b)=>order(a)-order(b));slots.sort();
    const row=new Array(SFX.HEADERS.length).fill('');
    row[C.REF]=ref;row[C.DATE]=now;row[C.LAST]=cellText_(name);row[C.EMAIL]=cellText_(email);row[C.COUNT]=seats.length+slots.length;row[C.PMR]=slots.length;
    row[C.SEATS]=seats.join(', ');row[C.PMRSLOTS]=slots.join(', ');row[C.AMOUNT]=0;row[C.MODE]='INVITE';row[C.STATUS]=STATUS.GUEST;row[C.MAIL]='EN_COURS';
    row[C.NOTE]=cellText_((note?note+' · ':'')+'Bloqué par '+who+' le '+dateTxt_(now));
    const sh=sheet_(SFX.SHEET);sh.getRange(sh.getLastRow()+1,1,1,row.length).setValues([row]);SpreadsheetApp.flush();
    log_(ref,'INVITES',who+' · '+seats.concat(slots).join(', '));
  }finally{lock.releaseLock();}
  viderCache_();
  const sent=mailInvites_(ref,who);
  return (seats.length+slots.length)+' place(s) bloquée(s) pour « '+name+' » ('+ref+').'+(sent.length?' Confirmation envoyée à : '+sent.join(', ')+'.':' Aucun e-mail de confirmation n’a pu être envoyé (voir la colonne e-mail).');}
/** Remet en vente des sièges invités : la liste donnée, ou tous si la liste est vide. */
function libererInvites(ref,list){return retirerSieges_(ref,list,true);}
/** DÉSISTEMENT — libère tout ou partie des places d'une réservation PAYÉE (le spectateur ne vient plus).
 * Les places retournent en vente (ou à la liste d'attente). Le remboursement éventuel se fait à la main (Stripe, virement…). */
function desisterReservation(ref,list){return retirerSieges_(ref,list,false);}
function retirerSieges_(ref,list,kind){admin_();ref=String(ref||'').trim();
  // kind : true = invités · false = désistement (réservation payée) · 'partiel' = réservation en attente (virement, sur place, à vérifier).
  const invites=kind===true,partiel=kind==='partiel',desist=kind===false;
  const pick=new Set((list||[]).map(x=>String(x).trim().toUpperCase()).filter(Boolean));
  const lock=adminLock_();let msg;
  try{const rows=data_(),idx=rows.findIndex(r=>String(r[C.REF])===ref);if(idx<0)throw Error(invites?'Réservation invités introuvable.':'Réservation introuvable.');const r=rows[idx],st=String(r[C.STATUS]);
    if(invites&&st!==STATUS.GUEST)throw Error('Cette réservation n’est pas (ou plus) une réservation invités active.');
    if(desist&&st!==STATUS.PAID)throw Error('Le désistement concerne les réservations payées. Pour une réservation en attente de paiement, utilisez « Libérer les places ».');
    if(partiel&&![STATUS.BANK,STATUS.ONSITE,STATUS.REVIEW].includes(st))throw Error('Statut '+st+' : libération partielle impossible.');
    const seats=seatList_(r[C.SEATS]),slots=seatList_(r[C.PMRSLOTS]),all=!pick.size;
    const freeS=all?seats:seats.filter(s=>pick.has(s)),freeP=all?slots:slots.filter(s=>pick.has(s));
    if(!freeS.length&&!freeP.length)throw Error('Aucun des sièges sélectionnés n’appartient à cette réservation.');
    const keepS=seats.filter(s=>freeS.indexOf(s)<0),keepP=slots.filter(s=>freeP.indexOf(s)<0);
    const line=idx+2,sh=sheet_(SFX.SHEET),who=Session.getActiveUser().getEmail(),freed=freeS.concat(freeP).join(', ');
    const n=freeS.length+freeP.length,k=keepS.length+keepP.length;
    // Libération partielle d'une réservation non payée : le montant suit le nombre de places gardées.
    const total=Number(r[C.AMOUNT])||0,avant=Number(r[C.COUNT])||(n+k),montant=partiel&&k&&avant?Math.round(total/avant*k*100)/100:total;
    const trace=String(r[C.NOTE]||'')+(invites?' · Remis en vente par ':partiel?' · Places retirées par ':' · DÉSISTEMENT enregistré par ')+who+' le '+dateTxt_(new Date())+' : '+freed+
      (desist?' (remboursement éventuel à faire manuellement)':partiel&&k?' · nouveau montant '+mailDevise_(montant):'');
    if(!k){sh.getRange(line,C.STATUS+1).setValue(STATUS.CANCEL);}
    else{sh.getRange(line,C.SEATS+1).setValue(keepS.join(', '));sh.getRange(line,C.PMRSLOTS+1).setValue(keepP.join(', '));
      sh.getRange(line,C.COUNT+1).setValue(k);sh.getRange(line,C.PMR+1).setValue(keepP.length);
      if(partiel)sh.getRange(line,C.AMOUNT+1).setValue(montant);}
    sh.getRange(line,C.NOTE+1).setValue(cellText_(trace));SpreadsheetApp.flush();log_(ref,invites?'INVITES_REMIS_EN_VENTE':partiel?'LIBERATION_PARTIELLE':'DESISTEMENT',who+' · '+freed);
    const attente=attenteActive_().length?(redistributionActive_()?' Les places seront proposées automatiquement à la liste d’attente.':' Des personnes sont sur la liste d’attente : lancez la redistribution.'):'';
    msg=invites?n+' place(s) remise(s) en vente : '+freed+(k?' · '+k+' place(s) invités conservée(s).':' · réservation invités clôturée.')+attente
      :partiel?ref+' : '+n+' place(s) libérée(s) ('+freed+')'+(k?' · '+k+' place(s) conservée(s), nouveau montant '+mailDevise_(montant)+' (prévenez la personne).':' · réservation annulée.')+attente
      :'Désistement : '+n+' place(s) libérée(s) ('+freed+')'+(k?' · '+k+' place(s) conservée(s) pour '+ref+'.':' · réservation '+ref+' annulée.')+' Remboursement éventuel à faire manuellement'+(String(r[C.MODE])==='STRIPE'?' dans Stripe (Paiements > Rembourser).':'.')+' Aucun e-mail n’est envoyé au spectateur.'+attente;
  }finally{lock.releaseLock();}
  viderCache_();
  return msg;}
/** ADMIN : libère des sièges choisis sur le plan, quelle que soit la réservation qui les occupe.
 * Invités → remise en vente · payée → désistement (remboursement manuel) · virement / sur place → retrait partiel
 * (montant recalculé) ou annulation · paiement en ligne en cours → seulement toutes ses places (Stripe revérifié).
 * Tant que la liste d'attente est active, ces places ne sont proposées qu'aux inscrits. */
function libererSiegesPlan(list){admin_();
  const pick=[...new Set((list||[]).map(x=>String(x).trim().toUpperCase()).filter(Boolean))];
  if(!pick.length)throw Error('Sélectionnez au moins un siège occupé sur le plan.');
  const rows=data_(),parRef={},deja=[];
  pick.forEach(s=>{const r=rows.find(x=>ACTIVE.includes(String(x[C.STATUS]))&&seatList_(x[C.SEATS]).concat(seatList_(x[C.PMRSLOTS])).includes(s));
    if(!r){deja.push(s);return;}(parRef[String(r[C.REF])]=parRef[String(r[C.REF])]||[]).push(s);});
  const ok=[],err=[];
  Object.keys(parRef).forEach(ref=>{try{ok.push(libererSiegesRef_(ref,parRef[ref]));}catch(e){err.push(ref+' : '+e.message);}});
  // Sièges accompagnants PMR sélectionnés et libres après l'opération : remis à disposition du public et de la liste d'attente.
  const acc=new Set(accLabels_()),busy=booked_(data_()),accPick=pick.filter(s=>acc.has(s)&&!busy.seats.has(s));
  if(accPick.length){const f=accForces_();accPick.forEach(s=>f.add(s));props_().setProperty(ACC_FORCE_KEY,[...f].join(','));viderCache_();
    log_('-','ACCOMPAGNANTS_LIBERES',Session.getActiveUser().getEmail()+' · '+accPick.join(', '));
    ok.push('Sièges accompagnants PMR remis à disposition : '+accPick.join(', ')+'.'+(attenteActive_().length?(redistributionActive_()?' Ils seront proposés à la liste d’attente.':' Lancez la redistribution pour les proposer à la liste d’attente.'):''));}
  const dejaLibres=deja.filter(s=>!acc.has(s));
  if(dejaLibres.length)ok.push('Déjà libres : '+dejaLibres.join(', ')+'.');
  return ok.join('\n')+(err.length?'\n⚠️ NON libérées — '+err.join('\n⚠️ '):'');}
/** ADMIN : remet en réserve PMR les sièges accompagnants libérés à la main (ceux encore libres redeviennent violets). */
function reserverAccompagnants(){admin_();const f=accForces_();if(!f.size)return 'Aucun siège accompagnant n’avait été libéré.';
  props_().deleteProperty(ACC_FORCE_KEY);viderCache_();log_('-','ACCOMPAGNANTS_RESERVES',Session.getActiveUser().getEmail()+' · '+[...f].join(', '));
  return 'Sièges accompagnants remis en réserve PMR : '+[...f].join(', ')+' (ceux déjà attribués entre-temps restent attribués).';}
function libererSiegesRef_(ref,labels){
  const r=data_().find(x=>String(x[C.REF])===ref);if(!r)throw Error('réservation introuvable.');
  const st=String(r[C.STATUS]),mode=String(r[C.MODE]),tout=seatList_(r[C.SEATS]).concat(seatList_(r[C.PMRSLOTS])),complet=tout.every(s=>labels.indexOf(s)>=0);
  if(st===STATUS.GUEST)return retirerSieges_(ref,labels,true);
  if(st===STATUS.PAID)return retirerSieges_(ref,labels,false);
  if(complet)return ref+' : '+libererReservation(ref); // revérifie Stripe / SumUp avant de libérer
  if(ONLINE.includes(mode)&&r[C.CHECKOUT])throw Error('paiement en ligne en cours, montant fixé chez '+nomPaiement_(mode)+' : sélectionnez toutes ses places ('+tout.join(', ')+') ou attendez la fin du délai de paiement.');
  return retirerSieges_(ref,labels,'partiel');}
/** Plan de salle dans l'onglet ADMINISTRATION, écrit en un seul bloc (au lieu de ~900 écritures cellule par cellule). */
function rafraichirAdministration_(rows){
  const ss=ss_(),sh=ss.getSheetByName(SFX.ADMIN)||ss.insertSheet(SFX.ADMIN);ensureCols_(sh,23);
  sh.getRange('A4:W40').clearContent().clearFormat();
  rows=rows||data_();const busy=booked_(rows),W=17,guestSet=new Set();let lib=new Set();try{lib=accLiberes_(busy,config_().debut);}catch(e){}
  rows.forEach(r=>{if(String(r[C.STATUS])===STATUS.GUEST)seatList_(r[C.SEATS]).forEach(s=>guestSet.add(s));});
  const letters=[];SEAT_ROWS.forEach(x=>{if(letters.indexOf(x[1])<0)letters.push(x[1]);});
  const vals=[],bgs=[],fcs=[],fws=[];
  letters.forEach(letter=>{const v=new Array(W).fill(''),b=new Array(W).fill('#ffffff'),f=new Array(W).fill('#000000'),w=new Array(W).fill('normal');
    v[0]=letter;b[0]='#a50e2e';f[0]='#ffffff';w[0]='bold';
    SEAT_ROWS.filter(x=>x[1]===letter).forEach(x=>{const col=x[2],acc=isAcc_(x[0])&&!lib.has(x[1]+x[2]);v[col]=x[2];b[col]=guestSet.has(letter+x[2])?'#FDE68A':busy.seats.has(letter+x[2])?'#FCA5A5':acc?'#B69AD0':'#DCFCE7';});
    vals.push(v);bgs.push(b);fcs.push(f);fws.push(w);});
  const grid=sh.getRange(5,1,letters.length,W);grid.setValues(vals).setBackgrounds(bgs).setFontColors(fcs).setFontWeights(fws).setHorizontalAlignment('center');
  sh.getRange('A1').setValue('SFX1 — PLAN DE SALLE · vert = libre · rouge = réservé · jaune = invités · violet = accompagnant PMR libre · bleu = emplacement PMR libre');
  sh.getRange('A27').setValue('PMR1').setBackground(busy.pmr.has('PMR1')?'#FCA5A5':'#BFDBFE');sh.getRange('B27').setValue('PMR2').setBackground(busy.pmr.has('PMR2')?'#FCA5A5':'#BFDBFE');
  sh.getRange('A29').setValue('Accompagnants PMR : J1–J4 et J12–J15 (réservés aux demandes PMR ; remis en vente 72 h avant si aucun PMR, tous 24 h avant).');
  sh.getRange('A30').setValue('Mis à jour le '+dateTxt_(new Date()));
  sh.getRange('A31').setValue('Pour valider un virement ou un paiement sur place : menu Billetterie SFX1 > Ouvrir le panneau de paiements.');
}
function rafraichirPlanAdmin(){admin_();rafraichirAdministration_();notifier_('Plan de salle administratif actualisé.');}
function relancerEmail(ref){admin_();const idx=data_().findIndex(r=>String(r[C.REF])===String(ref));if(idx<0)throw Error('Réservation introuvable');envoyerPaiement_(idx+2);return 'Vérification envoi effectuée.';}


/** Crée / actualise un onglet de synthèse financière. Ne modifie jamais RESERVATIONS. */
function actualiserTableauDeBord(){admin_();const m=tableauDeBord_();notifier_(m);return m;}
function tableauDeBord_(rows){
  var ss=ss_(),name='TABLEAU_DE_BORD';
  var sh=ss.getSheetByName(name)||ss.insertSheet(name);
  sh.clear();
  sh.setHiddenGridlines(true);
  sh.setColumnWidths(1,1,230);
  sh.setColumnWidths(2,3,180);
  sh.setColumnWidths(5,1,360);
  sh.getRange('A1:E2').merge().setValue('SFX1  |  TABLEAU DE BORD BILLETTERIE')
    .setBackground('#A50E2E').setFontColor('#FFFFFF').setFontSize(17).setFontWeight('bold')
    .setVerticalAlignment('middle');
  sh.setRowHeights(1,2,28);
  var titre='';try{var cf=config_();titre=cf.title+' · '+cf.date+' · '+cf.time;}catch(e){titre=SFX.SHOW;}
  sh.getRange('A3:E3').merge().setValue(titre).setFontColor('#6E5A63').setFontSize(11);
  sh.getRange('A5:B5').setValues([['INDICATEURS FINANCIERS','MONTANT / NB']]);
  sh.getRange('A5:B5').setBackground('#402B34').setFontColor('white').setFontWeight('bold');
  var MODES=['STRIPE','SUMUP','VIREMENT','SUR_PLACE'],LABEL={STRIPE:'Stripe',SUMUP:'SumUp',VIREMENT:'Virement',SUR_PLACE:'Sur place'};
  var paidBy={},waitBy={},reviewBy={};MODES.forEach(function(m){paidBy[m]=0;waitBy[m]=0;reviewBy[m]=0;});
  var entries=rows||data_(), totals={paid:0,review:0,expired:0,cancelled:0,guest:0,confirmed:0,waiting:0,pmr:0};
  entries.forEach(function(r){
    var amount=Number(r[C.AMOUNT])||0,number=Number(r[C.COUNT])||0,status=String(r[C.STATUS]),mode=String(r[C.MODE]);
    if(status===STATUS.PAID){totals.paid+=amount;totals.confirmed+=number;if(paidBy.hasOwnProperty(mode))paidBy[mode]+=amount;}
    else if([STATUS.HOLD,STATUS.STRIPE,STATUS.BANK,STATUS.ONSITE].indexOf(status)>=0){if(waitBy.hasOwnProperty(mode))waitBy[mode]+=amount;totals.waiting+=number;}
    else if(status===STATUS.REVIEW){totals.review+=amount;totals.waiting+=number;if(reviewBy.hasOwnProperty(mode))reviewBy[mode]+=amount;}
    else if(status===STATUS.EXPIRED){totals.expired+=amount;}
    else if(status===STATUS.CANCEL){totals.cancelled+=amount;}
    else if(status===STATUS.GUEST){totals.guest+=number;}
    if(ACTIVE.indexOf(status)>=0){totals.pmr+=Number(r[C.PMR])||0;}
  });
  var waitTotal=MODES.reduce(function(t,m){return t+waitBy[m];},0);
  var currencyRows=[
    ['Paiements confirmés (brut)',totals.paid],
    ['Dont Stripe confirmé',paidBy.STRIPE],
    ['Dont SumUp confirmé',paidBy.SUMUP],
    ['Dont virements validés',paidBy.VIREMENT],
    ['Dont paiements sur place validés',paidBy.SUR_PLACE],
    ['En attente Stripe',waitBy.STRIPE],
    ['En attente SumUp',waitBy.SUMUP],
    ['En attente virement',waitBy.VIREMENT],
    ['À payer sur place',waitBy.SUR_PLACE],
    ['À vérifier',totals.review],
    ['Total encore attendu',waitTotal+totals.review],
    ['Annulés / expirés (non encaissés)',totals.cancelled+totals.expired]
  ];
  sh.getRange(6,1,currencyRows.length,2).setValues(currencyRows);
  sh.getRange(6,2,currencyRows.length,1).setNumberFormat('#,##0.00 "€"');
  sh.getRange('A6:B6').setBackground('#ECF7EF').setFontWeight('bold');
  sh.getRange('A15:B16').setBackground('#FFF2E7');
  sh.getRange('A19:B19').setValues([['FRÉQUENTATION','NOMBRE']]).setBackground('#402B34').setFontColor('white').setFontWeight('bold');
  var seatCapacity=SEAT_ROWS.length-ACC_LEFT.length-ACC_RIGHT.length;
  var busyNow=booked_(entries),accLabels=ACC_LEFT.concat(ACC_RIGHT).map(labelById_);
  var normalSeats=Array.from(busyNow.seats).filter(function(x){return accLabels.indexOf(x)<0;}).length;
  var accSeats=Array.from(busyNow.seats).filter(function(x){return accLabels.indexOf(x)>=0;}).length;
  var occupancy=[
    ['Places payées (personnes)',totals.confirmed],
    ['Places en attente / à vérifier / à payer sur place (personnes)',totals.waiting],
    ['Places bloquées pour invités (0 €)',totals.guest],
    ['Sièges standard occupés ou bloqués (sur '+seatCapacity+')',normalSeats],
    ['Sièges standard encore disponibles',seatCapacity-normalSeats],
    ['Sièges accompagnants PMR occupés (sur 8)',accSeats],
    ['Emplacements fauteuil PMR disponibles (sur 2)',2-busyNow.pmr.size],
    ['Total des réservations (toutes lignes)',entries.length]
  ];
  sh.getRange(20,1,occupancy.length,2).setValues(occupancy);
  sh.getRange('E5').setValue('Dernière actualisation').setFontWeight('bold');
  sh.getRange('E6').setValue(new Date()).setNumberFormat('dd/MM/yyyy HH:mm');
  sh.getRange('E8').setValue('Lecture des montants').setFontWeight('bold');
  sh.getRange('E9').setValue('Confirmé = paiement Stripe ou SumUp vérifié, ou virement / paiement sur place validé.');
  sh.getRange('E10').setValue('Montants bruts : ne déduit ni frais Stripe / SumUp ni remboursements.');
  sh.getRange('E11').setValue('À vérifier : montant NON considéré comme encaissé.');
  sh.getRange('E12').setValue('Virement ou paiement sur place validé = contrôle manuel, pas rapprochement bancaire automatisé.');
  sh.getRange('E13').setValue('Places standard : les 8 sièges accompagnants PMR sont comptés à part.');
  sh.getRange('A29:E29').merge().setValue('Suivi par mode de paiement')
    .setBackground('#A50E2E').setFontColor('white').setFontWeight('bold');
  sh.getRange('A30:D30').setValues([['Mode','Confirmé','En attente','À vérifier']]);
  sh.getRange('A30:D30').setBackground('#402B34').setFontColor('white').setFontWeight('bold');
  sh.getRange(31,1,MODES.length,4).setValues(MODES.map(function(m){return [LABEL[m],paidBy[m],waitBy[m],reviewBy[m]];}));
  sh.getRange(31,2,MODES.length,3).setNumberFormat('#,##0.00 "€"');
  sh.getRange('A36:E36').merge().setValue('Les réservations et sièges existants restent inchangés. Pour mettre à jour : menu Billetterie SFX1 > Actualiser le tableau de bord.').setFontColor('#6E5A63');
  sh.setFrozenRows(3);
  return 'Tableau de bord mis à jour : '+totals.paid.toFixed(2)+' € confirmés, '+(waitTotal+totals.review).toFixed(2)+' € en attente, à vérifier ou à payer sur place.';
}

function seatMap_(rows){
  rows=rows||data_();
  const busy=booked_(rows),guest={};let lib=new Set();try{lib=accLiberes_(busy,config_().debut);}catch(e){}
  rows.forEach(r=>{if(String(r[C.STATUS])===STATUS.GUEST)seatList_(r[C.SEATS]).concat(seatList_(r[C.PMRSLOTS])).forEach(s=>{guest[s]={ref:String(r[C.REF]),name:String(r[C.LAST])};});});
  // Réservation qui occupe chaque siège : sert à « Libérer pour la liste d'attente » depuis le plan.
  const owner={};rows.forEach(r=>{const st=String(r[C.STATUS]);if(!ACTIVE.includes(st))return;const o={ref:String(r[C.REF]),who:(String(r[C.FIRST]||'')+' '+String(r[C.LAST]||'')).trim(),status:st};
    seatList_(r[C.SEATS]).concat(seatList_(r[C.PMRSLOTS])).forEach(s=>{owner[s]=o;});});
  const own=l=>owner[l]?{ref:owner[l].ref,who:owner[l].who,status:owner[l].status}:{ref:'',who:'',status:''};
  const byRow={};
  SEAT_ROWS.forEach(x=>{
    const label=x[1]+x[2];
    const reservedForPMR = isAcc_(x[0]) && !lib.has(label);
    const occupied = busy.seats.has(label);
    if(!byRow[x[1]])byRow[x[1]]=[];byRow[x[1]].push({
      id:x[0], row:x[1], number:x[2], label,
      occupied,
      reservedForPMR,
      guest: guest[label]?guest[label].name:'', guestRef: guest[label]?guest[label].ref:'', owner: own(label),
      kind: guest[label] ? 'guest' : occupied ? 'occupied' : (reservedForPMR ? 'pmr_reserved' : 'free')
    });
  });
  return {
    rows:Object.keys(byRow).sort().map(letter=>({letter,seats:byRow[letter].sort((a,b)=>a.number-b.number)})),
    pmr:[
      {label:'PMR1',occupied:busy.pmr.has('PMR1'),guest:guest.PMR1?guest.PMR1.name:'',owner:own('PMR1')},
      {label:'PMR2',occupied:busy.pmr.has('PMR2'),guest:guest.PMR2?guest.PMR2.name:'',owner:own('PMR2')}
    ],
    accompanists:{left:ACC_LEFT.map(labelById_),right:ACC_RIGHT.map(labelById_)},accForces:[...accForces_()],
    updatedAt:Utilities.formatDate(new Date(),'Europe/Brussels','dd/MM/yyyy HH:mm')
  };
}

function getAdminDashboard(){
  admin_();
  const rows=data_();
  let sale=null,pay=null;try{const c=config_();sale=c.sale;pay=modesPublics_(c);}catch(e){}
  return {entries:entriesAdmin_(rows), seatMap:seatMap_(rows), sale, saleOpen:sale==='OUVERT', payModes:pay};
}
/** ÉTAT DE LA VENTE — modifie la ligne « Statut de réservation » de CONFIGURATION.
 * OUVERT : réservations possibles · BIENTOT : « pas encore ouverte » · TERMINE : « vente terminée ».
 * Hors OUVERT, le serveur refuse toute nouvelle réservation. Les réservations existantes,
 * la consultation et les paiements en cours ne sont pas touchés. */
function changerStatutVente(state){admin_();
  if(state===true)state='OUVERT';else if(state===false)state='TERMINE';
  state=String(state||'').toUpperCase();if(['OUVERT','BIENTOT','TERMINE'].indexOf(state)<0)throw Error('État inconnu : '+state);
  const sh=sheet_(SFX.SET),last=Math.max(1,sh.getLastRow()),keys=sh.getRange(1,1,last,1).getValues().map(r=>String(r[0]).trim());
  let line=keys.indexOf('Statut de réservation')+1;
  if(!line){line=last+1;sh.getRange(line,1).setValue('Statut de réservation');}
  if(line>61)throw Error('La ligne « Statut de réservation » doit se trouver dans les 61 premières lignes de CONFIGURATION (actuellement ligne '+line+').');
  sh.getRange(line,2).setValue({OUVERT:'OUVERT',BIENTOT:'PAS ENCORE OUVERT',TERMINE:'TERMINÉ'}[state]);SpreadsheetApp.flush();
  viderCache_();
  log_('-','VENTE_'+state,Session.getActiveUser().getEmail());
  return {OUVERT:'Vente OUVERTE : le public peut réserver.',BIENTOT:'Vente « PAS ENCORE OUVERTE » : le site l’annonce et refuse les réservations.',TERMINE:'Vente TERMINÉE : le site l’annonce et refuse les nouvelles réservations (les réservations existantes sont conservées).'}[state];}
function ouvrirVente(){const m=changerStatutVente('OUVERT');notifier_(m);return m;}
function venteBientot(){const m=changerStatutVente('BIENTOT');notifier_(m);return m;}
function terminerVente(){const m=changerStatutVente('TERMINE');notifier_(m);return m;}
function fermerVente(){return terminerVente();}


function ouvrirAdministration(){
  admin_();
  const html=HtmlService.createHtmlOutputFromFile('AdminPaiements').setTitle('SFX1 · Administration').setWidth(1200).setHeight(760);
  SpreadsheetApp.getUi().showModelessDialog(html,'SFX1 · Administration billetterie');
}

// Fonction appelée depuis Index.html (API publique sans données personnelles).
/* ---------------------------------------------------------------- PLAN PARTAGÉ (lecture seule)
 * Page salleducentre.sfx1.org/plan/#CLÉ : remplissage de la salle en direct pour l'organisateur, SANS aucun nom.
 * La clé (propriété PLAN_PARTAGE_CLE) se crée et se change depuis le menu Billetterie SFX1 ;
 * changer la clé rend l'ancien lien inutilisable. */
const PLAN_URL='https://salleducentre.sfx1.org/plan/#';
function planPartage(v){
  const cle=String(v&&v.cle||'').trim(),bonne=props_().getProperty('PLAN_PARTAGE_CLE');
  if(!bonne||cle.length<20||cle!==bonne)throw Error('Lien de partage invalide ou expiré. Demandez un nouveau lien à l’école.');
  const cache=CacheService.getScriptCache(),key='SFX_PLAN_PARTAGE';
  try{const saved=cache.get(key);if(saved)return JSON.parse(saved);}catch(e){}
  const c=config_(),rows=data_(),busy=booked_(rows),lib=accLiberes_(busy,c.debut),etat={};
  rows.forEach(r=>{const st=String(r[C.STATUS]);if(!ACTIVE.includes(st))return;const k=st===STATUS.PAID?'paye':st===STATUS.GUEST?'invite':'attente';
    seatList_(r[C.SEATS]).concat(seatList_(r[C.PMRSLOTS])).forEach(x=>{etat[x]=k;});});
  const compte={paye:0,attente:0,invite:0,libre:0};
  const rangs=HALL_ROWS.map(L=>({r:L,s:SEAT_ROWS.filter(x=>x[1]===L).map(x=>{const l=L+x[2];let k=etat[l]||(isAcc_(x[0])&&!lib.has(l)?'pmr':'libre');if(k!=='pmr')compte[k]++;return [x[2],k];})}));
  const out={titre:c.title,date:c.date,heure:c.time,vente:c.sale,rangs,pmr:['PMR1','PMR2'].map(x=>[x,etat[x]||'libre']),compte,maj:Utilities.formatDate(new Date(),'Europe/Brussels','dd/MM/yyyy HH:mm')};
  try{cache.put(key,JSON.stringify(out),30);}catch(e){}
  return out;
}
function lienPartagePlan(){admin_();let k=props_().getProperty('PLAN_PARTAGE_CLE');if(!k){k=Utilities.getUuid().replace(/-/g,'')+Utilities.getUuid().replace(/-/g,'').slice(0,8);props_().setProperty('PLAN_PARTAGE_CLE',k);}
  notifier_('Lien du plan de salle en direct (lecture seule, sans aucun nom) :\n\n'+PLAN_URL+k+'\n\nÀ copier et envoyer à l’organisateur. Pour couper l’accès : menu Billetterie SFX1 > Changer le lien de partage du plan.');return PLAN_URL+k;}
function changerLienPartagePlan(){admin_();props_().deleteProperty('PLAN_PARTAGE_CLE');try{CacheService.getScriptCache().remove('SFX_PLAN_PARTAGE');}catch(e){}return lienPartagePlan();}
function getConfig(v){
  // Lien personnel de la liste d'attente : état calculé sans cache pour ce seul code.
  const code=codeAttente_(v&&v.code);if(code)return etatPublic_(code);
  // Mise en cache brève : réduit les lectures Sheets lors de pics de trafic.
  // Une réservation relit toujours les données réelles sous verrou.
  const cache=CacheService.getScriptCache(),key=PUBLIC_CACHE;
  try{const saved=cache.get(key);if(saved)return JSON.parse(saved);}catch(e){}
  const state=etatPublic_();
  try{cache.put(key,JSON.stringify(state),12);}catch(e){}
  return state;
}


/** Teste uniquement la clé Stripe (lecture d'une liste vide ou non). N'effectue aucun paiement. */
function testerConnexionStripe(){
  admin_();
  const key=stripeKey_();
  if(!key){notifier_('Propriété STRIPE_SECRET_KEY manquante : Paramètres du projet > Propriétés du script.');return;}
  const type=/^(sk|rk)_test_/.test(key)?'MODE TEST (aucun argent réel)':/^(sk|rk)_live_/.test(key)?'MODE RÉEL (paiements encaissés)':'type de clé inconnu';
  try{appelStripe_('get','checkout/sessions?limit=1');}
  catch(e){notifier_('Stripe a refusé la connexion : '+e.message+'\nVérifier la clé et, pour une clé restreinte, le droit « Checkout Sessions : écriture ».');return;}
  notifier_('Connexion Stripe réussie — '+type+'.\nAucun paiement n’a été créé.');
}
/** Teste uniquement l'authentification SumUp (anciennes réservations). N'effectue aucun paiement. */
function testerConnexionSumUp() {
  admin_();
  const properties = PropertiesService.getScriptProperties();
  const apiKey = properties.getProperty('SUMUP_API_KEY');
  const merchantCode = properties.getProperty('SUMUP_MERCHANT_CODE');
  if (!apiKey) throw new Error('Propriété SUMUP_API_KEY manquante.');
  if (!merchantCode) throw new Error('Propriété SUMUP_MERCHANT_CODE manquante.');
  const response = UrlFetchApp.fetch('https://api.sumup.com/v0.1/me', {
    method: 'get',
    headers: { Authorization: 'Bearer ' + apiKey },
    muteHttpExceptions: true
  });
  const code = response.getResponseCode();
  if (code !== 200) {
    throw new Error('SumUp a refusé la connexion (HTTP ' + code + '). Vérifier la clé API et les permissions.');
  }
  Logger.log('Connexion SumUp réussie. Le code commerçant est configuré.');
  Logger.log('Aucun paiement n’a été créé.');
}

/** CLASSEUR EXISTANT — à exécuter une fois (relançable sans risque) avec UN SEUL compte administrateur.
 * Ne supprime aucun onglet, ne modifie aucune réservation, n'écrase aucun en-tête existant, ne crée aucun paiement.
 * Ajoute les cases à cocher des moyens de paiement dans CONFIGURATION si elles manquent. */
function installerMiseAJour2027(){
  admin_();
  const ss=ss_(),res=ss.getSheetByName(SFX.SHEET),done=[];
  if(!res)throw Error('Onglet RESERVATIONS introuvable dans ce classeur : arrêt, rien n’a été modifié.');
  const p=props_();if(!p.getProperty('SFX_SHEET_ID')){p.setProperty('SFX_SHEET_ID',ss.getId());done.push('classeur relié au script');}
  const n=SFX.HEADERS.length;if(res.getMaxColumns()<n){ensureCols_(res,n);done.push('colonnes ajoutées à RESERVATIONS');}
  const head=res.getRange(1,1,1,n).getValues()[0],diff=[];
  head.forEach((h,i)=>{if(String(h).trim()==='')res.getRange(1,i+1).setValue(SFX.HEADERS[i]);else if(String(h)!==SFX.HEADERS[i])diff.push((i+1)+' « '+h+' »');});
  if(!ss.getSheetByName(SFX.LOG)){const log=ss.insertSheet(SFX.LOG);log.getRange(1,1,1,4).setValues([['Horodatage','Référence','Action','Détail']]);style_(log,4);done.push('onglet JOURNAL créé');}
  if(!ss.getSheetByName(SFX.SET)){const config=ss.insertSheet(SFX.SET);const defs=configDefaults_();config.getRange(1,1,defs.length,2).setValues(defs);style_(config,2);done.push('onglet CONFIGURATION créé');}
  const wsh=ss.getSheetByName(WAIT_SHEET);if(wsh&&wsh.getMaxColumns()<WAIT_HEADERS.length){attenteSheet_();done.push('colonnes de la redistribution ajoutées à LISTE_ATTENTE');}
  const added=ajouterParametresPaiement_();if(added.length)done.push('moyens de paiement ajoutés dans CONFIGURATION : '+added.join(', '));
  // Déclencheurs : uniquement des fonctions publiques ; l'ancien gestionnaire privé est remplacé.
  ScriptApp.getProjectTriggers().forEach(t=>{if(t.getHandlerFunction()==='rafraichirSuiviDiffere_'){ScriptApp.deleteTrigger(t);done.push('ancien déclencheur rafraichirSuiviDiffere_ remplacé');}});
  ['synchroniserPaiements','rafraichirSuiviAuto'].forEach(name=>{if(!ScriptApp.getProjectTriggers().some(t=>t.getHandlerFunction()===name)){ScriptApp.newTrigger(name).timeBased().everyMinutes(5).create();done.push('déclencheur '+name+' créé');}});
  viderCache_();suivi_();
  const msg='Mise à jour terminée. Réservations existantes conservées ('+Math.max(0,res.getLastRow()-1)+' ligne(s)).\n'+
    (done.length?'Actions : '+done.join(' ; ')+'.':'Aucune modification nécessaire.')+
    (diff.length?'\n⚠️ En-têtes différents NON modifiés (colonnes) : '+diff.join(', ')+'. Vérifier l’ordre des colonnes avant ouverture.':'')+
    '\nLancez ensuite verifierInstallation.';
  notifier_(msg);return msg;
}
/** Anciens noms conservés : même action, sans risque. */
function installerOptimisationFluidite(){return installerMiseAJour2027();}
function installerStripe(){return installerMiseAJour2027();}

/** Rafraîchit TABLEAU_DE_BORD et ADMINISTRATION hors du parcours public (déclencheur 5 min).
 * Publique pour le déclencheur, limitée à un passage toutes les 2 minutes, ne renvoie rien. */
function rafraichirSuiviAuto(){
  try{const c=CacheService.getScriptCache();if(c.get('SFX_SUIVI_RUN'))return;c.put('SFX_SUIVI_RUN','1',120);}catch(e){}
  suivi_();
}
function suivi_(){
  let rows;try{rows=data_();}catch(e){console.error('SUIVI: '+e.message);return;}
  try{tableauDeBord_(rows);}catch(e){console.error('TABLEAU_DE_BORD: '+e.message);}
  try{rafraichirAdministration_(rows);}catch(e){console.error('ADMINISTRATION: '+e.message);}
  try{redistribuer_();}catch(e){console.error('REDISTRIBUTION: '+e.message);}
  try{alerteAttente_(rows);}catch(e){console.error('ATTENTE: '+e.message);}
}
/** Compatibilité avec un ancien déclencheur éventuel. */
function rafraichirSuiviDiffere_(){suivi_();}

/** LECTURE SEULE : contrôle l'installation réelle (classeur, en-têtes, configuration, Stripe, déclencheurs, doublons). */
function verifierInstallation(){
  admin_();const out=[],ok=(b,t)=>out.push((b?'OK   ':'⚠️   ')+t),p=props_();
  ok(!!p.getProperty('SFX_SHEET_ID'),'Propriété SFX_SHEET_ID'+(p.getProperty('SFX_SHEET_ID')?'':' absente : lancer installerMiseAJour2027'));
  let ss;try{ss=ss_();out.push('Classeur : '+ss.getName());}catch(e){ok(false,e.message);const t=out.join('\n');notifier_(t);return t;}
  ok(ss.getSpreadsheetTimeZone()==='Europe/Brussels','Fuseau horaire du classeur : '+ss.getSpreadsheetTimeZone());
  out.push('Paramètres régionaux du classeur : '+ss.getSpreadsheetLocale()+' (fr_BE ou fr_FR conseillé)');
  [SFX.SHEET,SFX.SET,SFX.LOG,SFX.ADMIN,'TABLEAU_DE_BORD'].forEach(n=>ok(!!ss.getSheetByName(n),'Onglet '+n));
  const res=ss.getSheetByName(SFX.SHEET);
  if(res){const n=SFX.HEADERS.length,w=Math.min(n,res.getMaxColumns()),h=res.getRange(1,1,1,w).getValues()[0];
    const diff=SFX.HEADERS.map((x,i)=>String(h[i]==null?'':h[i])===x?null:'col '+(i+1)+' « '+(h[i]||'vide')+' » au lieu de « '+x+' »').filter(Boolean);
    ok(!diff.length,'En-têtes RESERVATIONS'+(diff.length?' : '+diff.join(' ; '):''));
    try{const rows=data_(),count={},seen={},dup=[];
      rows.forEach(r=>{const st=String(r[C.STATUS]||'(vide)');count[st]=(count[st]||0)+1;
        if(ACTIVE.includes(st))seatList_(r[C.SEATS]).concat(seatList_(r[C.PMRSLOTS])).forEach(s=>{if(seen[s])dup.push(s+' ('+seen[s]+' / '+r[C.REF]+')');else seen[s]=r[C.REF];});});
      out.push('Réservations : '+rows.length+' · '+Object.keys(count).map(k=>k+' '+count[k]).join(' · '));
      ok(!dup.length,'Aucun siège attribué deux fois'+(dup.length?' — CONFLITS : '+dup.join(', '):''));
      const oldSumup=rows.filter(r=>r[C.MODE]==='SUMUP'&&[STATUS.HOLD,STATUS.REVIEW].includes(String(r[C.STATUS]))).length;
      if(oldSumup)ok(!!(p.getProperty('SUMUP_API_KEY')&&p.getProperty('SUMUP_MERCHANT_CODE')),oldSumup+' réservation(s) SumUp encore en attente : clés SumUp nécessaires pour les suivre');
    }catch(e){ok(false,'Lecture RESERVATIONS : '+e.message);}
  }
  try{const c=config_();out.push('Configuration lue : '+c.title+' · '+c.date+' · '+c.time+' · '+c.price+' € · vente '+c.sale);
    ok(c.date==='mercredi 6 janvier 2027','Date = mercredi 6 janvier 2027 (sinon : cellule Date ou paramètres régionaux à corriger)');
    ok(c.time==='18h30','Heure = 18h30');ok(c.price===SFX.PRICE,'Prix = '+SFX.PRICE+' €');
    const keys=sheet_(SFX.SET).getRange(1,1,Math.max(1,sheet_(SFX.SET).getLastRow()),1).getValues().map(r=>String(r[0]).trim());
    PAY_ROWS.forEach(r=>ok(keys.indexOf(r[0])>=0,'Ligne « '+r[0]+' » dans CONFIGURATION'+(keys.indexOf(r[0])>=0?' : '+(c.pay[r[1]]?'cochée':'décochée'):' absente : lancer installerMiseAJour2027')));
    ok(Object.keys(c.pay).some(k=>c.pay[k]),'Au moins un moyen de paiement coché');
  }catch(e){ok(false,'Configuration : '+e.message);}
  const sk=p.getProperty('STRIPE_SECRET_KEY')||'';
  ok(!!sk,'STRIPE_SECRET_KEY présente'+(sk?' ('+(/_test_/.test(sk)?'mode TEST':/_live_/.test(sk)?'mode RÉEL':'type inconnu')+', valeur non affichée)':''));
  const trig=ScriptApp.getProjectTriggers().map(t=>t.getHandlerFunction());
  ok(trig.includes('synchroniserPaiements'),'Déclencheur synchroniserPaiements (compte courant)');
  ok(trig.includes('rafraichirSuiviAuto'),'Déclencheur rafraichirSuiviAuto (compte courant)');
  if(trig.includes('rafraichirSuiviDiffere_'))ok(false,'Ancien déclencheur rafraichirSuiviDiffere_ présent : relancer installerMiseAJour2027');
  out.push('NB : seuls les déclencheurs du compte qui exécute ce contrôle sont visibles.');
  try{const st=etatPublic_(),m=st.payModes;ok(true,'getConfig (public) : '+st.remaining+' place(s) standard, '+st.pmrRemaining+' emplacement(s) PMR · Stripe '+(m.STRIPE?'proposé':'non proposé')+' · virement '+(m.VIREMENT?'proposé':'non proposé')+' · sur place '+(m.SUR_PLACE?'proposé':'non proposé'));}catch(e){ok(false,'getConfig : '+e.message);}
  try{const a=attente_(),n=s=>a.filter(x=>x.status===s).length;out.push('Liste d’attente : '+a.length+' inscrit(s) · en attente '+n(WAIT.WAITING)+' · propositions ouvertes '+n(WAIT.OFFER)+' · redistribution '+(redistributionActive_()?'ACTIVE':'en pause / non lancée'));}catch(e){ok(false,'Liste d’attente : '+e.message);}
  const t=out.join('\n');notifier_(t);return t;
}