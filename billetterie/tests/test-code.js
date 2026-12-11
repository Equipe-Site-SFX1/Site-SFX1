// Tests hors Google du script de billetterie (faux tableur, faux Stripe). Usage : node billetterie/tests/test-code.js billetterie/apps-script/Code.gs billetterie/apps-script/API.gs
const fs=require('fs'),vm=require('vm');
const code=fs.readFileSync(process.argv[2],'utf8')+'\n'+fs.readFileSync(process.argv[3],'utf8');
// ---------- faux tableur
function mkSheet(name,rows){return {name,rows,validations:{},
  getLastRow(){return this.rows.length},getMaxColumns(){return 30},insertColumnsAfter(){},
  getRange(r,c,nr,nc){const sh=this;if(typeof r==='string')return dummy;nr=nr||1;nc=nc||1;return {
    getValues(){const out=[];for(let i=0;i<nr;i++){const row=[];for(let j=0;j<nc;j++){const R=sh.rows[r-1+i]||[];row.push(R[c-1+j]===undefined?'':R[c-1+j]);}out.push(row);}return out;},
    getValue(){return this.getValues()[0][0]},
    setValues(v){v.forEach((row,i)=>{sh.rows[r-1+i]=sh.rows[r-1+i]||[];row.forEach((x,j)=>sh.rows[r-1+i][c-1+j]=x);});return this;},
    setValue(x){sh.rows[r-1]=sh.rows[r-1]||[];sh.rows[r-1][c-1]=x;return this;},
    setDataValidation(v){sh.validations[r+','+c]=v;return this;},getDataValidation(){return sh.validations[r+','+c]||null;},
    setNumberFormat(){return this},setBackground(){return this}}},
  appendRow(x){this.rows.push(x)},clear(){},setFrozenRows(){},setColumnWidths(){}};}
const dummy=new Proxy({},{get:()=>()=>dummy});
const HEAD=['Référence','Créée le','Nom','Prénom','E-mail','Téléphone','Nb personnes','Nb PMR','Places fixes','Emplacements PMR','Montant EUR','Mode','Statut','Expiration','Checkout SumUp ID','Checkout SumUp URL','Code transaction','Payé le','E-mail paiement','Dernière vérification','Remarque'];
const sheets={RESERVATIONS:mkSheet('RESERVATIONS',[HEAD]),CONFIGURATION:mkSheet('CONFIGURATION',[['Paramètre','Valeur'],['Spectacle','Conférence de Simon Gronowski'],['Date',"06/01/2027"],['Heure','18h30'],['Lieu','Salle du Centre'],['Prix par personne',8],['Banque','BE09'],['Bénéficiaire','X'],['Sièges fixes',290],['Emplacements fauteuil PMR',2],['Compte SumUp','…'],['Statut de réservation','OUVERT']]),JOURNAL:mkSheet('JOURNAL',[['h']]),ADMINISTRATION:mkSheet('ADMINISTRATION',[])};
const ss={getSheetByName:n=>sheets[n]||null,insertSheet:n=>(sheets[n]=mkSheet(n,[])),getId:()=>'id',getName:()=>'Billetterie',getSpreadsheetTimeZone:()=>'Europe/Brussels',getSpreadsheetLocale:()=>'fr_BE'};
// ---------- faux Stripe
const stripe={sessions:{},calls:[]};let n=0;
function fetchMock(url,opt){stripe.calls.push({url,method:opt.method,payload:opt.payload,headers:opt.headers});
  const m=url.match(/api\.stripe\.com\/v1\/(.*)$/);const path=m[1];let body,code=200;
  if(opt.method==='post'&&path==='checkout/sessions'){const p=Object.fromEntries(opt.payload.split('&').map(kv=>kv.split('=').map(decodeURIComponent)));
    const id='cs_test_'+(++n);body={id,url:'https://checkout.stripe.com/c/pay/'+id,status:'open',payment_status:'unpaid',client_reference_id:p.client_reference_id,currency:'eur',amount_total:Number(p['line_items[0][price_data][unit_amount]'])*Number(p['line_items[0][quantity]']),payment_intent:null,_p:p};stripe.sessions[id]=body;}
  else if(/\/expire$/.test(path)){const id=path.split('/')[2];const s=stripe.sessions[id];if(s.status==='open'){s.status='expired';}body=s;}
  else if(path.startsWith('checkout/sessions/')){body=stripe.sessions[path.split('/')[2]];if(!body){code=404;body={error:{message:'No such session'}};}}
  else if(path.startsWith('checkout/sessions?')){body={data:[]};}
  return {getResponseCode:()=>code,getContentText:()=>JSON.stringify(body)};}
