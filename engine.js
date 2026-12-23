// Motore di Gnam: puro, senza DOM. Date, scorte a lotti, nutrizione, pianificazione.
(function(g){'use strict';
const node=typeof module!=='undefined'&&module.exports;
const D=node?require('./data.js'):g.GNAM_DATA;
const RECIPES=node?require('./recipes.js'):g.GNAM_RECIPES;
const {ING,PROFILES,PRESETS,SUBS,ALIASES}=D;
const DAYS=7, EPS=1e-6;

/* ---------- date: sempre locali, mai toISOString (in Italia sposterebbe il giorno) ---------- */
const pad=n=>String(n).padStart(2,'0');
const toISO=d=>`${d.getFullYear()}-${pad(d.getMonth()+1)}-${pad(d.getDate())}`;
const fromISO=s=>{const [y,m,d]=s.split('-').map(Number);return new Date(y,m-1,d)};
const today=()=>toISO(new Date());
const utc=s=>{const [y,m,d]=s.split('-').map(Number);return Date.UTC(y,m-1,d)};
const diffDays=(a,b)=>Math.round((utc(b)-utc(a))/864e5);
const addDays=(s,n)=>{const d=fromISO(s);d.setDate(d.getDate()+n);return toISO(d)};
const weekday=s=>(fromISO(s).getDay()+6)%7; // 0 = lunedì

/* ---------- ricerca ingredienti ---------- */
const norm=s=>String(s).toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g,'').replace(/[^a-z0-9 ]/g,' ').replace(/\s+/g,' ').trim();
const LEX=[];
for(const id in ING){LEX.push([norm(ING[id].name),id]);const a=ALIASES[id];if(a)for(const x of a.includes('|')?a.split('|'):a.split(' '))LEX.push([norm(x),id])}
function suggest(q,max=8){const n=norm(q);if(!n)return[];const best={};
  for(const [k,id] of LEX){const s=k===n?0:k.startsWith(n)?1:k.split(' ').some(w=>w.startsWith(n))?2:n.length>2&&k.includes(n)?3:9;if(s<9&&(best[id]===undefined||s<best[id]))best[id]=s}
  return Object.keys(best).sort((a,b)=>best[a]-best[b]||ING[a].name.length-ING[b].name.length).slice(0,max)}
// Solo corrispondenze esatte o un unico candidato: mai indovinare ("latte di mandorla" non è latte).
function resolve(q){const n=norm(q);if(!n)return null;const hit=LEX.find(([k])=>k===n);if(hit)return hit[1];const s=suggest(n);return s.length===1?s[0]:null}

/* ---------- unità ---------- */
const UNITS={g:['g','kg'],ml:['ml','l'],pz:['pz']};
const unitsFor=id=>UNITS[ING[id].unit].concat(ING[id].unit==='pz'?['g']:[]);
function toBase(id,qty,unit){const u=ING[id].unit;if(unit===u)return qty;if((unit==='kg'&&u==='g')||(unit==='l'&&u==='ml'))return qty*1000;if(unit==='g'&&u==='pz')return qty/ING[id].g;return null}

/* ---------- ricette, diete, allergeni ---------- */
const ANIMAL={poultry:1,red_meat:1,fish:1};
function allowed(id,p){const i=ING[id];
  if(p.diet==='vegan'&&(ANIMAL[i.group]||i.group==='egg'||i.group==='dairy'||id==='honey'||id==='chocolate'))return false;
  if(p.diet==='vegetarian'&&ANIMAL[i.group])return false;
  if(p.diet==='pescatarian'&&(i.group==='poultry'||i.group==='red_meat'))return false;
  for(const a of i.al)if(p.avoid.includes(a))return false;
  return !p.dislikes.includes(id)}
// Il titolo segue i sostituti: chi evita il glutine non deve leggere "pasta integrale" o "cous cous".
const TITLE={pasta:[[/$/,' (senza glutine)']],pastawg:[[/ integral[ei]/i,''],[/$/,' (senza glutine)']],bread:[[/\bpane\b/i,'pane senza glutine']],breadwg:[[/\bpane( integrale)?/i,'pane senza glutine']],
  couscous:[[/cous ?cous/i,'quinoa']],bulgur:[[/bulgur/i,'quinoa'],[/tabbouleh/i,'tabbouleh di quinoa']],farro:[[/farro/i,'grano saraceno']],barley:[[/orzotto/i,'riso integrale'],[/\borzo\b/i,'riso integrale']],
  parmesan:[[/, (\S+) e parmigiano/i,' e $1'],[/ e parmigiano/i,'']],feta:[[/feta/i,'tofu']],yogurt:[[/yogurt( greco)?/i,'yogurt di soia']]};
const retitle=(t,ids)=>{for(const id of ids)for(const [a,b] of TITLE[id]||[])t=t.replace(a,b);return t[0].toUpperCase()+t.slice(1)};
function adapt(r,p){
  if(p.ban.includes(r.id))return null;
  let ing=r.ingredients,notes=[];
  const gone=ing.map(([id])=>id).filter(id=>!allowed(id,p));
  if(gone.length){
    const out=[];
    for(const [id,q] of ing){
      if(allowed(id,p)){out.push([id,q]);continue}
      const maps=[];if(p.avoid.includes('g'))maps.push(SUBS.gluten);if(p.avoid.includes('l'))maps.push(SUBS.milk);if(p.diet==='vegan')maps.push(SUBS.vegan);
      let to;for(const m of maps)if(id in m&&(m[id]===null||allowed(m[id],p))){to=m[id];break}
      if(to===undefined)return null;
      if(to===null){notes.push(`senza ${ING[id].name.toLowerCase()}`);continue}
      const tq=ING[to].unit===ING[id].unit||(ING[to].unit!=='pz'&&ING[id].unit!=='pz')?q:q*ING[id].g/ING[to].g;
      const ex=out.find(x=>x[0]===to);if(ex)ex[1]+=tq;else out.push([to,tq]);
      notes.push(`${ING[to].name.toLowerCase()} al posto di ${ING[id].name.toLowerCase()}`)}
    ing=out;
  }
  const o=notes.length?Object.assign({},r,{title:retitle(r.title,gone),ingredients:ing,notes}):r;
  return decorate(o)}
const cache=new WeakMap();
const G=(id,q)=>q*ING[id].g;
function addN(t,id,q,k=1){const f=G(id,q)*k/100,n=ING[id].n;for(const x in n)t[x]+=n[x]*f;const gr=ING[id].group;if(gr==='veg'||gr==='fruit')t.fv+=G(id,q)*k;return t}
const zero=()=>({kcal:0,p:0,f:0,c:0,fiber:0,sat:0,na:0,ca:0,fe:0,k:0,o3:0,fv:0});
const MAINS={poultry:'poultry',red_meat:'red_meat',fish:'fish',egg:'egg',plant_protein:'plant_protein',legume:'legume',dairy:'dairy'};
function decorate(r){let c=cache.get(r);if(c)return c;
  const n=zero(),by={},grams={};
  for(const [id,q] of r.ingredients){addN(n,id,q);const gr=ING[id].group;grams[gr]=(grams[gr]||0)+G(id,q);if(MAINS[gr])by[gr]=(by[gr]||0)+ING[id].n.p*G(id,q)/100}
  let main='veg',mp=5;for(const k in by)if(by[k]>mp){mp=by[k];main=k}
  // carne o pesce presenti in quantità vera definiscono il piatto anche se i legumi hanno più proteine
  for(const k of ['fish','poultry','red_meat'])if((grams[k]||0)>=70)main=k;
  const base=(r.ingredients.find(([id])=>ING[id].group==='cereal'||ING[id].group==='starch')||['none'])[0];
  const tags=r.tags.slice();if(r.min<=25&&!tags.includes('quick'))tags.push('quick');if(n.p/n.kcal*400>=22&&n.p>=30)tags.push('highprotein');
  c=Object.assign({},r,{n,main,base:base.replace(/wg$|gf$/,''),grams,tags,legume:(grams.legume||0)>=80,fish:(grams.fish||0)>=70});
  cache.set(r,c);return c}
const pools=new Map();
function pool(p){const key=JSON.stringify([p.diet,p.avoid,p.dislikes,p.ban]);let x=pools.get(key);if(!x){x=RECIPES.map(r=>adapt(r,p)).filter(Boolean);if(pools.size>20)pools.clear();pools.set(key,x)}return x}
const recipe=(id,p)=>pool(p).find(r=>r.id===id)||decorate(RECIPES.find(r=>r.id===id));

/* ---------- preferenze ---------- */
const DEFAULTS={people:1,profile:'balance',pal:null,sex:'f',age:35,weight:65,height:168,personal:false,difficulty:3,maxMin:0,diet:'omnivore',avoid:[],dislikes:[],ban:[],fav:[],breakfast:false,freezer:true,out:{},start:null,staples:false};
const num=(v,lo,hi,d)=>{v=Number(v);return Number.isFinite(v)&&v>0?Math.min(hi,Math.max(lo,v)):d};
function prefs(p){const o=Object.assign({},DEFAULTS,p);
  o.people=Math.round(num(o.people,1,8,1));o.age=num(o.age,18,100,35);o.weight=num(o.weight,35,250,65);o.height=num(o.height,130,220,168);
  if(!PROFILES[o.profile])o.profile='balance';if(!D.DIETS[o.diet])o.diet='omnivore';
  for(const k of ['avoid','dislikes','ban','fav'])o[k]=Array.isArray(o[k])?o[k]:[];
  o.out=o.out&&typeof o.out==='object'?o.out:{};
  o.difficulty=Number(o.difficulty)||3;o.maxMin=Number(o.maxMin)||0;return o}
const SLOTS=['b','l','d'], SLOT_NAME={b:'Colazione',l:'Pranzo',d:'Cena'};
const isOut=(p,wd,slot)=>!!p.out[wd+slot];

/* ---------- fabbisogni ---------- */
function targets(p0){const p=prefs(p0),pr=PROFILES[p.profile],notes=[];
  // senza dati personali: adulto di riferimento, media tra i due sessi
  const reeOf=(s,w,h,a)=>10*w+6.25*h-5*a+(s==='m'?5:-161);
  const W=p.personal?p.weight:66,H=p.personal?p.height:169,A=p.personal?p.age:(p.profile==='senior'?70:40);
  const ree=p.personal?reeOf(p.sex,W,H,A):(reeOf('m',W,H,A)+reeOf('f',W,H,A))/2;
  const pal=Number(p.pal)||pr.pal,tdee=ree*pal,bmi=W/(H/100)**2;
  let kcal=tdee+(pr.delta||0);
  if(pr.delta<0){
    if(!p.personal){kcal=tdee;notes.push('Per applicare il deficit servono i tuoi dati: attiva «Usa i miei dati».')}
    else if(bmi<25){kcal=tdee;notes.push(`BMI ${bmi.toFixed(1)}: sotto 25 il deficit non è indicato dalle linee guida, quindi uso il mantenimento.`)}
    else{const floor=Math.max(p.sex==='m'?1500:1200,ree);if(kcal<floor){kcal=floor;notes.push('Deficit ridotto: non scendo sotto il metabolismo a riposo e le soglie minime.')}}
  }
  if(kcal>3000)notes.push(`A ${Math.round(kcal/50)*50} kcal al giorno pane, legumi e formaggi portano sale anche senza aggiungerne: è facile superare i 5 g. Il numero reale è nel dettaglio di ogni giorno.`);
  if(p.personal&&bmi<18.5)notes.push('BMI sotto 18,5: parlane con un medico prima di seguire un piano.');
  // con BMI alto le proteine per kg si riferiscono al peso a BMI 25, per non gonfiarle
  const refW=Math.min(W,25*(H/100)**2);
  let perKg=pr.prot;if(p.personal&&p.age>=65&&perKg<1){perKg=1;notes.push('Dopo i 65 anni porto le proteine ad almeno 1,0 g/kg.')}
  const prot=Math.max(perKg*refW,kcal*.12/4);
  let carbLo=pr.carb[0]*kcal/400;if(pr.carbKg)carbLo=Math.max(carbLo,Math.min(pr.carbKg*W,kcal*.62/4));
  const female=p.personal?p.sex==='f':true;
  return {kcal:Math.round(kcal),ree:Math.round(ree),pal,bmi,prot,carb:[carbLo,Math.max(carbLo*1.1,pr.carb[1]*kcal/400)],fat:pr.fat.map(x=>x*kcal/900),sat:pr.sat*kcal/900,
    fiber:pr.fiber,salt:pr.salt,fv:400,iron:pr.iron||(female&&(!p.personal||p.age<51)?16:11),calcium:pr.calcium||950,k:3500,o3:250,notes}}
function shares(p){const pr=PROFILES[p.profile],d=pr.dinner||.35;return {b:.22,l:.75-d,d}}

/* ---------- porzioni ---------- */
const FRUIT={apple:1,orange:1,banana:1,pear:1,kiwi:2,clementine:2,peach:1,strawberry:150,berries:125,grapes:150};
const FRUITS=Object.keys(FRUIT);
function portion(r,slot,p,t){const share=shares(p)[slot],target=t.kcal*share-(slot==='b'?0:75);
  return Math.round(Math.min(2.1,Math.max(.65,target/r.n.kcal))*20)/20}
const FIXED=new Set(['salt','garlic','ginger','blackpepper','chili','curry','turmeric','cumin','paprika','cinnamon','oregano','basil','rosemary','thyme','parsley','capers']);
// quantità totali per tutte le persone; i pezzi sono arrotondati a ciò che si può davvero usare
function amounts(r,mult,p){const sf=PROFILES[p.profile].saltF;return r.ingredients.map(([id,q])=>{
    let v=q*p.people*(FIXED.has(id)?1:id==='salt'?Math.min(1,mult)*sf:id==='soysauce'?Math.min(1,mult):mult);
    if(ING[id].unit==='pz')v=id==='eggs'?Math.max(1,Math.round(v)):Math.max(.5,Math.round(v*2)/2);
    else v=v>=20?Math.round(v/5)*5:Math.max(.5,Math.round(v*2)/2);
    return [id,v]})}
function nutrition(list,people=1){const t=zero();for(const [id,q] of list)addN(t,id,q,1/people);return t}
const renderStep=(s,k)=>s.replace(/\{(\d+)\}/g,(_,n)=>Math.max(10,Math.round(n*k/10)*10));

// "Preferibilmente entro" indica qualità, non sicurezza: per secco e scatolame chiuso concedo 30 giorni, con avviso.
const GRACE=30;
function dateState(it){const d=diffDays(today(),it.expiry),i=ING[it.id],soft=i.best&&i.shelf>=60&&!it.opened;return {days:d,past:d<0&&soft&&d>=-GRACE,expired:d<0&&!(soft&&d>=-GRACE)}}

/* ---------- scorte a lotti (prima ciò che scade prima) ----------
   lotto: {uid,id,exp,end,q,openQ,openExp,fz,frozen}
   exp = ultimo giorno utilizzabile (indice dal primo giorno), end = ultimo giorno se congelato in tempo. */
function makeStock(items,start,p){const s={};
  for(const it of items){const i=ING[it.id];if(!i||!(it.qty>EPS))continue;
    const now=diffDays(start,today()),grace=dateState(it).past?GRACE:0,exp=diffDays(start,it.expiry)+grace;
    const okToday=exp>=now;
    const canFz=!it.frozen&&p.freezer&&i.freeze>0&&okToday&&!it.opened;
    const L={uid:it.uid,id:it.id,exp,end:canFz?exp+i.freeze:exp,q:it.qty,openQ:0,openExp:-1,frozen:!!it.frozen,pack:i.open?i.pack:0,open:it.frozen?1:i.open,fz:canFz};
    if(it.opened){L.openQ=it.qty;L.q=0;L.openExp=i.open?Math.min(exp,diffDays(start,it.opened)+i.open):exp}
    (s[it.id]=s[it.id]||[]).push(L)}
  for(const k in s)s[k].sort((a,b)=>a.exp-b.exp);return s}
const cloneStock=s=>{const o={};for(const k in s)o[k]=s[k].map(l=>Object.assign({},l));return o};
const openOk=(l,d)=>l.openQ>EPS&&l.openExp>=d;
function usable(l,d){let q=0;if(openOk(l,d))q+=l.openQ;if(l.exp>=d||(l.fz&&l.end>=d))q+=l.q;return q}
function available(s,id,d){let q=0;for(const l of s[id]||[])q+=usable(l,d);return q}
// preleva; ritorna i movimenti [{uid,q,frozen}]
function take(s,id,need,d){const out=[],L=s[id]||[];
  const mv=(l,q,fr)=>{out.push({uid:l.uid,id,q,frozen:fr});need-=q};
  for(const l of L.filter(l=>openOk(l,d)).sort((a,b)=>a.openExp-b.openExp)){if(need<EPS)break;const q=Math.min(need,l.openQ);l.openQ-=q;mv(l,q,l.frozen)}
  for(const l of L){if(need<EPS)break;if(l.q<EPS)continue;const fresh=l.exp>=d;if(!fresh&&!(l.fz&&l.end>=d))continue;
    const q=Math.min(need,l.q);l.q-=q;
    if(!fresh)l.thaw=1;
    if(fresh&&l.pack){const taken=Math.ceil(q/l.pack-EPS)*l.pack;const rest=Math.min(l.q,taken-q);if(rest>EPS){l.q-=rest;if(l.openExp<d){l.lost=(l.lost||0)+l.openQ;l.openQ=0}l.openQ+=rest;l.openExp=l.frozen?d+1:Math.min(l.exp,d+l.open)}}
    mv(l,q,l.frozen||!fresh)}
  return out}
const buyQty=(id,need)=>{const k=ING[id].pack;return Math.max(1,Math.ceil(need/k-EPS))*k};
function buyLot(s,id,q,uid,p){const i=ING[id],fz=p.freezer&&i.freeze>0&&!i.frozen;const x=i.shelf+(p._b||0);(s[id]=s[id]||[]).push({uid,id,exp:x,end:fz?x+i.freeze:x,q,openQ:0,openExp:-1,frozen:i.frozen,pack:i.open?i.pack:0,open:i.open,fz,bought:1});s[id].sort((a,b)=>a.exp-b.exp)}
const reach=(id,p)=>ING[id].shelf+(p._b||0)+(p.freezer&&!ING[id].frozen?ING[id].freeze:0);

/* ---------- punteggio della giornata ---------- */
const band=(v,lo,hi,soft)=>v<lo?Math.max(0,1-(lo-v)/(lo*soft)):v>hi?Math.max(0,1-(v-hi)/(hi*soft)):1;
const LABEL={kcal:'Energia',prot:'Proteine',carb:'Carboidrati',fat:'Grassi',sat:'Grassi saturi',fiber:'Fibra',salt:'Sale',fv:'Frutta e verdura',iron:'Ferro',calcium:'Calcio'};
const salt=n=>n.na*2.5/1000;
// share = quota della giornata coperta dai pasti a casa; gli obiettivi sono riproporzionati
function scoreDay(n,share,p,t){const w=PROFILES[p.profile].w,s=share,e=n.kcal||1;
  const parts={kcal:band(n.kcal,t.kcal*s*.9,t.kcal*s*1.1,.5),prot:band(n.p,t.prot*s,Math.max(t.prot*s*1.8,n.kcal*.3/4),.6),
    carb:band(n.c*400/e,t.carb[0]*400/t.kcal,t.carb[1]*400/t.kcal,.5),fat:band(n.f*900/e,t.fat[0]*900/t.kcal,t.fat[1]*900/t.kcal,.5),
    sat:band(n.sat*900/e,0,t.sat*900/t.kcal,.8),fiber:band(n.fiber,t.fiber*s,1e9,.7),salt:band(salt(n),0,t.salt*s,.8),fv:band(n.fv,t.fv*s,1e9,.8),
    iron:band(n.fe,t.iron*s,1e9,.8),calcium:band(n.ca,t.calcium*s,1e9,.8)};
  let a=0,b=0;for(const k in w){a+=w[k]*parts[k];b+=w[k]}
  return {score:Math.round(100*a/b),parts}}
const dayTargetShare=(slots,p)=>{const sh=shares(p);return slots.reduce((x,s)=>x+sh[s],0)};

/* ---------- generatore casuale ripetibile ---------- */
function rng(seed){let a=seed>>>0||1;return()=>{a=a+0x6D2B79F5|0;let t=Math.imul(a^a>>>15,1|a);t=t+Math.imul(t^t>>>7,61|t)^t;return((t^t>>>14)>>>0)/4294967296}}

/* ---------- pianificazione ----------
   opts: {items, prefs, preset?, buy, seed, keep:[{day,slot,rid,mult,fruit,lock,done}], tries} */
function slotList(p){const out=[];for(let d=0;d<DAYS;d++){const wd=weekday(addDays(p.start,d));for(const s of SLOTS){if(s==='b'&&!p.breakfast)continue;out.push({day:d,slot:s,wd,out:isOut(p,wd,s)})}}return out}
const boostOf=(r,b)=>{let x=0;for(const k in b){if(k[0]==='#'){if(r.tags.includes(k.slice(1)))x+=b[k]}else if(r.ingredients.some(([id])=>id===k))x+=b[k];else if(r.main===k||(k==='legume'&&r.legume)||(k==='veg'&&(r.grams.veg||0)>=250)||(k==='cereal'&&(r.grams.cereal||0)>=80)||(k==='starch'&&r.grams.starch))x+=b[k]}return x};
const weekLimits=(p,ps)=>({fish:ps.fish||2,legume:p.diet==='vegan'||p.diet==='vegetarian'?6:4,red_meat:2,egg:p.diet==='vegetarian'?4:3,poultry:3,plant_protein:p.diet==='vegan'?6:3,dairy:3,veg:3});

function build(o,ctx,rand,noise){const {p,t,ps,pr,slots,recipes,month}=ctx;
  const stock=cloneStock(ctx.stock),meals=[],buys={},used={},mains={},bases={},plants=new Set();let uid=0,cost=0,wastePen=0;
  const lim=weekLimits(p,ps),sh=shares(p);let dayN=zero(),dayShare=0,o3=0,curDay=-1,lastMain=null,lastBase=null,lastSauce=false,total=0,dayScores=[];
  const closeDay=()=>{if(dayShare){dayScores.push(scoreDay(dayN,dayShare,p,t).score)}};
  const reserved=ctx.reserved;
  for(const sl of slots){
    if(sl.day!==curDay){closeDay();curDay=sl.day;dayN=zero();dayShare=0}
    if(sl.out||sl.past)continue;
    const kept=ctx.keep[sl.day+sl.slot];
    let best=null;
    const cands=kept?[recipe(kept.rid,p)]:recipes[sl.slot==='b'?'breakfast':'main'];
    if(!kept)for(const r of cands){
      const cnt=used[r.id]||0;if(cnt>=(sl.slot==='b'?3:1)||(reserved[r.id]&&sl.slot!=='b'))continue;
      const {mult,am,n,stat}=ctx.memo(r,sl.slot);
      let ok=true,buyCost=0,left=0,urg=0;
      for(const [id,q] of am){if(p.staples&&ING[id].staple)continue;
        const L=stock[id];let av=0;
        if(L)for(const l of L){const u=usable(l,sl.day);if(!u)continue;av+=u;
          const until=openOk(l,sl.day)?l.openExp:l.exp;const room=until-sl.day;
          if(room>=0&&room<9&&!l.frozen){const worth=Math.min(4,q*ING[id].price);urg+=(4+worth*2)*Math.min(1,q/u)/(room+1)*(openOk(l,sl.day)?1.4:1)}}
        if(av+EPS<q){if(!o.buy){ok=false;break}
          if(reach(id,p)<sl.day){ok=false;break}
          const need=q-av,b=buyQty(id,need);buyCost+=b*ING[id].price*(ING[id].staple?.3:1);
          if(ING[id].shelf<30||ING[id].open)left+=(b-need)*ING[id].price;
          if(ING[id].shelf+(p._b||0)<sl.day)left+=.4} // da congelare: possibile, ma meglio usarlo fresco
      }
      if(!ok)continue;
      const mm=mains[r.main]||0;
      const tot={};for(const k in n)tot[k]=n[k]+dayN[k];
      let s=scoreDay(tot,dayShare+sh[sl.slot],p,t).score*.55;
      s+=urg*(ps.waste||1.6)-buyCost/p.people*(ps.cost??1)*2.2-left/p.people*2.5*(ps.waste||1);
      s+=stat;
      if(sl.slot!=='b'){
        if(r.main===lastMain)s-=10;if(r.base!=='none'){if(r.base===lastBase)s-=16;s-=Math.max(0,(bases[r.base]||0)-2)*7}if(lastSauce&&r.ingredients.some(([id])=>id==='passata'))s-=6;
        if(mm>=lim[r.main])s-=(mm-lim[r.main]+1)*(r.main==='red_meat'?60:18);
        if(r.fish&&(mains.fish||0)<2)s+=7;if(r.legume&&(mains._leg||0)<3)s+=5;
      }else s-=cnt*7;
      let fresh=0;for(const [id] of r.ingredients){const gr=ING[id].group;if((gr==='veg'||gr==='legume'||gr==='cereal')&&!plants.has(id))fresh++;}
      s+=Math.min(4,fresh)*1.1*(pr.variety||1);
      if(p.fav.includes(r.id))s+=9;
      s+=(rand()-.5)*noise;
      if(!best||s>best.s)best={s,r,mult,am}
    }
    else {const r=cands[0],mult=kept.mult||portion(r,sl.slot,p,t);best={s:0,r,mult,am:amounts(r,mult,p)}}
    if(!best){meals.push({day:sl.day,slot:sl.slot,rid:null});continue}
    const {r,mult,am}=best,m={day:sl.day,slot:sl.slot,rid:r.id,mult};
    if(kept){if(kept.lock)m.lock=true;if(kept.done){m.done=true;m.used=kept.used}}
    const need=am.slice();
    // un frutto con pranzo e cena
    if(sl.slot!=='b'){
      let f=kept&&kept.fruit&&allowed(kept.fruit,p)?kept.fruit:null;
      if(!f&&!(kept&&kept.done)){let bs=-1e9;for(const id of FRUITS){if(!allowed(id,p))continue;const q=FRUIT[id]*p.people,av=available(stock,id,sl.day);if(av+EPS<q&&(!o.buy||reach(id,p)<sl.day||ING[id].shelf+(p._b||0)<sl.day))continue;
          let s=rand()*4;if(av+EPS>=q){const e=Math.min(...stock[id].filter(l=>usable(l,sl.day)).map(l=>l.exp));s+=20/(Math.max(0,e-sl.day)+1)+4}else s-=buyQty(id,q-av)*ING[id].price/p.people*2*(.4+(ps.cost??1));
          if(ING[id].seas)s+=ING[id].seas.includes(month)?3:-9;s-=(used['_'+id]||0)*2.5;if(s>bs){bs=s;f=id}}}
      if(f){m.fruit=f;used['_'+f]=(used['_'+f]||0)+1;need.push([f,FRUIT[f]*p.people])}
    }
    if(!m.done)for(const [id,q] of need){if(p.staples&&ING[id].staple)continue;
      const av=available(stock,id,sl.day);
      if(av+EPS<q&&o.buy&&reach(id,p)>=sl.day){const b=buyQty(id,q-av);buys[id]=(buys[id]||0)+b;cost+=b*ING[id].price;buyLot(stock,id,b,'buy'+(uid++),p)}
      if(available(stock,id,sl.day)+EPS<q)m.missing=true;
      take(stock,id,q,sl.day)}
    const n=nutrition(need,p.people);for(const k in n)dayN[k]+=n[k];o3+=n.o3;dayShare+=sh[sl.slot];
    used[r.id]=(used[r.id]||0)+1;
    if(sl.slot!=='b'){mains[r.main]=(mains[r.main]||0)+1;if(r.legume)mains._leg=(mains._leg||0)+1;lastMain=r.main;lastBase=r.base;bases[r.base]=(bases[r.base]||0)+1;lastSauce=r.ingredients.some(([id])=>id==='passata')}
    for(const [id] of r.ingredients)plants.add(id);total+=best.s;meals.push(m)
  }
  closeDay();
  for(const id in stock)for(const l of stock[id]){const e=l.openQ>EPS?l.openExp:99;if(e<DAYS)wastePen+=l.openQ*ING[id].price;if(l.exp<DAYS+1&&!l.frozen)wastePen+=l.q*ING[id].price*(l.fz?.3:1)}
  const filled=meals.filter(m=>m.rid).length,avg=dayScores.length?dayScores.reduce((a,b)=>a+b,0)/dayScores.length:0,min=dayScores.length?Math.min(...dayScores):0;
  const value=filled*1000+avg*3+min+total/Math.max(1,filled)*.6-wastePen/p.people*6*(ps.waste||1)-cost/p.people*(ps.cost??1)*2
    +Math.min(1,o3/(250*Math.max(1,dayScores.length)*.75))*10+Math.min(2,mains.fish||0)*6+Math.min(3,mains._leg||0)*5-Math.max(0,(mains.red_meat||0)-2)*60;
  return {meals,buys,value}}

// una spesa vegetariana o vegana restringe la dieta, non la allarga mai
function effective(p0,preset){const p=prefs(p0),ps=PRESETS[preset];if(ps&&ps.diet){const rank=['omnivore','pescatarian','vegetarian','vegan'];if(rank.indexOf(ps.diet)>rank.indexOf(p.diet))p.diet=ps.diet}return p}
function plan(o){const p=effective(o.prefs,o.preset);p.start=p.start||today();
  const ps=Object.assign({cost:1},PRESETS[o.preset]);
  const t=targets(p),pr=PROFILES[p.profile],now=diffDays(p.start,today());
  p._b=Math.max(0,now);const slots=slotList(p).map(s=>Object.assign(s,{past:s.day<now}));
  const maxMin=Math.min(p.maxMin||999,ps.min||999);
  const all=pool(p).filter(r=>r.difficulty<=p.difficulty&&r.min<=maxMin);
  const recipes={main:all.filter(r=>r.slot==='main'),breakfast:all.filter(r=>r.slot==='breakfast')};
  const keep={},reserved={};for(const m of o.keep||[])if(m.rid&&(m.done||pool(p).some(r=>r.id===m.rid))){keep[m.day+m.slot]=m;reserved[m.rid]=1}
  const ctx={p,t,ps,pr,slots,recipes,month:fromISO(p.start).getMonth()+1,keep,reserved,stock:makeStock(o.items||[],p.start,p)};
  const mm=new Map();ctx.memo=(r,slot)=>{const k=r.id+slot;let x=mm.get(k);if(!x){const mult=portion(r,slot,p,t),am=amounts(r,mult,p);
    let stat=boostOf(r,pr.boost)+boostOf(r,ps.boost||{});for(const [id] of r.ingredients){const se=ING[id].seas;if(se)stat+=(se.includes(ctx.month)?1.2:-3)*(ps.season||1)}
    x={mult,am,n:nutrition(am,p.people),stat};mm.set(k,x)}return x};
  const rand=rng((o.seed||1)*7919),tries=o.tries||14;let best=null;
  for(let i=0;i<tries;i++){const x=build(o,ctx,rand,i?6+i:3);if(!best||x.value>best.value)best=x}
  const meals=best.meals;
  // pasti già passati: restano nel diario
  for(const m of o.keep||[])if(m.day<now)meals.unshift(m);
  delete p._b;return {start:p.start,meals,buys:best.buys,prefs:p}}

const newItem=(id,qty,start,extra)=>Object.assign({uid:'i'+Math.random().toString(36).slice(2,9),id,qty,expiry:addDays(start,ING[id].shelf),frozen:ING[id].frozen||undefined},extra);
const buysToItems=(buys,start)=>Object.entries(buys).map(([id,q])=>newItem(id,q,start,{buy:true}));

/* ---------- verifica: rifà i prelievi sulla spesa reale ---------- */
function simulate(meals,items,p0,start){const p=prefs(p0);p.start=start;const stock=makeStock(items,start,p),t=targets(p),now=diffDays(start,today());
  const res={},freeze={},thaw=[],used={};
  const ord=meals.slice().sort((a,b)=>a.day-b.day||SLOTS.indexOf(a.slot)-SLOTS.indexOf(b.slot));
  const wdOf=d=>weekday(addDays(start,d));
  for(const m of ord){const key=m.day+m.slot;if(!m.rid||isOut(p,wdOf(m.day),m.slot))continue;
    const r=recipe(m.rid,p),am=amounts(r,m.mult,p),need=am.slice();if(m.fruit)need.push([m.fruit,FRUIT[m.fruit]*p.people]);
    const e={r,am,n:nutrition(need,p.people),missing:[],lots:[],soon:99,frozen:[]};res[key]=e;
    if(m.done||m.day<now)continue;
    for(const [id,q] of need){if(p.staples&&ING[id].staple)continue;
      const av=available(stock,id,m.day);
      if(av+EPS<q){e.missing.push([id,q-av]);take(stock,id,av,m.day);continue}
      for(const l of stock[id])if(usable(l,m.day)){const x=openOk(l,m.day)?l.openExp:l.exp;if(x>=m.day)e.soon=Math.min(e.soon,x-m.day)}
      for(const mv of take(stock,id,q,m.day)){e.lots.push(mv);(used[mv.uid]=used[mv.uid]||[]).push({day:m.day,slot:m.slot,q:mv.q,frozen:mv.frozen});
        if(mv.frozen){const lot=stock[id].find(l=>l.uid===mv.uid);if(!lot.frozen){const f=freeze[mv.uid]=freeze[mv.uid]||{uid:mv.uid,id,q:0,by:lot.exp};f.q+=mv.q}
          if(ING[id].risk||ING[id].freeze){e.frozen.push(id);thaw.push({id,q:mv.q,day:m.day,slot:m.slot})}}}
    }}
  const waste=[],left=[];
  for(const id in stock)for(const l of stock[id]){
    if(l.lost>EPS)waste.push({uid:l.uid,id,q:l.lost,day:l.openExp,opened:true});
    if(l.openQ>EPS&&l.openExp<DAYS+1)waste.push({uid:l.uid,id,q:l.openQ,day:l.openExp,opened:true});else if(l.openQ>EPS)left.push({uid:l.uid,id,q:l.openQ});
    if(l.q>EPS){if(l.exp<DAYS+1&&!l.frozen)waste.push({uid:l.uid,id,q:l.q,day:l.exp,canFreeze:l.fz});else left.push({uid:l.uid,id,q:l.q})}}
  const days=[];
  for(let d=0;d<DAYS;d++){const wd=wdOf(d),home=[],n=zero();for(const s of SLOTS){const e=res[d+s];if(e){home.push(s);for(const k in n)n[k]+=e.n[k]}}
    const all=['l','d'].concat(p.breakfast?['b']:[]),share=dayTargetShare(home,p);
    days.push({day:d,date:addDays(start,d),wd,home,n,share,allOut:all.every(s=>isOut(p,wd,s)),score:home.length?scoreDay(n,share,p,t):null})}
  return {meals:res,days,freeze:Object.values(freeze),thaw,waste,left,used,targets:t,week:weekChecks(res,days,p,t)}}

function weekChecks(res,days,p,t){let fish=0,leg=0,red=0;const plants=new Set(),tot=zero();let share=0,mainN=0;
  for(const k in res){const r=res[k].r;if(r.slot==='main'){mainN++;if(r.fish)fish++;if(r.legume)leg++}red+=res[k].am.reduce((s,[id,q])=>s+(ING[id].group==='red_meat'?q:0),0)/p.people;
    for(const [id] of r.ingredients)if(['veg','legume','cereal','starch','plant_protein','fruit'].includes(ING[id].group)||(ING[id].group==='fat'&&id!=='oliveoil'))plants.add(id)}
  for(const d of days){share+=d.share;for(const k in tot)tot[k]+=d.n[k]}
  const w=mainN/14,sc=share||1,out=[];
  const noFish=p.diet==='vegetarian'||p.diet==='vegan'||p.avoid.includes('f');
  if(!noFish)out.push({k:'Pesce',v:`${fish} pasti`,ok:fish>=Math.round(1*w)&&fish>0,goal:'1–2 a settimana',src:'efsa_fish'});
  out.push({k:'Legumi',v:`${leg} pasti`,ok:leg>=Math.round(3*w),goal:'almeno 3 a settimana',src:'crea'});
  if(p.diet==='omnivore')out.push({k:'Carne rossa',v:`${Math.round(red)} g a crudo`,ok:red<=700,goal:'non oltre 700 g a crudo',src:'wcrf'});
  out.push({k:'Calcio',v:`${Math.round(tot.ca/sc)} mg`,ok:tot.ca/sc>=t.calcium*.9,goal:`${t.calcium} mg al giorno`,src:'efsa_drv',day:1},
    {k:'Ferro',v:`${(tot.fe/sc).toFixed(1).replace('.',',')} mg`,ok:tot.fe/sc>=t.iron*.9,goal:`${t.iron} mg al giorno`,src:'efsa_drv',day:1},
    {k:'Potassio',v:`${Math.round(tot.k/sc)} mg`,ok:tot.k/sc>=t.k*.9,goal:`${t.k} mg al giorno`,src:'efsa_drv',day:1},
    {k:'Omega-3 EPA+DHA',v:`${Math.round(tot.o3/sc)} mg`,ok:tot.o3/sc>=t.o3,goal:'250 mg al giorno, in media',src:'efsa_n3',day:1},
    {k:'Piante diverse',v:String(plants.size),ok:plants.size>=20*Math.min(1,w+.2),goal:'varietà: circa 20, scelta dell’app',src:null});
  return out}

/* ---------- alternative per un pasto ---------- */
function alternatives(meals,items,p0,start,day,slot,max=8){const p=prefs(p0);p.start=start;const t=targets(p),cur=meals.find(m=>m.day===day&&m.slot===slot);
  const others=meals.filter(m=>m!==cur),taken=new Set(others.filter(m=>m.rid).map(m=>m.rid));
  const before=simulate(others,items,p,start),miss0=Object.values(before.meals).reduce((s,e)=>s+e.missing.length,0),out=[];
  for(const r of pool(p)){if((r.slot==='breakfast')!==(slot==='b')||r.difficulty>p.difficulty||(p.maxMin&&r.min>p.maxMin)||(slot!=='b'&&taken.has(r.id))||(cur&&r.id===cur.rid))continue;
    const m={day,slot,rid:r.id,mult:portion(r,slot,p,t),fruit:cur&&cur.fruit};
    const sim=simulate(others.concat(m),items,p,start),e=sim.meals[day+slot];if(!e)continue;
    const missing=e.missing.length,broken=Object.values(sim.meals).reduce((s,x)=>s+x.missing.length,0)-missing-miss0;
    const waste=sim.waste.reduce((s,w)=>s+w.q*ING[w.id].price,0),sc=sim.days[day].score.score;
    out.push({r,m,missing:e.missing,broken,score:sc,rank:sc-missing*25-broken*30-waste*3+(p.fav.includes(r.id)?8:0)})}
  return out.sort((a,b)=>b.rank-a.rank).slice(0,max)}

/* ---------- consumo reale ("cucinato") ---------- */
function cook(meal,items,p0,start){const p=prefs(p0);p.start=start;const d=diffDays(start,today()),day=Math.max(0,Math.min(d,99));
  const stock=makeStock(items,start,p),r=recipe(meal.rid,p),need=amounts(r,meal.mult,p);if(meal.fruit)need.push([meal.fruit,FRUIT[meal.fruit]*p.people]);
  const moves=[];for(const [id,q] of need){if(p.staples&&ING[id].staple)continue;moves.push(...take(stock,id,Math.min(q,available(stock,id,day)),day))}
  const used=[],by={};for(const m of moves)by[m.uid]=(by[m.uid]||0)+m.q;
  const next=[];
  for(let it of items){const q=by[it.uid];if(!q){next.push(it);continue}
    it=Object.assign({},it);delete it.buy;delete it.got; // se l'hai cucinato, è in casa
    used.push({item:Object.assign({},it),q});
    const l=stock[it.id].find(x=>x.uid===it.uid);
    if(l.openQ>EPS){const was=!!it.opened;next.push(Object.assign({},it,{uid:was?it.uid:it.uid+'o',qty:l.openQ,opened:was?it.opened:today()}))}
    if(l.q>EPS)next.push(Object.assign({},it,{qty:l.q}))}
  return {items:next,used}}
// restituisce solo la quantità di quel pasto, senza annullare gli altri consumi
function uncook(used,items){const out=items.map(i=>Object.assign({},i));for(const {item,q} of used||[]){const x=out.find(i=>i.uid===item.uid)||out.find(i=>i.uid===item.uid+'o');if(x)x.qty+=q;else out.push(Object.assign({},item,{qty:q}))}return out}

const cost=items=>items.reduce((s,i)=>s+i.qty*ING[i.id].price,0);
const usedCost=(sim,p)=>Object.values(sim.meals).reduce((s,e)=>s+e.am.reduce((a,[id,q])=>a+q*ING[id].price,0),0);
const api={DAYS,SLOTS,SLOT_NAME,RECIPES,FRUIT,LABEL,prefs,targets,shares,portion,amounts,nutrition,renderStep,recipe,pool,adapt,allowed,suggest,resolve,unitsFor,toBase,makeStock,available,take,plan,simulate,effective,dateState,alternatives,cook,uncook,newItem,buysToItems,buyQty,cost,usedCost,scoreDay,salt,isOut,toISO,fromISO,today,addDays,diffDays,weekday,decorate};
if(node)module.exports=api;else g.GNAM_ENGINE=api;
})(typeof globalThis!=='undefined'?globalThis:this);
