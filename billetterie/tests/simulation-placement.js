// Simulation de ventes complètes : compare le placement de main (old.gs) et le placement actuel.
// Usage : git show main:billetterie/apps-script/Code.gs > old.gs ; node billetterie/tests/simulation-placement.js
const fs=require('fs'),vm=require('vm');
function load(f){const ctx={console};vm.createContext(ctx);vm.runInContext(fs.readFileSync(f,'utf8'),ctx);const R=s=>vm.runInContext(s,ctx);
  return {alloc:R('allocateOrdinary_'),SEAT_ROWS:R('SEAT_ROWS'),acc:new Set(R('ACC_LEFT.concat(ACC_RIGHT)').map(R('labelById_')))};}
const V={ancien:load('old.gs'),nouveau:load(require('path').join(__dirname,'../apps-script/Code.gs'))};
const SZ={};Object.values(V)[0].SEAT_ROWS.forEach(s=>SZ[s[1]]=(SZ[s[1]]||0)+1);const ROWS=Object.keys(SZ);
const pos=l=>+l.slice(1)-(SZ[l[0]]+1)/2;
let seed=1;const rnd=()=>{seed=(seed*1103515245+12345)%2147483648;return seed/2147483648;};
function classe(s){const by={};s.forEach(l=>(by[l[0]]=by[l[0]]||[]).push(l));const rows=Object.keys(by);
  const pieces=[];rows.forEach(R=>{const a=by[R].map(l=>+l.slice(1)).sort((x,y)=>x-y);let i=0;while(i<a.length){let j=i;while(j+1<a.length&&a[j+1]===a[j]+1)j++;pieces.push({R,a:a.slice(i,j+1)});i=j+1;}});
  // personne isolée = morceau d'1 sans voisin du groupe devant/derrière (à ≤1 siège près)
  const seul=pieces.some(p=>p.a.length===1&&s.length>1&&!pieces.some(q=>q!==p&&Math.abs(ROWS.indexOf(q.R)-ROWS.indexOf(p.R))===1&&q.a.some(n=>Math.abs(pos(q.R+n)-pos(p.R+p.a[0]))<=1)));
  const idx=rows.map(R=>ROWS.indexOf(R)),span=Math.max(...idx)-Math.min(...idx);
  if(pieces.length===1)return {c:'ok',seul};
  if(rows.length===2&&span===1&&pieces.length===2)return {c:'devant/derrière',seul};
  if(rows.length===1)return {c:'même rangée, écart',seul};
  return {c:'dispersé',seul};}
const DISTS={
 'Réaliste':[[1,.15],[2,.40],[3,.15],[4,.18],[5,.04],[6,.04],[7,.02],[8,.02]],
 'Familles':[[2,.2],[3,.2],[4,.3],[5,.15],[6,.07],[7,.04],[8,.04]],
 'Duos':[[2,1]],
 'Groupes de 8':[[8,1]],
 'Mélange 1 et 8':[[1,.5],[8,.5]],
};
function tirage(d){let r=rnd(),a=0;for(const [k,p] of d){a+=p;if(r<a)return k;}return d[d.length-1][0];}
for(const [nom,d] of Object.entries(DISTS)){const out={};
  for(const [vn,v] of Object.entries(V)){const st={g:0,cnt:{},seul:0,orph:0,ms:0,firstBad:[]};
    for(let r=0;r<200;r++){seed=1000+r;const res=new Set();let bad=null;
      while(true){const free=282-res.size;if(!free)break;const n=Math.min(free,tirage(d));const t=Date.now();const s=v.alloc(n,res).map(x=>x[1]+x[2]);st.ms=Math.max(st.ms,Date.now()-t);
        s.forEach(x=>{if(res.has(x)||v.acc.has(x))throw Error('ERREUR siège '+x);});
        const k=classe(s);st.g++;st.cnt[k.c]=(st.cnt[k.c]||0)+1;if(k.seul)st.seul++;if(k.c!=='ok'&&bad===null)bad=res.size;s.forEach(x=>res.add(x));}
      st.firstBad.push(bad===null?282:bad);}
    st.firstBad.sort((a,b)=>a-b);out[vn]=st;}
  console.log(`\n== ${nom} (200 ventes)`);
  for(const [vn,st] of Object.entries(out)){const p=k=>((st.cnt[k]||0)/st.g*100).toFixed(1)+'%';
    console.log(`${vn.padEnd(8)} côte à côte ${p('ok')} · devant/derrière ${p('devant/derrière')} · même rangée avec écart ${p('même rangée, écart')} · dispersé ${p('dispersé')} · personne seule: ${st.seul} (${(st.seul/200).toFixed(2)}/vente) · 1er groupe séparé à ~${st.firstBad[100]} places · max ${st.ms} ms`);}
}