const mails=[],props={STRIPE_SECRET_KEY:'sk_test_123',SFX_SHEET_ID:''};const cache={};
const ctx={console,Logger:{log(){}},
  PropertiesService:{getScriptProperties:()=>({getProperty:k=>props[k]||null,setProperty:(k,v)=>props[k]=v})},
  SpreadsheetApp:{openById:()=>ss,getActiveSpreadsheet:()=>ss,flush(){},getUi(){throw Error('no ui')},newDataValidation:()=>({requireCheckbox(){return this},build(){return {checkbox:true}}})},
  LockService:{getScriptLock:()=>({tryLock:()=>true,releaseLock(){}})},
  CacheService:{getScriptCache:()=>({get:k=>cache[k]||null,put:(k,v)=>cache[k]=v,remove:k=>delete cache[k]})},
  Utilities:{getUuid:()=>require('crypto').randomUUID(),formatDate:(d,tz,f)=>f==='dd/MM/yyyy'?d.toISOString().slice(8,10)+'/'+d.toISOString().slice(5,7)+'/'+d.toISOString().slice(0,4):d.toISOString(),newBlob:()=>({}),base64Decode:()=>[]},
  UrlFetchApp:{fetch:fetchMock},MailApp:{sendEmail:m=>mails.push(m)},Session:{getActiveUser:()=>({getEmail:()=>'anthony.cipolla@sfx1.org'})},
  ScriptApp:{getProjectTriggers:()=>[],newTrigger:()=>({timeBased:()=>({everyMinutes:()=>({create(){}})})}),deleteTrigger(){}},
  ContentService:{createTextOutput:t=>({setMimeType(){return t}}),MimeType:{JSON:'json'}},HtmlService:{}};
vm.createContext(ctx);vm.runInContext(code,ctx);
const run=s=>vm.runInContext(s,ctx);let ok=0,ko=0;
function t(name,f){try{f();ok++;console.log('  OK  ',name);}catch(e){ko++;console.log('  ÉCHEC',name,'→',e.message);}}
function eq(a,b,m){if(JSON.stringify(a)!==JSON.stringify(b))throw Error((m||'')+' attendu '+JSON.stringify(b)+' obtenu '+JSON.stringify(a));}
const api=(fn,...args)=>JSON.parse(ctx.doPost({postData:{contents:JSON.stringify({fn,args})}}));
const row=ref=>sheets.RESERVATIONS.rows.find(r=>r[0]===ref);
const person={first:'Marie',last:'Dupont',email:'marie@example.be',phone:'0470',count:2,pmr:0};

