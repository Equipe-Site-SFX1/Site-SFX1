// Tests hors Google de la libération de places et de la redistribution de la liste d'attente (faux tableur, faux Stripe).
// Usage : node billetterie/tests/test-redistribution.js [dossier apps-script]
const fs=require('fs'),vm=require('vm'),crypto=require('crypto');
const DIR=process.argv[2]||require('path').join(__dirname,'..','apps-script');
const mails=[],stripe={},T={now:Date.now()};
function chain(){return new Proxy({}, {get:(o,k)=>k==='then'?undefined:(()=>chain())});}
class Range{constructor(sh,r,c,nr,nc){Object.assign(this,{sh,r,c,nr,nc});}
  getValues(){const o=[];for(let i=0;i<this.nr;i++){const row=[];for(let j=0;j<this.nc;j++){const v=(this.sh.d[this.r-1+i]||[])[this.c-1+j];row.push(v===undefined?'':v);}o.push(row);}return o;}
  getValue(){return this.getValues()[0][0];}
  setValues(v){v.forEach((row,i)=>row.forEach((x,j)=>this.sh.put(this.r+i,this.c+j,x)));return this;}
  setValue(x){for(let i=0;i<this.nr;i++)for(let j=0;j<this.nc;j++)this.sh.put(this.r+i,this.c+j,x);return this;}
  clearContent(){return this.setValue('');}
}
['clearFormat','setBackground','setFontColor','setFontWeight','setWrap','setNumberFormat','setFontSize','setDataValidation','setVerticalAlignment','setHorizontalAlignment','setFontWeights','setFontColors','setBackgrounds','merge','setBorder'].forEach(m=>Range.prototype[m]=function(){return this;});
Range.prototype.getDataValidation=function(){return null;};
class Sheet{constructor(name,cols){this.name=name;this.d=[];this.cols=cols||26;}
  put(r,c,x){if(c>this.cols)throw Error('Hors grille '+this.name+' col '+c);while(this.d.length<r)this.d.push([]);this.d[r-1][c-1]=(typeof x==='string'&&/^'/.test(x))?x.slice(1):x;}
  getRange(a,b,c,d){if(typeof a==='string'){return chain();}if(b+(d||1)-1>this.cols)throw Error('Range hors grille '+this.name+' ('+(b+(d||1)-1)+'>'+this.cols+')');return new Range(this,a,b,c||1,d||1);}
  getLastRow(){for(let i=this.d.length;i>0;i--)if((this.d[i-1]||[]).some(x=>x!==''&&x!==undefined))return i;return 0;}
  getMaxColumns(){return this.cols;}insertColumnsAfter(a,n){this.cols+=n;}
  setFrozenRows(){}setColumnWidths(){}setRowHeights(){}setHiddenGridlines(){}appendRow(r){this.getRange(this.getLastRow()+1,1,1,r.length).setValues([r]);}
  getName(){return this.name;}
}
const ss={sheets:{},getSheetByName(n){return this.sheets[n]||null;},insertSheet(n){return this.sheets[n]=new Sheet(n);},getId(){return 'ID';},getName(){return 'Test';},getSpreadsheetTimeZone(){return 'Europe/Brussels';},getSpreadsheetLocale(){return 'fr_BE';}};
const props={};
function fmt(d,tz,f){const p=Object.fromEntries(new Intl.DateTimeFormat('en-GB',{timeZone:'Europe/Brussels',year:'numeric',month:'2-digit',day:'2-digit',hour:'2-digit',minute:'2-digit',hour12:false}).formatToParts(d).map(x=>[x.type,x.value]));
  if(f==='Z'){const off=(Date.UTC(+p.year,+p.month-1,+p.day,+p.hour%24,+p.minute)-Math.floor(d.getTime()/60000)*60000)/60000;const s=off>=0?'+':'-',a=Math.abs(off);return s+String(Math.floor(a/60)).padStart(2,'0')+String(a%60).padStart(2,'0');}
  return f.replace('yyyy',p.year).replace('MM',p.month).replace('dd',p.day).replace('HH',p.hour).replace('mm',p.minute).replace(/^H$/,String(+p.hour)).replace(/^m$/,String(+p.minute));}
const ctx={console,JSON,Math,Date,Object,Array,String,Number,Set,Map,RegExp,Error,Intl,isNaN,parseInt,encodeURIComponent,
  SpreadsheetApp:{getActiveSpreadsheet:()=>ss,openById:()=>ss,flush(){},getUi(){throw Error('pas d’UI');},newDataValidation:()=>chain()},
  PropertiesService:{getScriptProperties:()=>({getProperty:k=>props[k]==null?null:props[k],setProperty:(k,v)=>{props[k]=String(v);},deleteProperty:k=>{delete props[k];}})},
  LockService:{getScriptLock:()=>({tryLock:()=>true,releaseLock(){}})},
  CacheService:{getScriptCache:()=>({get:()=>null,put(){},remove(){}})},
  MailApp:{sendEmail:o=>mails.push(o)},
  Session:{getActiveUser:()=>({getEmail:()=>'anthony.cipolla@sfx1.org'})},
  Logger:{log(){}},
  Utilities:{getUuid:()=>crypto.randomUUID(),formatDate:fmt,base64Decode:()=>[],newBlob:()=>({})},
  ScriptApp:{getProjectTriggers:()=>[]},
  HtmlService:chain(),ContentService:{createTextOutput:t=>({setMimeType:()=>t}),MimeType:{}},
  UrlFetchApp:{fetch(url,opt){const path=url.replace('https://api.stripe.com/v1/','');let body;
    if(opt.method==='post'&&path==='checkout/sessions'){const q=new URLSearchParams(opt.payload);const id='cs_'+q.get('client_reference_id');
      body=stripe[id]={id,url:'https://checkout.stripe.com/'+id,status:'open',payment_status:'unpaid',client_reference_id:q.get('client_reference_id'),currency:'eur',amount_total:+q.get('line_items[0][quantity]')*+q.get('line_items[0][price_data][unit_amount]'),payment_intent:'pi_'+id};}
    else if(/\/expire$/.test(path)){const id=decodeURIComponent(path.split('/')[2]);stripe[id].status='expired';body=stripe[id];}
    else{const id=decodeURIComponent(path.split('/')[2]);body=stripe[id];}
    return {getResponseCode:()=>200,getContentText:()=>JSON.stringify(body)};}}
};
vm.createContext(ctx);
vm.runInContext(fs.readFileSync(DIR+'/Code.gs','utf8')+'\n'+fs.readFileSync(DIR+'/API.gs','utf8'),ctx,{filename:'Code.gs'});
const h={ctx,ss,Sheet,props,mails,stripe,run:(code)=>vm.runInContext(code,ctx)};

h.ctx.__Sheet=h.Sheet;h.ctx.__ss=h.ss;h.ctx.__props=h.props;h.ctx.__mails=h.mails;h.ctx.__stripe=h.stripe;
h.ctx.__assert=(c,m)=>{if(!c)throw Error('ÉCHEC : '+m);console.log('  ✔ '+m);};
h.props.STRIPE_SECRET_KEY='sk_test_x';
h.run(`{
const mk=(n,c)=>__ss.sheets[n]=new __Sheet(n,c);
const R=mk('RESERVATIONS',21);R.getRange(1,1,1,21).setValues([SFX.HEADERS]);
const CF=mk('CONFIGURATION',2);CF.getRange(1,1,9,2).setValues([['Paramètre','Valeur'],['Spectacle','Conférence de Simon Gronowski'],['Date','06/01/2027'],['Heure','18h30'],['Lieu',SFX.LOCATION],['Prix par personne',8],['Statut de réservation','TERMINÉ'],['Paiement Stripe (carte, Bancontact)','OUI'],['Paiement par virement (QR code)','OUI']]);
mk('JOURNAL',4);
// Ancien onglet LISTE_ATTENTE à 13 colonnes (doit être agrandi automatiquement).
const WS=mk('LISTE_ATTENTE',13);WS.getRange(1,1,1,13).setValues([WAIT_HEADERS.slice(0,13)]);
// Salle pleine : rangée A = invités, B1-B4 = virement en attente, le reste payé ; PMR1/PMR2 payés.
let n=0;const row=(ref,seats,pmr,status,mode,amount,first)=>R.getRange(R.getLastRow()+1,1,1,21).setValues([[ref,new Date(),'Nom'+(++n),first||'P'+n,'p'+n+'@ex.be','',seats.length+pmr.length,pmr.length,seats.join(', '),pmr.join(', '),amount,mode,status,'','','','','','','','']]);
const lab=x=>x[1]+x[2];
HALL_ROWS.forEach(L=>{const s=SEAT_ROWS.filter(x=>x[1]===L&&!isAcc_(x[0])).map(lab);
  if(L==='A')row('INV-AAAAAAAA',s,[],'INVITE','INVITE',0,'Invités');
  else if(L==='B'){row('SFX-VIREMENT',s.slice(0,4),[],'ATTENTE_VIREMENT','VIREMENT',32);row('SFX-BBBBBBBB',s.slice(4),[],'PAYE','STRIPE',8*(s.length-4));}
  else row('SFX-'+L+'0000000',s,[],'PAYE','STRIPE',8*s.length);});
row('SFX-PMRPMRPM',[],['PMR1','PMR2'],'PAYE','STRIPE',16);
const wait=[['Alice',3,0],['Bruno',2,0],['Chloé',4,0],['David',2,1],['Emma',1,0]];
wait.forEach((w,i)=>WS.getRange(i+2,1,1,13).setValues([[i+1,new Date(),'N'+w[0],w[0],w[0].toLowerCase()+'@ex.be','',w[1],w[2],'EN_ATTENTE','','','','']]));

console.log('1. État initial');
const e0=etatPublic_();__assert(e0.remaining===0&&e0.show.open===false,'salle pleine, vente terminée');
try{reserver({first:'Zoé',last:'Public',email:'z@ex.be',count:1,mode:'STRIPE'});__assert(false,'public bloqué');}catch(e){__assert(/terminée/.test(e.message),'public refusé (vente terminée) : '+e.message);}

console.log('2. Libération depuis le plan (A1, A2 invités ; C1-C3 payées ; B1 virement partiel)');
const m=libererSiegesPlan(['A1','A2','C1','C2','C3','B1']);console.log('   '+m.replace(/\\n/g,'\\n   '));
const rows=data_(),find=ref=>rows.find(r=>r[C.REF]===ref);
__assert(!seatList_(find('INV-AAAAAAAA')[C.SEATS]).includes('A1'),'A1 retiré des invités');
__assert(!seatList_(find('SFX-C0000000')[C.SEATS]).some(s=>['C1','C2','C3'].includes(s)),'C1-C3 retirés de la réservation payée');
__assert(find('SFX-VIREMENT')[C.AMOUNT]===24&&find('SFX-VIREMENT')[C.COUNT]===3,'virement : 3 places, montant recalculé 24 €');
let la=listeAttente();__assert(la.libres===6,'6 places libres non proposées');
__assert(etatPublic_().remaining===0,'public toujours « Complet »');

console.log('3. Lancement de la redistribution');
__mails.length=0;console.log('   '+lancerRedistribution());
__assert(WS.getMaxColumns()>=16&&WS.getRange(1,16).getValue()===WAIT_HEADERS[15],'onglet LISTE_ATTENTE agrandi (16 colonnes)');
let W=()=>attente_().reduce((o,x)=>(o[x.first]=x,o),{});let w=W();
__assert(w.Alice.status==='PROPOSITION'&&w.Alice.offer===3,'Alice : 3 places proposées');
__assert(w.Bruno.status==='PROPOSITION'&&w.Bruno.offer===2,'Bruno : 2 places proposées');
__assert(w['Chloé'].status==='PROPOSITION'&&w['Chloé'].offer===1,'Chloé : 1 seule place proposée (4 demandées, il en reste 1)');
__assert(w.David.status==='EN_ATTENTE','David (PMR) passé : aucun emplacement fauteuil libre');
__assert(w.Emma.status==='EN_ATTENTE','Emma attend (plus de places)');
__assert(__mails.filter(x=>/disponible/.test(x.subject)).length===3,'3 e-mails de proposition');
__assert(__mails.some(x=>/bilan/i.test(x.htmlBody)&&/Liste d’attente/.test(x.subject)),'bilan envoyé aux admins');
const mailC=__mails.find(x=>x.to==='chloé@ex.be');__assert(/dernières places/.test(mailC.htmlBody)&&/refus=1/.test(mailC.htmlBody),'e-mail de Chloé : dernières places + lien de refus');
__assert(listeAttente().libres===0,'plus aucune place libre non proposée');
console.log('   2e passage sans changement : '+redistribuer_());

console.log('4. Lien personnel (vente terminée)');
const cfgA=getConfig({code:w.Alice.code});__assert(cfgA.show.open&&cfgA.invite.offre&&cfgA.invite.places===3&&cfgA.payModes.VIREMENT===false,'Alice : lien valable, 3 places, Stripe uniquement');
try{reserver({first:'Alice',last:'Nom',email:'a@ex.be',count:3,mode:'VIREMENT',code:w.Alice.code});__assert(false,'virement refusé');}catch(e){__assert(/en ligne/.test(e.message),'virement refusé : '+e.message);}
try{reserver({first:'Alice',last:'Nom',email:'a@ex.be',count:4,mode:'STRIPE',code:w.Alice.code});__assert(false,'4 places refusées');}catch(e){__assert(/maximum 3/.test(e.message),'4 places refusées');}

console.log('5. Alice refuse → sa place passe à la suite');
__mails.length=0;refuserAttente({code:w.Alice.code});w=W();
__assert(w.Alice.status==='REFUSE','Alice : REFUSE');
__assert(w.Emma.status==='PROPOSITION'&&w.Emma.offer===1,'Emma reçoit 1 place');
__assert(listeAttente().libres===2,'2 places libres restantes (David attend un emplacement PMR)');
__assert(/plus valable|renoncé/.test(getConfig({code:w.Alice.code}).inviteError),'lien d’Alice désactivé');
__assert(refuserAttente({code:w.Alice.code}).deja===true,'second clic sur refus sans effet');

console.log('6. Bruno réserve et paie');
let r1=reserver({first:'Bruno',last:'Nom',email:'bruno@ex.be',count:2,mode:'STRIPE',code:w.Bruno.code});
if(r1.confirmation)r1=reserver({first:'Bruno',last:'Nom',email:'bruno@ex.be',count:2,mode:'STRIPE',code:w.Bruno.code,accepterSepare:true});
__assert(/^SFX-/.test(r1.ref)&&/checkout/.test(r1.paymentUrl),'réservation Stripe créée : '+r1.ref+' places '+r1.seats.join(','));
const r2=reserver({first:'Bruno',last:'Nom',email:'bruno@ex.be',count:2,mode:'STRIPE',code:w.Bruno.code,accepterSepare:true});
__assert(r2.ref===r1.ref,'nouveau clic : même réservation (reprise du paiement)');
__assert(W().Bruno.status==='PROPOSITION','toujours en proposition tant que non payé');
Object.assign(__stripe['cs_'+r1.ref],{status:'complete',payment_status:'paid'});
sync_();redistribuer_();__assert(W().Bruno.status==='A_RESERVE','paiement reçu → A_RESERVE');

console.log('7. Chloé dépasse le délai → place à la suite');
w=W();majAttente_(w['Chloé'].line,{deadline:new Date(Date.now()-60000)});
__assert(/délai/i.test(getConfig({code:w['Chloé'].code}).inviteError),'lien de Chloé expiré');
// une place PMR se libère pour David
libererSiegesPlan(['PMR1']);
__mails.length=0;console.log('   '+redistribuer_());w=W();
__assert(w['Chloé'].status==='DELAI_DEPASSE','Chloé : DELAI_DEPASSE');
__assert(w.David.status==='PROPOSITION'&&w.David.offerPmr===1&&w.David.offer===2,'David : 2 places dont 1 emplacement PMR');
__assert(listeAttente().libres===2,'il reste 2 places (personne en attente)');
__assert(__mails.some(x=>/épuisée/.test(x.subject))===false,'pas encore « épuisée » : propositions ouvertes');

console.log('8. Paiement Stripe abandonné puis délai : places reviennent');
let rd=reserver({first:'David',last:'Nom',email:'david@ex.be',count:2,pmr:1,mode:'STRIPE',code:w.David.code});
__assert(rd.pmr.indexOf('PMR1')>=0,'David : emplacement PMR1 attribué');
majAttente_(w.David.line,{deadline:new Date(Date.now()-60000)});redistribuer_();
__assert(W().David.status==='PROPOSITION','délai dépassé mais paiement en cours : proposition conservée');
__stripe['cs_'+rd.ref].status='expired';sync_();
__mails.length=0;redistribuer_();__assert(W().David.status==='DELAI_DEPASSE','paiement expiré + délai dépassé → DELAI_DEPASSE');
w=W();majAttente_(w.Emma.line,{deadline:new Date(Date.now()-60000)});__mails.length=0;redistribuer_();
__assert(__mails.some(x=>/épuisée/.test(x.subject)),'liste épuisée : e-mail aux admins');

console.log('9. Pause');
pauserRedistribution();marquerAttente(W().Alice.id,'EN_ATTENTE');__assert(redistribuer_()==='','en pause : aucune proposition');
__assert(W().Alice.status==='EN_ATTENTE','Alice remise en attente, rien envoyé');
console.log('10. Contrôle : aucun siège attribué deux fois');
const seen={};let dup=0;data_().forEach(r=>{if(ACTIVE.includes(String(r[C.STATUS])))seatList_(r[C.SEATS]).concat(seatList_(r[C.PMRSLOTS])).forEach(s=>{if(seen[s])dup++;seen[s]=1;});});__assert(dup===0,'aucun doublon');
const plan=seatMap_();__assert(plan.rows[0].seats.find(s=>s.label==='A3').owner.ref==='INV-AAAAAAAA','plan admin : propriétaire des sièges');
console.log('11. Sièges accompagnants PMR (violets)');
const avant=listeAttente().libres;__assert(seatMap_().rows.find(r=>r.letter==='J').seats.find(s=>s.label==='J1').kind==='pmr_reserved','J1 violet (réservé PMR) avant');
console.log('   '+libererSiegesPlan(['J1','J2']).replace(/\\n/g,' | '));
__assert(listeAttente().libres===avant+2,'J1 et J2 comptés dans les places libres (+2)');
__assert(seatMap_().rows.find(r=>r.letter==='J').seats.find(s=>s.label==='J1').kind==='free','J1 devient libre (vert)');
__assert(accLiberes_(booked_(data_()),config_().debut).has('J2'),'J2 attribuable par le placement');
reserverAccompagnants();__assert(listeAttente().libres===avant,'remis en réserve PMR');
console.log('\\nTOUS LES TESTS SONT PASSÉS');
}`);