t('getConfig sans lignes de paiement : Stripe seul (défaut)',()=>{const r=api('getConfig');eq(r.ok,true);eq(r.data.payModes,{STRIPE:true,VIREMENT:false,SUR_PLACE:false});});
t('installerMiseAJour2027 ajoute 3 cases',()=>{run('installerMiseAJour2027()');const k=sheets.CONFIGURATION.rows.map(r=>r[0]);['Paiement Stripe (carte, Bancontact)','Paiement par virement (QR code)','Paiement sur place'].forEach(x=>{if(!k.includes(x))throw Error('manque '+x)});eq(Object.keys(sheets.CONFIGURATION.validations).length,3);});
t('relance de l’installateur : pas de doublon',()=>{run('installerMiseAJour2027()');eq(sheets.CONFIGURATION.rows.filter(r=>/^Paiement/.test(r[0])).length,3);});
t('virement refusé quand décoché',()=>{const r=api('reserver',Object.assign({mode:'VIREMENT'},person));eq(r.ok,false);if(!/pas disponible/.test(r.error))throw Error(r.error);eq(sheets.RESERVATIONS.rows.length,1,'aucune ligne');});
t('ancien mode SUMUP refusé',()=>{const r=api('reserver',Object.assign({mode:'SUMUP'},person));eq(r.ok,false);});
t('fonction admin refusée par l’API',()=>{eq(api('listeAdmin').ok,false);eq(api('toString').ok,false);eq(api('constructor').ok,false);});
let ref1;
t('réservation Stripe : session créée, 2 places, 16 €',()=>{const r=api('reserver',Object.assign({mode:'STRIPE'},person));eq(r.ok,true,r.error);ref1=r.data.ref;
  if(!/^https:\/\/checkout\.stripe\.com/.test(r.data.paymentUrl))throw Error('url');const s=Object.values(stripe.sessions)[0];
  eq(s._p.client_reference_id,ref1);eq(s.amount_total,1600);eq(s._p['line_items[0][price_data][currency]'],'eur');
  if(!s._p.success_url.startsWith('https://salleducentre.sfx1.org/reservation/?ref='+ref1+'&paiement=ok'))throw Error(s._p.success_url);
  const exp=Number(s._p.expires_at)-Date.now()/1000;if(exp<44*60||exp>46*60)throw Error('expires_at '+exp);
  const call=stripe.calls.find(c=>c.method==='post');eq(call.headers['Idempotency-Key'],'sfx1-'+ref1);
  const R=row(ref1);eq(R[11],'STRIPE');eq(R[12],'ATTENTE_STRIPE');eq(R[14],s.id);eq(R[8].split(',').length,2);});
t('e-mail de réservation avec lien Stripe',()=>{const m=mails[mails.length-1];if(!/Stripe/.test(m.htmlBody)||!/checkout\.stripe\.com/.test(m.body))throw Error('mail');});
t('getConfig : places décomptées (cache vidé)',()=>{eq(api('getConfig').data.remaining,280);});
t('verifierPaiement avant paiement : toujours en attente',()=>{const r=api('verifierPaiement',{ref:ref1});eq(r.data.status,'ATTENTE_STRIPE');eq(Object.keys(r.data).sort(),['mode','ref','status']);});
t('verifierPaiement après paiement : PAYE + e-mail confirmé',()=>{const s=Object.values(stripe.sessions)[0];s.status='complete';s.payment_status='paid';s.payment_intent='pi_1';
  delete cache['SFX_VERIF_'+ref1];const r=api('verifierPaiement',{ref:ref1});eq(r.data.status,'PAYE');const R=row(ref1);eq(R[16],'pi_1');eq(R[18],'ENVOYE');if(!/confirmées/.test(mails[mails.length-1].subject))throw Error('mail');});
t('montant falsifié chez Stripe : pas validé',()=>{const r=api('reserver',Object.assign({mode:'STRIPE'},person));const s=stripe.sessions[row(r.data.ref)[14]];s.status='complete';s.payment_status='paid';s.amount_total=100;
  const v=api('verifierPaiement',{ref:r.data.ref});if(v.data.status==='PAYE')throw Error('validé à tort');});
let ref3;
t('délai dépassé : session Stripe fermée puis EXPIRE (places libérées)',()=>{const r=api('reserver',Object.assign({mode:'STRIPE'},person));ref3=r.data.ref;const R=row(ref3);R[13]=new Date(Date.now()-60000);
  run('sync_()');eq(row(ref3)[12],'EXPIRE');eq(stripe.sessions[R[14]].status,'expired');if(!stripe.calls.some(c=>/\/expire$/.test(c.url)))throw Error('expire non appelé');});
t('paiement tardif après expiration → A_VERIFIER',()=>{const s=stripe.sessions[row(ref3)[14]];s.status='complete';s.payment_status='paid';s.payment_intent='pi_late';run('sync_()');eq(row(ref3)[12],'A_VERIFIER');if(!/PAIEMENT TARDIF Stripe/.test(row(ref3)[20]))throw Error(row(ref3)[20]);});
t('validation manuelle d’un paiement Stripe tardif',()=>{const m=run(`validerPaiementManuel('${ref3}')`);eq(row(ref3)[12],'PAYE');});
let ref4;
t('cocher « sur place » : proposé et réservable sans délai',()=>{const k=sheets.CONFIGURATION.rows.findIndex(r=>r[0]==='Paiement sur place');sheets.CONFIGURATION.rows[k][1]=true;delete cache.SFX_PUBLIC_STATE_V2;
  eq(api('getConfig').data.payModes.SUR_PLACE,true);const r=api('reserver',Object.assign({mode:'SUR_PLACE'},person));eq(r.ok,true,r.error);ref4=r.data.ref;eq(r.data.deadline,'');eq(row(ref4)[12],'A_PAYER_SUR_PLACE');
  if(!/paiement sur place/.test(mails[mails.length-1].subject))throw Error('sujet');});
t('sur place : jamais expiré par la synchronisation',()=>{run('sync_()');eq(row(ref4)[12],'A_PAYER_SUR_PLACE');});
t('sur place : validé à l’entrée → PAYE + e-mail',()=>{const m=run(`validerPaiementManuel('${ref4}')`);if(!/sur place validé/.test(m))throw Error(m);eq(row(ref4)[12],'PAYE');eq(row(ref4)[18],'ENVOYE');});
t('libération d’une réservation sur place',()=>{const r=api('reserver',Object.assign({mode:'SUR_PLACE'},person));run(`libererReservation('${r.data.ref}')`);eq(row(r.data.ref)[12],'ANNULE');});
t('libération Stripe avant 45 min : refusée',()=>{const r=api('reserver',Object.assign({mode:'STRIPE'},person));let err='';try{run(`libererReservation('${r.data.ref}')`);}catch(e){err=e.message;}if(!/encore possible/.test(err))throw Error(err||'acceptée');});
t('Stripe décoché : plus proposé',()=>{const k=sheets.CONFIGURATION.rows.findIndex(r=>/^Paiement Stripe/.test(r[0]));sheets.CONFIGURATION.rows[k][1]=false;delete cache.SFX_PUBLIC_STATE_V2;eq(api('getConfig').data.payModes.STRIPE,false);eq(api('reserver',Object.assign({mode:'STRIPE'},person)).ok,false);});
t('clé Stripe absente : Stripe non proposé',()=>{const k=sheets.CONFIGURATION.rows.findIndex(r=>/^Paiement Stripe/.test(r[0]));sheets.CONFIGURATION.rows[k][1]=true;delete props.STRIPE_SECRET_KEY;delete cache.SFX_PUBLIC_STATE_V2;eq(api('getConfig').data.payModes.STRIPE,false);props.STRIPE_SECRET_KEY='sk_test_123';});
t('consulterReservation : lien Stripe tant qu’en attente',()=>{delete cache.SFX_PUBLIC_STATE_V2;const r=api('reserver',Object.assign({mode:'STRIPE'},person));const c=api('consulterReservation',{ref:r.data.ref,email:'marie@example.be'});if(!/checkout\.stripe/.test(c.data.paymentUrl))throw Error('url');});
t('verifierInstallation s’exécute',()=>{const out=run('verifierInstallation()');if(!/STRIPE_SECRET_KEY présente \(mode TEST/.test(out))throw Error(out);});
// ---------- placement des sièges
const ALL=()=>run('SEAT_ROWS').map(x=>x[1]+x[2]);const ACCL=run('accLabels_()');
t('placement : salle vide → 4 places côte à côte en C',()=>{const s=run('allocateOrdinary_(4,new Set())').map(x=>x[1]+x[2]);eq(run('estCoteACote_')(s),true);if(s[0][0]!=='C')throw Error(s);});
t('placement : ordre des zones C–J, puis K–L, puis A, B, M–T',()=>{const pris=new Set(ALL().filter(x=>'CDEFGHIJ'.includes(x[0])));let s=run('allocateOrdinary_')(2,pris).map(x=>x[1]+x[2]);if(!'KL'.includes(s[0][0]))throw Error('zone 2 : '+s);
  ALL().filter(x=>'KL'.includes(x[0])).forEach(x=>pris.add(x));s=run('allocateOrdinary_')(2,pris).map(x=>x[1]+x[2]);if(!'ABMNOPQRST'.includes(s[0][0]))throw Error('zone 3 : '+s);});
t('placement : jamais de siège accompagnant PMR avant la remise en vente',()=>{const pris=new Set(ALL().filter(x=>!ACCL.includes(x)&&x!=='T15'));const s=run('allocateOrdinary_')(1,pris).map(x=>x[1]+x[2]);eq(s,['T15']);});
t('placement : devant / derrière quand une rangée ne suffit plus',()=>{const libres=['D1','D2','E1'];const pris=new Set(ALL().filter(x=>!libres.includes(x)));const s=run('allocateOrdinary_')(3,pris).map(x=>x[1]+x[2]).sort();eq(s,['D1','D2','E1']);});
t('remise en vente PMR : 72 h (aucun PMR) puis 24 h',()=>{const d=run("debutSpectacle_('06/01/2027','18h30')"),b={seats:new Set(),pmr:new Set()},L=run('accLiberes_');
  eq([...L(b,d,new Date(d-100*3600e3))],[]);eq([...L(b,d,new Date(d-70*3600e3))],['J1','J2','J3','J4']);
  eq([...L({seats:new Set(),pmr:new Set(['PMR2'])},d,new Date(d-70*3600e3))],[]);eq([...L(b,d,new Date(d-20*3600e3))].length,8);});
t('places non côte à côte : confirmation demandée, rien n’est réservé',()=>{
  const garder=['C1','C2','D1'],avant=sheets.RESERVATIONS.rows.length;
  // Toute la salle prise par des invités sauf C1, C2, D1.
  sheets.RESERVATIONS.rows.push(['SFX-PLEIN000','', 'X','Y','x@y.be','',279,0,ALL().filter(x=>!ACCL.includes(x)&&!garder.includes(x)).join(', '),'',0,'INVITE','INVITE','']);
  const r=api('reserver',Object.assign({},person,{count:3,mode:'STRIPE'}));eq(r.ok,true,r.error);eq(r.data.confirmation,true);
  if(!/C1-C2 et D1/.test(r.data.message))throw Error(r.data.message);eq(sheets.RESERVATIONS.rows.length,avant+1,'aucune réservation créée');
  const r2=api('reserver',Object.assign({},person,{count:3,mode:'STRIPE',accepterSepare:true}));eq(r2.ok,true,r2.error);eq(r2.data.seats.sort(),['C1','C2','D1']);
  sheets.RESERVATIONS.rows=sheets.RESERVATIONS.rows.filter(x=>x[0]!=='SFX-PLEIN000'&&x[0]!==r2.data.ref);delete cache.SFX_PUBLIC_STATE_V2;});
t('plan partagé : clé obligatoire, aucun nom renvoyé',()=>{eq(api('planPartage',{cle:'x'}).ok,false);props.PLAN_PARTAGE_CLE='abcdefabcdefabcdefabcdefabcdef12';
  eq(api('planPartage',{cle:'mauvaisemauvaisemauvaise'}).ok,false);const r=api('planPartage',{cle:'abcdefabcdefabcdefabcdefabcdef12'});eq(r.ok,true,r.error);
  const txt=JSON.stringify(r.data);if(/Dupont|Marie|example\.be/.test(txt))throw Error('donnée personnelle');eq(r.data.rangs.length,20);
  const n=r.data.rangs.reduce((t,x)=>t+x.s.length,0);eq(n,290);if(!(r.data.compte.paye+r.data.compte.attente+r.data.compte.invite+r.data.compte.libre<=290))throw Error('compte');});
const COLMAIL=run('C.MAIL');
t('places invités : confirmation au bloqueur et à l’e-mail invité',()=>{
  const m0=mails.length;const msg=run(`reserverInvites({name:'Invités direction',email:'invite@example.be',seats:['T1','T2'],note:''})`);
  if(!/Confirmation envoyée à : invite@example\.be, anthony\.cipolla@sfx1\.org/.test(msg))throw Error(msg);
  eq(mails.length,m0+2);eq(mails.slice(m0).map(m=>m.to),['invite@example.be','anthony.cipolla@sfx1.org']);
  if(!/T1/.test(mails[m0].htmlBody)||!/Invités direction/.test(mails[m0].htmlBody)||!mails[m0].inlineImages.sfxlogo)throw Error('contenu');
  const row=sheets.RESERVATIONS.rows.find(x=>/T1, T2/.test(x[8]));eq(row[COLMAIL],'ENVOYE');
  // sans e-mail invité : seulement le bloqueur ; même adresse : un seul envoi
  const m1=mails.length;run(`reserverInvites({name:'Presse',email:'',seats:['T3'],note:''})`);eq(mails.length,m1+1);eq(mails[m1].to,'anthony.cipolla@sfx1.org');
  const m2=mails.length;run(`reserverInvites({name:'Moi',email:'Anthony.Cipolla@sfx1.org',seats:['T4'],note:''})`);eq(mails.length,m2+1);
  // échec d'envoi : la réservation reste, la colonne e-mail signale l'erreur
  const orig=ctx.MailApp.sendEmail;ctx.MailApp.sendEmail=()=>{throw Error('quota')};
  try{const msg2=run(`reserverInvites({name:'Erreur',email:'',seats:['T5'],note:''})`);if(!/Aucun e-mail/.test(msg2))throw Error(msg2);
    const r5=sheets.RESERVATIONS.rows.find(x=>x[8]==='T5');if(!/^ERREUR: .*quota/.test(r5[COLMAIL]))throw Error(r5[COLMAIL]);}finally{ctx.MailApp.sendEmail=orig;}
  sheets.RESERVATIONS.rows=sheets.RESERVATIONS.rows.filter(x=>!/^INV-/.test(x[0])||!/^T[1-5]/.test(x[8]));delete cache.SFX_PUBLIC_STATE_V2;});
t('liste d’attente (option B) : inscription, salle bloquée, alerte, lien personnel',()=>{
  delete sheets.LISTE_ATTENTE;delete props.SFX_ATTENTE_LIBRES;delete cache.SFX_PUBLIC_STATE_V2;
  const w={first:'Jean',last:'Martin',email:'jean@example.be',phone:'0471',count:2,pmr:0,consent:true};
  // places encore disponibles : inscription refusée
  eq(api('inscrireAttente',w).ok,false,'inscription avec places libres');
  const garder=['C1','C2'],plein=['SFX-PLEIN001','', 'X','Y','x@y.be','',0,0,ALL().filter(x=>!ACCL.includes(x)&&!garder.includes(x)).join(', '),'',0,'INVITE','INVITE',''];
  sheets.RESERVATIONS.rows.push(plein);delete cache.SFX_PUBLIC_STATE_V2;
  // C1-C2 restent libres : pas de liste ; on les prend avec une réservation normale
  const r0=api('reserver',Object.assign({},person,{email:'p0@example.be',count:2,mode:'SUR_PLACE'}));eq(r0.ok,true,r0.error);delete cache.SFX_PUBLIC_STATE_V2;
  let c=api('getConfig').data;eq(c.remaining,0);eq(c.waitOpen,true,'formulaire liste d’attente');
  eq(api('inscrireAttente',Object.assign({},w,{consent:false})).ok,false,'consentement obligatoire');
  let a=api('inscrireAttente',w);eq(a.ok,true,a.error);eq(a.data.position,1);
  const m0=mails.length;a=api('inscrireAttente',Object.assign({},w,{email:'luc@example.be',first:'Luc',count:1}));eq(a.data.position,2);
  if(!/n° 2/.test(mails[m0].htmlBody))throw Error('mail inscription');
  a=api('inscrireAttente',Object.assign({},w,{email:'JEAN@example.be'}));eq(a.data.deja,true);eq(a.data.position,1);
  eq(sheets.LISTE_ATTENTE.rows.length,3,'2 inscrits + en-tête');
  // alerte : état initial mémorisé sans e-mail
  const m1=mails.length;run('alerteAttente_()');eq(mails.length,m1);
  // désistement : la réservation r0 est annulée → 2 places libres, mais le public voit toujours « Complet »
  const line=sheets.RESERVATIONS.rows.findIndex(x=>x[0]===r0.data.ref);sheets.RESERVATIONS.rows[line][12]='ANNULE';delete cache.SFX_PUBLIC_STATE_V2;
  c=api('getConfig').data;eq(c.remaining,0,'public bloqué');eq(c.pmrRemaining,0);
  const rb=api('reserver',Object.assign({},person,{email:'z@example.be',count:1,mode:'SUR_PLACE'}));eq(rb.ok,false);if(!/liste d’attente/.test(rb.error))throw Error(rb.error);
  run('alerteAttente_()');eq(mails.length,m1+1,'alerte aux administrateurs');if(!/2 place\(s\) libre/.test(mails[m1].htmlBody)||!/anthony\.cipolla/.test(mails[m1].to))throw Error('alerte');
  run('alerteAttente_()');eq(mails.length,m1+1,'pas de doublon d’alerte');
  // lien personnel
  const L=run('listeAttente()');eq(L.libres,2);eq(L.entries.map(x=>x.rank),[1,2]);
  const m2=mails.length;run('envoyerLienAttente(1)');const code=sheets.LISTE_ATTENTE.rows[1][9];
  if(!/^[A-Z0-9]{12}$/.test(code))throw Error('code '+code);if(mails[m2].to!=='jean@example.be'||mails[m2].htmlBody.indexOf('?attente='+code)<0)throw Error('mail lien');
  c=api('getConfig',{code}).data;eq(c.invite.places,2);eq(c.remaining,2);eq(api('getConfig',{code:'AAAAAAAAAAAA'}).data.remaining,0);
  eq(api('reserver',Object.assign({},person,{email:'jean@example.be',count:3,mode:'SUR_PLACE',code})).ok,false,'plus que demandé');
  const r1=api('reserver',Object.assign({},person,{email:'jean@example.be',count:2,mode:'SUR_PLACE',code}));eq(r1.ok,true,r1.error);
  eq(sheets.LISTE_ATTENTE.rows[1][8],'A_RESERVE');eq(sheets.LISTE_ATTENTE.rows[1][11],r1.data.ref);
  eq(api('reserver',Object.assign({},person,{count:1,mode:'SUR_PLACE',code})).ok,false,'lien déjà utilisé');
  // dernier inscrit retiré : la liste est vide, la vente publique reprend normalement
  run('marquerAttente(2,"PLUS_INTERESSE")');delete cache.SFX_PUBLIC_STATE_V2;
  c=api('getConfig').data;eq(c.remaining,0);eq(c.waitCount,0);
  sheets.RESERVATIONS.rows=sheets.RESERVATIONS.rows.filter(x=>x[0]!=='SFX-PLEIN001'&&x[0]!==r0.data.ref&&x[0]!==r1.data.ref);delete sheets.LISTE_ATTENTE;delete cache.SFX_PUBLIC_STATE_V2;
  eq(api('getConfig').data.waitOpen,false);});
t('désistement d’une réservation payée : partiel puis total',()=>{delete cache.SFX_PUBLIC_STATE_V2;
  const r=api('reserver',Object.assign({},person,{email:'d@example.be',count:3,mode:'SUR_PLACE'}));eq(r.ok,true,r.error);const ref=r.data.ref;
  const R=()=>sheets.RESERVATIONS.rows.find(x=>x[0]===ref);R()[12]='ATTENTE_STRIPE';
  let err='';try{run(`desisterReservation('${ref}',[])`);}catch(e){err=e.message;}if(!/paiement en ligne/.test(err))throw Error('paiement en ligne en cours accepté');
  R()[12]='PAYE';const seats=R()[8].split(', ');const before=api('getConfig').data.remaining;
  const m=run(`desisterReservation('${ref}',['${seats[0]}'])`);if(!/1 place\(s\) libérée/.test(m))throw Error(m);
  eq(R()[12],'PAYE');eq(R()[6],2);eq(R()[8],seats.slice(1).join(', '));if(!/DÉSISTEMENT/.test(R()[20]))throw Error('note');
  delete cache.SFX_PUBLIC_STATE_V2;eq(api('getConfig').data.remaining,before+1);
  run(`desisterReservation('${ref}',[])`);eq(R()[12],'ANNULE');delete cache.SFX_PUBLIC_STATE_V2;eq(api('getConfig').data.remaining,before+3);
  if(!sheets.JOURNAL||!sheets.JOURNAL.rows.some(x=>x.indexOf('DESISTEMENT')>=0))console.log('    (journal non vérifié)');});
t('plan admin : accompagnants PMR ouverts/réservés à la main, sièges invités remis en vente',()=>{delete cache.SFX_PUBLIC_STATE_V2;delete props.SFX_ACC_OUVERTS;
  const acc=ACCL.slice(0,2),seat=l=>run('seatMap_()').rows.reduce((a,r)=>a.concat(r.seats),[]).find(x=>x.label===l);
  if(!seat(acc[0]).reservedForPMR)throw Error('accompagnant non réservé au départ');const before=api('getConfig').data.remaining;
  let err='';try{run(`accompagnantsPMR(['C5'],true)`);}catch(e){err=e.message;}if(!/violets/.test(err))throw Error('siège ordinaire accepté');
  run(`accompagnantsPMR(${JSON.stringify(acc)},true)`);eq(seat(acc[0]).reservedForPMR,false);eq(seat(acc[0]).accOpen,true);
  delete cache.SFX_PUBLIC_STATE_V2;eq(api('getConfig').data.remaining,before+2,'ouverts au public');
  run(`accompagnantsPMR(['${acc[1]}'],false)`);eq(seat(acc[1]).reservedForPMR,true);delete cache.SFX_PUBLIC_STATE_V2;eq(api('getConfig').data.remaining,before+1);
  run(`accompagnantsPMR(['${acc[0]}'],false)`);
  run(`reserverInvites({name:'Bloc A',email:'',seats:['R1','R2'],note:''})`);run(`reserverInvites({name:'Bloc B',email:'',seats:['R3'],note:''})`);
  const m=run(`libererSiegesInvites(['R2','R3'])`);if(!/R2/.test(m)||!/R3/.test(m))throw Error(m);
  const gs=sheets.RESERVATIONS.rows.filter(r=>/Bloc/.test(r[2])||/Bloc/.test(r[3]));
  eq(gs.map(r=>r[12]+':'+r[8]).sort().join('|'),['ANNULE:R3','INVITE:R1'].join('|'));
  sheets.RESERVATIONS.rows=sheets.RESERVATIONS.rows.filter(r=>!gs.includes(r));delete cache.SFX_PUBLIC_STATE_V2;});
t('plan admin : sièges rouges libérés (payé, sur place avec montant recalculé, Stripe en cours refusé)',()=>{delete cache.SFX_PUBLIC_STATE_V2;
  const mk=(e,n)=>{const r=api('reserver',Object.assign({},person,{email:e,count:n,mode:'SUR_PLACE'}));eq(r.ok,true,r.error);return r.data.ref;};
  const a=mk('a@example.be',2),b=mk('b@example.be',4),c=mk('c@example.be',1),R=ref=>sheets.RESERVATIONS.rows.find(x=>x[0]===ref);
  R(a)[12]='PAYE';R(c)[12]='ATTENTE_STRIPE';eq(R(b)[10],32);
  const map=run('seatMap_()'),cell=l=>map.rows.reduce((x,r)=>x.concat(r.seats),[]).find(x=>x.label===l);eq(cell(R(b)[8].split(', ')[0]).ref,b);
  const sa=R(a)[8].split(', '),sb=R(b)[8].split(', '),sc=R(c)[8].split(', ');
  const m=run(`libererSieges(${JSON.stringify([sa[0],sb[0],sb[1],sc[0]])})`);if(!/Désistement/.test(m)||!/Non libéré/.test(m))throw Error(m);
  eq(R(a)[12],'PAYE');eq(R(a)[6],1);eq(R(b)[12],'A_PAYER_SUR_PLACE');eq(R(b)[6],2);eq(R(b)[10],16,'montant recalculé');eq(R(c)[12],'ATTENTE_STRIPE');
  sheets.RESERVATIONS.rows=sheets.RESERVATIONS.rows.filter(x=>![a,b,c].includes(x[0]));delete cache.SFX_PUBLIC_STATE_V2;});
console.log(`\n${ok} réussi(s), ${ko} échec(s)`);process.exit(ko?1:0);
