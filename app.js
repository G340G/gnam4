// Interfaccia di Gnam. Tutta la logica di calcolo sta in engine.js.
(function(){'use strict';
const E=GNAM_ENGINE,D=GNAM_DATA,{ING,PROFILES,PRESETS,SOURCES,GROUPS,ALLERGENS,DIETS}=D;
const KEY='gnam-v12-state',OLD='gnam-v11-state',TRIES=10;
const WD=['Lunedì','Martedì','Mercoledì','Giovedì','Venerdì','Sabato','Domenica'],WS=['Lun','Mar','Mer','Gio','Ven','Sab','Dom'];
const $=(s,r=document)=>r.querySelector(s);
const esc=s=>String(s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const eur=v=>new Intl.NumberFormat('it-IT',{style:'currency',currency:'EUR'}).format(v);
const nf=(v,d=0)=>new Intl.NumberFormat('it-IT',{maximumFractionDigits:d}).format(v);
const dm=iso=>new Intl.DateTimeFormat('it-IT',{day:'numeric',month:'short'}).format(E.fromISO(iso));
const plural=(n,a,b)=>`${nf(n)} ${n===1?a:b}`;
const qty=(id,q)=>{const u=ING[id].unit;if(u==='pz'){const h=q%1?(q>1?`${Math.floor(q)} e ½`:'½'):nf(q);return h}
  if(q>=1000)return `${nf(q/1000,2)} ${u==='g'?'kg':'l'}`;return `${nf(q,q<20?1:0)} ${u}`};
const qtyName=(id,q)=>ING[id].unit==='pz'?`${qty(id,q)} × ${ING[id].name}`:`${qty(id,q)} ${ING[id].name}`;

/* ---------- stato ---------- */
const fresh=()=>({v:12,prefs:E.prefs({}),items:[],plan:null,mode:null,fill:false,seed:1});
const isDate=s=>typeof s==='string'&&/^\d{4}-\d{2}-\d{2}$/.test(s)&&!isNaN(E.fromISO(s));
function clean(s){const o=fresh();if(!s||typeof s!=='object')return o;
  const known=k=>(Array.isArray(k)?k:[]).filter(x=>typeof x==='string'&&/^[a-z0-9-]+$/i.test(x));
  const p=s.prefs||{};o.prefs=E.prefs(p);for(const k of ['avoid','dislikes','ban','fav'])o.prefs[k]=known(p[k]);
  o.prefs.dislikes=o.prefs.dislikes.filter(i=>ING[i]);o.prefs.avoid=o.prefs.avoid.filter(a=>ALLERGENS[a]);
  const out={};for(const k in o.prefs.out)if(/^[0-6][bld]$/.test(k)&&o.prefs.out[k])out[k]=1;o.prefs.out=out;
  if(!isDate(o.prefs.start))o.prefs.start=null;o.prefs.sex=p.sex==='m'?'m':'f';o.prefs.pal=[1.4,1.6,1.8,2].includes(Number(p.pal))?Number(p.pal):null;
  const seen={};o.items=(Array.isArray(s.items)?s.items:[]).filter(i=>i&&ING[i.id]&&Number(i.qty)>0&&Number(i.qty)<1e5&&isDate(i.expiry)).map((i,n)=>{let uid=/^[a-z0-9]+$/i.test(i.uid)?i.uid:'x'+n;if(seen[uid])uid+='x'+n;seen[uid]=1;
    const x={uid,id:i.id,qty:Number(i.qty),expiry:i.expiry};for(const k of ['buy','got','manual','frozen'])if(i[k])x[k]=true;if(isDate(i.opened))x.opened=i.opened;return x});
  o.mode=PRESETS[s.mode]||s.mode==='home'?s.mode:null;o.fill=!!s.fill;o.seed=Math.max(1,Number(s.seed)||1);
  if(s.plan&&isDate(s.plan.start)&&Array.isArray(s.plan.meals)){const ids=new Set(E.RECIPES.map(r=>r.id));
    o.plan={start:s.plan.start,meals:s.plan.meals.filter(m=>m&&m.day>=0&&m.day<7&&E.SLOTS.includes(m.slot)).map(m=>{const x={day:Number(m.day),slot:m.slot,rid:ids.has(m.rid)?m.rid:null,mult:Number(m.mult)||1};
      if(E.FRUIT[m.fruit])x.fruit=m.fruit;if(m.lock)x.lock=true;if(m.done&&Array.isArray(m.used)){x.done=true;x.used=m.used.filter(u=>u&&u.item&&ING[u.item.id]&&u.q>0&&/^[a-z0-9]+$/i.test(u.item.uid)&&isDate(u.item.expiry))}return x})}}
  return o}
// Dalla versione 11 recupero solo la spesa inserita a mano: le scadenze dei preset erano inventate.
function migrate(){try{const s=JSON.parse(localStorage.getItem(OLD));if(!s||s.preset||!Array.isArray(s.items)||!s.items.length)return null;
  const o=fresh(),map={tomato:'passata'};for(const it of s.items){const id=it.id==='pepper'?(it.qty>=60?'bellpepper':'blackpepper'):map[it.id]||it.id;if(!ING[id])continue;const q=E.toBase(id,Number(it.qty),it.unit);if(q>0&&isDate(it.expiry))o.items.push(E.newItem(id,q,E.today(),{expiry:it.expiry}))}
  o.mode='home';return clean(o)}catch(e){return null}}
function load(){try{const s=localStorage.getItem(KEY);if(s)return clean(JSON.parse(s))}catch(e){}return migrate()||fresh()}
let S=load(),sim=null,view='menu',undo=null,metric='kcal',recF={q:'',f:''},addTo='home',cardCache={key:'',v:{}};
const save=()=>{try{localStorage.setItem(KEY,JSON.stringify(S))}catch(e){toast('Memoria del browser non disponibile: questa sessione non verrà salvata.')}};
const eff=()=>E.effective(S.prefs,S.mode);
const homeItems=()=>S.items.filter(i=>!i.buy||i.got||i.manual);
const startDay=()=>{const t=E.today(),s=S.prefs.start;return s&&s>t?s:t};

/* ---------- azioni sul piano ---------- */
function refresh(){sim=S.plan?E.simulate(S.plan.meals,S.items,eff(),S.plan.start):null}
function commit(msg,undoState){save();refresh();render();if(msg)toast(msg,undoState)}
const snap=()=>JSON.stringify(S);
// how: 'new' = ricomponi (restano bloccati e cucinati), 'keep' = tieni i pasti e riempi solo i vuoti
function generate(how='new'){
  if(!S.mode)S.mode=homeItems().length?'home':'balanced';
  const p=E.prefs(S.prefs),old=S.plan,ongoing=old&&E.diffDays(old.start,E.today())<7&&(how==='keep'||old.meals.some(m=>m.done||m.lock));
  p.start=ongoing?old.start:startDay();
  const keep=old&&ongoing?old.meals.filter(m=>m.rid&&(m.done||m.lock||how==='keep')).map(m=>m.done||how==='keep'?m:Object.assign({},m,{mult:null})):[];
  const home=homeItems(),buy=S.mode!=='home'||S.fill;
  const r=E.plan({items:home,prefs:p,preset:S.mode==='home'?null:S.mode,buy,seed:S.seed,keep,tries:TRIES});
  S.plan={start:r.start,meals:r.meals};
  S.items=home.concat(E.buysToItems(r.buys,E.addDays(r.start,Math.max(0,E.diffDays(r.start,E.today())))));
}
function prefChanged(){if(S.plan)generate('new');commit()}

/* ---------- pezzi di interfaccia ---------- */
const ring=(v,label,size=64)=>{const c=2*Math.PI*26;return `<svg class="ring" width="${size}" height="${size}" viewBox="0 0 64 64" role="img" aria-label="${esc(label)}"><circle cx="32" cy="32" r="26" class="ring-bg"/><circle cx="32" cy="32" r="26" class="ring-fg" stroke-dasharray="${c*v/100} ${c}" transform="rotate(-90 32 32)"/><text x="32" y="38" text-anchor="middle">${v}</text></svg>`};
const grade=v=>v>=90?'Molto equilibrata':v>=75?'Equilibrata':v>=60?'Da migliorare':'Sbilanciata';
const expText=it=>{const s=E.dateState(it),d=s.days;if(it.frozen)return `❄️ in freezer fino al ${dm(it.expiry)}`;if(s.expired)return d===-1?'scaduto ieri':`scaduto da ${-d} giorni`;if(s.past)return 'oltre il termine preferibile: controlla aspetto e odore';if(d===0)return 'scade oggi';if(d===1)return 'scade domani';return d>60?`fino al ${dm(it.expiry)}${d>300?' '+it.expiry.slice(0,4):''}`:`scade tra ${d} giorni`};
const expCls=it=>{const s=E.dateState(it);return it.frozen?'cold':s.expired?'bad':s.past||s.days<=2?'warn':''};
const FILM={fish:'fish',poultry:'poultry',red_meat:'red',egg:'egg',legume:'legume',plant_protein:'plant',dairy:'dairy',veg:'veg'};
const MAIN={fish:'Pesce',poultry:'Carne bianca',red_meat:'Carne rossa',egg:'Uova',legume:'Legumi',plant_protein:'Tofu e simili',dairy:'Formaggi',veg:'Verdure'};
function art(r){const main=r.ingredients.find(([id])=>ING[id].group===r.main),pool=r.ingredients.filter(([id])=>!['herb_spice','fat','fruit_accent'].includes(ING[id].group)),first=main||pool[0]||r.ingredients[0];
  const rest=[...new Set(pool.filter(x=>x!==first).map(([id])=>ING[id].icon))].filter(i=>i!==ING[first[0]].icon).slice(0,2);
  return `<span class="art a-${FILM[r.main]}" aria-hidden="true"><i>${ING[first[0]].icon}</i>${rest.map((x,i)=>`<em class="e${i}">${x}</em>`).join('')}</span>`}
function meter(name,v,goal,unit,kind){const pct=Math.min(130,v/goal*100),ok=kind==='max'?v<=goal*1.02:v>=goal*.93&&(kind!=='mid'||v<=goal*1.12);
  return `<div class="meter"><span>${name}</span><div class="track"><div class="fill${ok?'':' off'}" style="width:${pct/1.3}%"></div><u></u></div><span class="mv">${nf(v,unit==='g'&&v<10?1:0)} <small>${kind==='max'?'max':'/'} ${nf(goal,goal<10?1:0)} ${unit}</small></span></div>`}
function meters(n,share,t){return meter('Energia',n.kcal,t.kcal*share,'kcal','mid')+meter('Proteine',n.p,t.prot*share,'g','min')+meter('Carboidrati',n.c,t.carb[0]*share,'g','min')+meter('Grassi saturi',n.sat,t.sat*share,'g','max')+meter('Fibra',n.fiber,t.fiber*share,'g','min')+meter('Sale',E.salt(n),t.salt*share,'g','max')+meter('Frutta e verdura',n.fv,t.fv*share,'g','min')}

/* ---------- vista: menù ---------- */
function outGrid(){const slots=S.prefs.breakfast?E.SLOTS:['l','d'],st=S.plan?S.plan.start:startDay();
  const wds=[...Array(7)].map((_,i)=>E.weekday(E.addDays(st,i)));
  return `<section class="card"><div class="head"><div><h2>Quando mangi fuori?</h2><p>Tocca i pasti da congelare: Gnam non li cucina, non compra per loro e anticipa ciò che scade. Vale ogni settimana.</p></div></div>
  <div class="outgrid" style="--n:7">${wds.map(w=>{const all=slots.every(s=>S.prefs.out[w+s]);return `<div class="oc${all?' all':''}"><button class="od" data-act="outday" data-v="${w}" aria-pressed="${all}" title="Tutto il giorno">${WS[w]}</button>${slots.map(s=>{const o=!!S.prefs.out[w+s];return `<button class="os" data-act="out" data-v="${w+s}" aria-pressed="${o}" aria-label="${WD[w]}, ${E.SLOT_NAME[s].toLowerCase()}: ${o?'fuori casa':'a casa'}"><b aria-hidden="true">${o?'❄️':s==='b'?'☕':s==='l'?'🍝':'🍲'}</b><small>${o?'fuori':E.SLOT_NAME[s].toLowerCase()}</small></button>`}).join('')}</div>`}).join('')}</div></section>`}
function todos(){const t=[],st=S.plan.start,name=d=>{const x=E.diffDays(E.today(),E.addDays(st,d));return x<=0?'oggi':x===1?'domani':WD[E.weekday(E.addDays(st,d))].toLowerCase()};
  for(const f of sim.freeze){const by=Math.max(0,f.by);t.push({o:by,i:'❄️',h:`<b>Congela ${esc(qtyName(f.id,f.q))}</b> entro ${name(by)}, meglio il giorno dell’acquisto e già in porzioni.`,a:`<button class="btn sm" data-act="freeze" data-v="${f.uid}" data-q="${f.q}">Fatto</button>`})}
  const th={};for(const x of sim.thaw){const k=x.id+x.day;(th[k]=th[k]||{...x,q:0}).q+=x.q}
  for(const x of Object.values(th))if(x.id!=='bread'&&x.id!=='breadwg'&&x.id!=='breadgf')t.push({o:x.day-1,i:'💧',h:`<b>Sposta in frigo ${esc(qtyName(x.id,x.q))}</b> la sera prima: serve ${name(x.day)} a ${E.SLOT_NAME[x.slot].toLowerCase()}.`,a:''});
  for(const w of sim.waste){if(w.q*ING[w.id].price<.35)continue;t.push({o:w.day+.5,i:'⏳',h:`<b>Avanzano ${esc(qtyName(w.id,w.q))}</b>, da usare entro ${name(Math.max(0,w.day))}${w.opened?' perché la confezione è aperta':''}.${w.canFreeze?' Puoi congelarli.':''}`,a:`<button class="btn sm" data-act="findrec" data-v="${w.id}">Idee</button>`})}
  t.sort((a,b)=>a.o-b.o);if(!t.length)return '';
  const li=x=>`<li><span class="ti" aria-hidden="true">${x.i}</span><span>${x.h}</span>${x.a}</li>`;
  return `<section class="card todos"><div class="head"><div><h2>Da ricordare</h2><p>Freezer, scongelamenti e avanzi, in ordine di data.</p></div></div><ul class="todo">${t.slice(0,4).map(li).join('')}</ul>${t.length>4?`<details class="more"><summary>Altri ${t.length-4}</summary><ul class="todo">${t.slice(4).map(li).join('')}</ul></details>`:''}</section>`}
function mealCard(m,d){const date=E.addDays(S.plan.start,d.day),k=d.day+m.slot;
  if(!m.rid)return `<div class="meal empty"><span class="art" aria-hidden="true"><i>🫙</i></span><span class="mt"><small>${E.SLOT_NAME[m.slot]}</small><b>Niente di adatto in casa</b><span class="mm">Completa la spesa o cambia i filtri nel profilo.</span></span><button class="btn sm" data-act="swap" data-v="${k}">Scegli</button></div>`;
  const e=sim.meals[k];if(!e)return '';const r=e.r,fl=[];
  if(m.done)fl.push('<span class="chip ok">✓ cucinato</span>');if(m.lock)fl.push('<span class="chip">🔒 bloccato</span>');
  if(!m.done&&e.missing.length)fl.push(`<span class="chip bad">manca ${esc(ING[e.missing[0][0]].name.toLowerCase())}${e.missing.length>1?` +${e.missing.length-1}`:''}</span>`);
  if(!m.done&&e.frozen.length)fl.push('<span class="chip cold">❄️ da scongelare</span>');else if(!m.done&&e.soon===0&&date>=E.today())fl.push('<span class="chip warn">⏳ ultimo giorno utile</span>');
  if(S.prefs.fav.includes(r.id))fl.push('<span class="chip">♥</span>');
  return `<button class="meal${m.done?' done':''}" data-act="open" data-v="${k}">${art(r)}<span class="mt"><small>${E.SLOT_NAME[m.slot]}</small><b>${esc(r.title)}</b><span class="mm">${r.min} min · ${nf(e.n.kcal)} kcal · ${nf(e.n.p)} g proteine${m.fruit?` · ${ING[m.fruit].icon}`:''}</span>${fl.length?`<span class="chips">${fl.join('')}</span>`:''}</span></button>`}
function dayCard(d){const iso=E.addDays(S.plan.start,d.day),t=E.today(),slots=S.prefs.breakfast?E.SLOTS:['l','d'];
  const head=`<div class="dh"><div><b>${WD[d.wd]}</b><small>${dm(iso)}${iso===t?' · oggi':''}</small></div>${d.score?`<button class="dscore" data-act="day" data-v="${d.day}" aria-label="Dettaglio ${WD[d.wd]}, punteggio ${d.score.score} su 100">${d.score.score}<small>/100</small></button>`:''}</div>`;
  if(d.allOut)return `<article class="day frozen">${head}<div class="ice"><span aria-hidden="true">❄️</span><b>Mangi fuori</b><button class="btn sm" data-act="outday" data-v="${d.wd}">Torno a casa</button></div></article>`;
  return `<article class="day${iso===t?' today':''}${iso<t?' past':''}">${head}<div class="meals">${slots.map(s=>{if(S.prefs.out[d.wd+s])return `<div class="meal out"><span class="art" aria-hidden="true"><i>❄️</i></span><span class="mt"><small>${E.SLOT_NAME[s]}</small><b>Fuori casa</b></span></div>`;const m=S.plan.meals.find(m=>m.day===d.day&&m.slot===s);return m?mealCard(m,d):''}).join('')}</div></article>`}
const METRICS={kcal:['Energia','kcal',n=>n.kcal,t=>t.kcal,'obiettivo'],p:['Proteine','g',n=>n.p,t=>t.prot,'minimo'],fiber:['Fibra','g',n=>n.fiber,t=>t.fiber,'minimo'],fv:['Frutta e verdura','g',n=>n.fv,t=>t.fv,'minimo'],salt:['Sale','g',n=>E.salt(n),t=>t.salt,'massimo'],sat:['Grassi saturi','g',n=>n.sat,t=>t.sat,'massimo']};
function chart(){const [name,u,get,goal,kind]=METRICS[metric],t=sim.targets,vals=sim.days.map(d=>d.home.length?{v:get(d.n),g:goal(t)*d.share}:null),dec=u==='g'&&goal(t)<10?1:0;
  const pct=vals.map(x=>x?x.v/x.g*100:0),max=Math.max(140,...pct)*1.08,H=170,B=24,y=p=>H-p/max*(H-18),w=100/7;
  return `<div class="chips pick" role="group" aria-label="Valore da mostrare">${Object.entries(METRICS).map(([k,m])=>`<button class="chip" data-act="metric" data-v="${k}" aria-pressed="${k===metric}">${m[0]}</button>`).join('')}</div>
  <p class="muted lg"><i></i>${kind} (100 %) in proporzione ai pasti a casa</p><div class="chart" role="img" aria-label="${name}: percentuale dell’obiettivo per i pasti a casa, giorno per giorno. Valori nella tabella sotto."><svg viewBox="0 0 700 ${H+B}" preserveAspectRatio="none" aria-hidden="true">
  ${vals.map((x,i)=>x?`<path class="bar" d="M${i*100+38} ${H}V${y(pct[i])+4}q0-4 4-4h16q4 0 4 4V${H}z"/>`:'').join('')}
  <line class="base" x1="0" x2="700" y1="${H}" y2="${H}"/><line class="goal" x1="0" x2="700" y1="${y(100)}" y2="${y(100)}"/></svg>
  ${vals.map((x,i)=>`<div class="hit" tabindex="0" style="left:${i*w}%;width:${w}%"><span class="cl">${WS[sim.days[i].wd]}</span><span class="tip">${x?`<b>${nf(x.v,dec)} ${u}</b>${nf(pct[i])} % del ${kind} (${nf(x.g,dec)} ${u})`:'<b>Fuori casa</b>'}</span>${x?`<span class="cv" style="top:${y(pct[i])/(H+B)*100}%">${nf(pct[i])}</span>`:'<span class="cx" aria-hidden="true">❄️</span>'}</div>`).join('')}</div>
  <details class="more"><summary>Tabella dei valori</summary><div class="scroll"><table><thead><tr><th>Giorno</th>${Object.values(METRICS).map(m=>`<th>${m[0]} (${m[1]})</th>`).join('')}</tr></thead><tbody>${sim.days.map(d=>`<tr><td>${WD[d.wd]}</td>${Object.values(METRICS).map(m=>`<td>${d.home.length?nf(m[2](d.n),1):'fuori'}</td>`).join('')}</tr>`).join('')}</tbody></table></div></details>`}
function nutritionCard(){return `<section class="card"><div class="head"><div><h2>Nutrizione della settimana</h2><p>Per persona, solo i pasti a casa${S.prefs.breakfast?'':' (pranzo e cena coprono circa il 75 % della giornata)'}. Gli obiettivi sono in proporzione.</p></div></div>${chart()}
  <ul class="checks">${sim.week.map(w=>`<li class="${w.ok?'ok':'no'}"><span aria-hidden="true">${w.ok?'✓':'!'}</span><div><b>${w.k}: ${w.v}</b><small>${w.ok?'In linea':'Fuori obiettivo'} · ${w.goal}${w.src?` · <a href="${SOURCES[w.src].u}" target="_blank" rel="noopener">fonte</a>`:''}</small></div></li>`).join('')}</ul>
  ${eff().diet==='vegan'?'<p class="note">Con una dieta vegana la vitamina B12 va assunta da integratori o cibi fortificati: qui non è calcolata.</p>':''}</section>`}
function viewMenu(){
  if(!S.plan)return `<section class="hero"><div><h1>La settimana a tavola, senza sprechi</h1><p>Scegli una spesa pronta oppure inserisci quello che hai. Gnam cucina prima ciò che scade prima, salta i giorni in cui mangi fuori e misura le porzioni su di te.</p><div class="row"><button class="btn pri" data-act="quick">Crea la mia settimana</button><a class="btn" href="#spesa">Scelgo io la spesa</a></div></div><div class="plate" aria-hidden="true"><span>🥦</span><span>🐟</span><span>🍝</span><span>🫘</span><span>🍊</span><span>🥚</span></div></section>${outGrid()}
  <section class="card"><div class="head"><div><h2>A chi cucini?</h2><p>Il profilo cambia porzioni, ricette e obiettivi.</p></div><a class="btn" href="#profilo">Tutti i profili</a></div>${profileCards(['balance','walker','strength','endurance','weight','heart'])}</section>`;
  const ds=sim.days.filter(d=>d.score),avg=ds.length?Math.round(ds.reduce((s,d)=>s+d.score.score,0)/ds.length):0,buy=S.items.filter(i=>i.buy&&!i.got),pr=PROFILES[S.prefs.profile];
  const miss=S.plan.meals.filter(m=>!m.done&&E.addDays(S.plan.start,m.day)>=E.today()&&!E.isOut(eff(),E.weekday(E.addDays(S.plan.start,m.day)),m.slot)&&(!m.rid||(sim.meals[m.day+m.slot]||{missing:[]}).missing.length)).length;
  const over=E.diffDays(S.plan.start,E.today())>=7,wasteV=sim.waste.reduce((s,w)=>s+w.q*ING[w.id].price,0);
  return `<section class="summary"><div class="sum-main">${ds.length?ring(avg,`Punteggio medio ${avg} su 100`,84):''}<div><h1>${ds.length?grade(avg):'Tutta la settimana fuori'}</h1><p>${pr.icon} ${pr.name} · ${plural(S.prefs.people,'persona','persone')} · ${S.mode==='home'?'solo quello che hai':'spesa '+PRESETS[S.mode].name.toLowerCase()} · dal ${dm(S.plan.start)}</p></div></div>
  <dl><div><dt>Da comprare</dt><dd>${eur(E.cost(buy))}</dd></div><div><dt>Costo dei pasti</dt><dd>${eur(E.usedCost(sim))}</dd></div><div><dt>A rischio spreco</dt><dd>${eur(wasteV)}</dd></div></dl>
  <div class="row"><button class="btn pri" data-act="regen">Nuova combinazione</button><button class="btn" data-act="print">Stampa</button></div></section>
  ${over?'<div class="banner warn">Questa settimana è finita. <button class="btn sm pri" data-act="newweek">Pianifica la prossima</button></div>':''}
  ${miss&&!over?`<div class="banner warn">${plural(miss,'pasto non è coperto','pasti non sono coperti')} da quello che hai. <button class="btn sm pri" data-act="fill">Completa con una spesa</button></div>`:''}
  ${eff().diet==='vegetarian'?'<p class="note">Il Parmigiano contiene caglio animale: per una dieta vegetariana stretta scegli un formaggio stagionato a caglio vegetale.</p>':''}
  <div class="days">${sim.days.map(dayCard).join('')}${todos()}</div>${outGrid()}${nutritionCard()}`}

/* ---------- vista: spesa ---------- */
function presetCards(){const v=cards().v;return `<div class="presets">${Object.entries(PRESETS).map(([k,p])=>`<button class="preset" data-act="preset" data-v="${k}" aria-pressed="${S.mode===k}"><span class="pi" aria-hidden="true">${p.icon}</span><b>${p.name}</b><small>${p.sub}</small><span class="pp" data-price="${k}">${S.mode===k&&S.plan?eur(E.cost(S.items.filter(i=>i.buy))):v[k]!==undefined?priceTxt(v[k]):'…'}</span></button>`).join('')}</div>`}
const priceTxt=v=>v===null?'non compatibile':`circa ${eur(v)}`;
function cards(){const key=JSON.stringify([S.prefs,homeItems().map(i=>[i.id,i.qty,i.expiry,i.frozen,i.opened]),startDay(),S.seed]);if(cardCache.key!==key)cardCache={key,v:{}};return cardCache}
let cardTimer;function fillCards(){clearTimeout(cardTimer);const c=cards(),k=Object.keys(PRESETS).find(k=>c.v[k]===undefined);if(!k||view!=='spesa')return;
  cardTimer=setTimeout(()=>{const p=E.prefs(S.prefs);p.start=startDay();const r=E.plan({items:homeItems(),prefs:p,preset:k,buy:true,seed:S.seed,tries:TRIES});
    c.v[k]=r.meals.length&&r.meals.every(m=>!m.rid)?null:Object.entries(r.buys).reduce((s,[id,q])=>s+q*ING[id].price,0);
    const el=$(`[data-price="${k}"]`);if(el&&!(S.mode===k&&S.plan))el.textContent=priceTxt(c.v[k]);fillCards()},15)}
function groupBy(items){const o={};for(const i of items){const g=GROUPS[ING[i.id].group];(o[g]=o[g]||[]).push(i)}return Object.entries(o).sort((a,b)=>Object.values(GROUPS).indexOf(a[0])-Object.values(GROUPS).indexOf(b[0]))}
function buyCard(){const L=S.items.filter(i=>i.buy),got=L.filter(i=>i.got).length;
  if(!L.length)return `<section class="card"><div class="head"><div><h2>Lista della spesa</h2><p>${S.plan?'Non serve comprare nulla.':'Scegli uno stile qui sopra e la lista si compila da sola.'}</p></div></div></section>`;
  return `<section class="card" id="lista"><div class="head"><div><h2>Lista della spesa</h2><p>${eur(E.cost(L))} stimati · confezioni intere · ${got} di ${L.length} nel carrello</p></div><div class="row"><button class="btn" data-act="share">Condividi</button>${got?`<button class="btn pri" data-act="stow">Metti in dispensa (${got})</button>`:''}</div></div>
  <div class="aisles">${groupBy(L).map(([g,its])=>`<div><h3>${g}</h3><ul class="buy">${its.map(i=>{const f=sim&&sim.freeze.find(f=>f.uid===i.uid);return `<li><label><input type="checkbox" data-act="got" data-v="${i.uid}" ${i.got?'checked':''}><span aria-hidden="true">${ING[i.id].icon}</span><span class="bn">${ING[i.id].name}<small>${ING[i.id].unit==='pz'?plural(i.qty,'pezzo','pezzi'):qty(i.id,i.qty)} · ${eur(i.qty*ING[i.id].price)}${f?` · ❄️ congelane ${qty(i.id,f.q)}`:''}</small></span></label><button class="x" data-act="del" data-v="${i.uid}" aria-label="Togli ${ING[i.id].name}">×</button></li>`}).join('')}</ul></div>`).join('')}</div></section>`}
function timeline(){const st=S.plan?S.plan.start:E.today(),its=S.items.filter(i=>!i.frozen&&E.diffDays(st,i.expiry)<10).sort((a,b)=>a.expiry<b.expiry?-1:1);if(!its.length)return '';
  const days=[...Array(7)].map((_,i)=>E.addDays(st,i));
  return `<section class="card"><div class="head"><div><h2>Mappa delle scadenze</h2><p>La barra arriva all’ultimo giorno utile. I punti sono i giorni in cui lo usi, ❄️ se prima va congelato.</p></div></div><div class="scroll"><div class="tl"><div class="tr th"><span></span>${days.map(d=>`<span>${WS[E.weekday(d)]}</span>`).join('')}</div>${its.map(i=>{const end=E.diffDays(st,i.expiry),u=(sim&&sim.used[i.uid])||[],last=Math.min(6,end);
    return `<div class="tr"><span class="tn">${ING[i.id].icon} ${ING[i.id].name}<small class="${expCls(i)}">${expText(i)}</small></span>${days.map((_,d)=>{const x=u.filter(m=>m.day===d);return `<span class="tc${d<=last?' on':''}${d===0?' s':''}${d===last?' e':''}">${x.length?(x.some(m=>m.frozen)?'<i title="Usato, dopo il freezer">❄️</i>':'<i class="dot" title="Usato"></i>'):''}</span>`}).join('')}</div>`}).join('')}</div></div></section>`}
function pantryCard(){const L=S.items.filter(i=>!i.buy).sort((a,b)=>a.expiry<b.expiry?-1:1);
  return `<section class="card"><div class="head"><div><h2>In casa</h2><p>Quello che hai viene usato per primo. Le date proposte sono prudenti: fa fede l’etichetta.</p></div>${L.length?`<button class="btn${S.mode==='home'?'':' pri'}" data-act="home">Cucina solo con questo</button>`:''}</div>
  <form id="addForm" class="add" autocomplete="off"><label class="grow">Ingrediente<input id="aName" placeholder="es. zucchine, ceci, pollo" role="combobox" aria-expanded="false" aria-controls="sug" aria-autocomplete="list"><div id="sug" class="sug" role="listbox" hidden></div></label>
  <label>Quantità<input id="aQty" type="number" min="0.1" step="any" value="100" inputmode="decimal"></label><label>Unità<select id="aUnit"><option>g</option></select></label><label>Scadenza<input id="aExp" type="date"></label>
  <label>Dove<select id="aTo"><option value="home">In casa</option><option value="buy"${addTo==='buy'?' selected':''}>Da comprare</option></select></label><button class="btn pri">Aggiungi</button><p id="aErr" class="err" role="alert"></p></form>
  ${L.length?`<ul class="pantry">${L.map(i=>{const g=ING[i.id];return `<li class="${expCls(i)}"><span class="pi" aria-hidden="true">${g.icon}</span><div class="pn"><b>${g.name}</b><small>${g.unit==='pz'?plural(i.qty,'pezzo','pezzi'):qty(i.id,i.qty)}${i.opened?' · aperto':''} · ${expText(i)}</small></div>
   <div class="pa"><input type="date" value="${i.expiry}" data-act="exp" data-v="${i.uid}" aria-label="Scadenza di ${g.name}">${g.open&&!i.opened&&!i.frozen?`<button class="btn sm" data-act="opened" data-v="${i.uid}">Aperto</button>`:''}${g.freeze&&!g.frozen?(i.frozen?`<button class="btn sm" data-act="thaw" data-v="${i.uid}">Scongelato</button>`:!E.dateState(i).expired?`<button class="btn sm" data-act="freezeall" data-v="${i.uid}">Congela</button>`:''):''}<button class="x" data-act="del" data-v="${i.uid}" aria-label="Elimina ${g.name}">×</button></div></li>`}).join('')}</ul>`:'<p class="empty-t">Ancora niente. Aggiungi quello che hai in frigo e in dispensa, oppure parti da uno stile di spesa.</p>'}</section>`}
function viewSpesa(){return `<section class="card"><div class="head"><div><h2>Scegli uno stile di spesa</h2><p>Ogni stile compone menù e lista su misura per profilo, giorni a casa e ciò che hai già.</p></div></div>${presetCards()}</section>${buyCard()}${timeline()}${pantryCard()}`}

/* ---------- vista: ricette ---------- */
const FILTERS={quick:'Fino a 25 min',highprotein:'Proteiche',fish:'Pesce',poultry:'Carne bianca',red_meat:'Carne rossa',egg:'Uova',legume:'Legumi',plant_protein:'Tofu e simili',comfort:'Comfort',breakfast:'Colazione',fav:'Preferite',ready:'Pronte con ciò che ho'};
function recList(){const p=eff();p.ban=[];p.start=E.today();const n=recF.q.toLowerCase().trim(),stock=recF.f==='ready'?E.makeStock(homeItems(),E.today(),p):null,t=E.targets(p);
  return E.pool(p).filter(r=>{if(n&&!(r.title.toLowerCase().includes(n)||r.ingredients.some(([id])=>ING[id].name.toLowerCase().includes(n)||id===n)))return false;const f=recF.f;if(!f)return true;if(f==='fav')return p.fav.includes(r.id);
    if(f==='ready')return E.amounts(r,E.portion(r,r.slot==='breakfast'?'b':'l',p,t),p).every(([id,q])=>(p.staples&&ING[id].staple)||E.available(stock,id,0)+1e-6>=q);
    if(f==='quick'||f==='highprotein'||f==='comfort'||f==='breakfast')return r.tags.includes(f);return f==='legume'?r.legume:r.main===f&&r.slot==='main'})}
const recGrid=()=>{const L=recList();return `<p class="muted" role="status">${plural(L.length,'ricetta','ricette')} adatte alla tua dieta</p><div class="recs">${L.map(r=>`<button class="rec${S.prefs.ban.includes(r.id)?' ban':''}" data-act="rec" data-v="${r.id}">${art(r)}<b>${esc(r.title)}</b><small>${r.min} min · ${r.slot==='breakfast'?'Colazione':MAIN[r.main]}${S.prefs.fav.includes(r.id)?' · ♥':''}${S.prefs.ban.includes(r.id)?' · esclusa':''}</small></button>`).join('')||'<p class="empty-t">Nessuna ricetta con questi filtri.</p>'}</div>`};
function viewRicette(){return `<section class="card"><div class="head"><div><h2>Ricette</h2><p>Segna le preferite per vederle più spesso, escludi quelle che non ti piacciono.</p></div></div><input id="recQ" type="search" placeholder="Cerca un piatto o un ingrediente" value="${esc(recF.q)}" aria-label="Cerca ricette"><div class="chips pick" role="group" aria-label="Filtri">${Object.entries(FILTERS).map(([k,v])=>`<button class="chip" data-act="recf" data-v="${k}" aria-pressed="${recF.f===k}">${v}</button>`).join('')}</div><div id="recOut">${recGrid()}</div></section>`}

/* ---------- vista: profilo ---------- */
const EV={forte:'Evidenza solida',media:'Evidenza media',limitata:'Evidenza limitata'};
const profileCards=ids=>`<div class="profiles">${ids.map(k=>{const p=PROFILES[k];return `<button class="prof" data-act="profile" data-v="${k}" aria-pressed="${S.prefs.profile===k}"><span class="pi" aria-hidden="true">${p.icon}</span><span><b>${p.name}</b><small>${p.sub}</small><em class="ev ${p.ev}">${EV[p.ev]}</em></span></button>`}).join('')}</div>`;
const sel=(id,opts,v)=>`<select data-pref="${id}">${opts.map(([k,t])=>`<option value="${k}"${String(k)===String(v)?' selected':''}>${t}</option>`).join('')}</select>`;
function viewProfilo(){const p=S.prefs,pr=PROFILES[p.profile],t=E.targets(p),by=c=>Object.keys(PROFILES).filter(k=>PROFILES[k].cat===c);
  return `<section class="card"><div class="head"><div><h2>Attività fisica</h2></div></div>${profileCards(by('base').concat(by('sport')))}<h2 class="gap">Benessere</h2>${profileCards(by('well'))}
  <div class="why"><h3>${pr.icon} ${pr.name}</h3><p>${pr.why}</p><p class="srcs">${pr.src.map(s=>`<a href="${SOURCES[s].u}" target="_blank" rel="noopener">${SOURCES[s].t}</a>`).join('')}</p></div></section>
  <section class="card"><div class="head"><div><h2>I tuoi obiettivi giornalieri</h2><p>${p.personal?`Dispendio a riposo ${nf(t.ree)} kcal × attività ${nf(t.pal,1)}.`:'Calcolati su un adulto di riferimento: attiva i tuoi dati per renderli precisi.'}</p></div></div>
  <dl class="goals"><div><dt>Energia</dt><dd>${nf(t.kcal)} <small>kcal</small></dd></div><div><dt>Proteine</dt><dd>${nf(t.prot)} <small>g</small></dd></div><div><dt>Carboidrati</dt><dd>${nf(t.carb[0])}–${nf(t.carb[1])} <small>g</small></dd></div><div><dt>Grassi</dt><dd>${nf(t.fat[0])}–${nf(t.fat[1])} <small>g</small></dd></div><div><dt>Fibra</dt><dd>${t.fiber}+ <small>g</small></dd></div><div><dt>Sale</dt><dd>max ${t.salt} <small>g</small></dd></div></dl>${t.notes.map(n=>`<p class="note">${n}</p>`).join('')}
  <label class="switch"><input type="checkbox" data-pref="personal" ${p.personal?'checked':''}><span></span>Usa i miei dati</label>
  ${p.personal?`<div class="form"><label>Sesso biologico (per la formula)${sel('sex',[['f','Femmina'],['m','Maschio']],p.sex)}</label><label>Età<input type="number" data-pref="age" min="18" max="100" value="${p.age}"></label><label>Peso (kg)<input type="number" data-pref="weight" min="35" max="250" step="0.5" value="${p.weight}"></label><label>Altezza (cm)<input type="number" data-pref="height" min="130" max="220" value="${p.height}"></label></div>`:''}
  <div class="form"><label>Movimento quotidiano${sel('pal',[['',`Dal profilo (${nf(pr.pal,1)})`],[1.4,'Poco attivo · 1,4'],[1.6,'Moderato · 1,6'],[1.8,'Attivo · 1,8'],[2,'Molto attivo · 2,0']],p.pal||'')}</label></div></section>
  <section class="card"><div class="head"><div><h2>Dieta e cucina</h2></div></div><div class="form"><label>Dieta${sel('diet',Object.entries(DIETS),p.diet)}</label><label>Persone${sel('people',[1,2,3,4,5,6].map(n=>[n,n]),p.people)}</label><label>Difficoltà massima${sel('difficulty',[[1,'Facile'],[2,'Intermedia'],[3,'Tutte']],p.difficulty)}</label><label>Tempo massimo${sel('maxMin',[[0,'Nessun limite'],[20,'20 minuti'],[30,'30 minuti'],[45,'45 minuti']],p.maxMin)}</label><label>Inizio settimana<input type="date" data-pref="start" min="${E.today()}" value="${startDay()}"></label></div>
  <div class="switches"><label class="switch"><input type="checkbox" data-pref="breakfast" ${p.breakfast?'checked':''}><span></span>Pianifica anche la colazione</label><label class="switch"><input type="checkbox" data-pref="freezer" ${p.freezer?'checked':''}><span></span>Ho un freezer</label><label class="switch"><input type="checkbox" data-pref="staples" ${p.staples?'checked':''}><span></span>Ho già olio, sale, aglio e spezie secche</label></div>
  <h3>Allergie e intolleranze</h3><div class="chips pick">${Object.entries(ALLERGENS).map(([k,v])=>`<button class="chip" data-act="avoid" data-v="${k}" aria-pressed="${p.avoid.includes(k)}">${v}</button>`).join('')}</div><p class="muted">Con un’allergia controlla sempre le etichette: l’app non vede le tracce né le ricette industriali.</p>
  <h3>Ingredienti che non mi piacciono</h3><div class="chips pick">${p.dislikes.map(i=>`<button class="chip" data-act="like" data-v="${i}" aria-label="Riammetti ${ING[i].name}">${ING[i].icon} ${ING[i].name} ×</button>`).join('')}<select data-act="dislike" aria-label="Aggiungi un ingrediente da evitare"><option value="">Aggiungi…</option>${Object.values(ING).filter(i=>i.group!=='herb_spice'&&!p.dislikes.includes(i.id)).sort((a,b)=>a.name.localeCompare(b.name)).map(i=>`<option value="${i.id}">${i.name}</option>`).join('')}</select></div></section>
  <section class="card"><div class="head"><div><h2>I tuoi dati</h2><p>Salvati solo in questo browser.</p></div></div><div class="row"><button class="btn" data-act="export">Scarica una copia</button><label class="btn">Ripristina una copia<input type="file" id="imp" accept="application/json" hidden></label><button class="btn danger" data-act="reset">Cancella tutto</button></div></section>`}

/* ---------- vista: fonti ---------- */
const CK={dati:'Dati ufficiali scaricati e importati',estratto:'Valore riscontrato in un estratto della fonte',secondaria:'Valore riscontrato solo in una fonte secondaria'};
function viewFonti(){return `<section class="card prose"><h2>Come ragiona Gnam</h2>
  <h3>Scadenze</h3><p>Ogni confezione è un lotto con la sua data. Gnam usa prima ciò che scade prima, accorcia la durata di ciò che apri (legumi in scatola 3 giorni, passata 5) e non usa mai carne, pesce, uova o latticini oltre la data. «Preferibilmente entro» riguarda la qualità: per secco e scatolame chiuso concede 30 giorni, avvisandoti. Se hai un freezer, congela la carne che serve più avanti.</p>
  <h3>Porzioni e punteggio</h3><p>Le porzioni sono riscalate sull’energia del tuo profilo. Il punteggio confronta la giornata con gli obiettivi, in proporzione ai pasti che fai a casa. I pesi del punteggio, la quota di ogni pasto e le preferenze di ogni profilo sono scelte dell’app, non valori clinici.</p>
  <h3>Limiti</h3><p>Valori USDA a crudo, senza perdite di cottura. Le sarde usano come riferimento l’acciuga cruda, i fagioli il fagiolo rosso in scatola. I prezzi e le durate di verdura, latticini e dispensa sono stime prudenti. L’app è pensata per adulti sani: in gravidanza, allattamento, sotto i 18 anni, con malattie, farmaci o disturbi alimentari serve un professionista.</p></section>
  <section class="card"><div class="head"><div><h2>Fonti</h2><p>Per ognuna trovi che cosa ne usa l’app e come è stata controllata.</p></div></div><ul class="sources">${Object.values(SOURCES).map(s=>`<li><a href="${s.u}" target="_blank" rel="noopener">${s.t}</a><p>${s.d}</p><small>${CK[s.check]}</small></li>`).join('')}</ul></section>
  <section class="card"><details class="more"><summary>Valori nutrizionali di tutti gli ingredienti (per 100 g)</summary><div class="scroll"><table><thead><tr><th>Ingrediente</th><th>Voce USDA</th><th>NDB</th><th>kcal</th><th>Prot.</th><th>Carb.</th><th>Grassi</th><th>Fibra</th></tr></thead><tbody>${Object.values(ING).map(i=>`<tr><td>${i.name}</td><td>${esc(i.usda)}</td><td>${i.ndb}</td><td>${nf(i.n.kcal)}</td><td>${nf(i.n.p,1)}</td><td>${nf(i.n.c,1)}</td><td>${nf(i.n.f,1)}</td><td>${nf(i.n.fiber,1)}</td></tr>`).join('')}</tbody></table></div></details></section>`}

/* ---------- finestra di dettaglio ---------- */
let dlgCtx=null;
const close='<button class="x big" data-act="close" aria-label="Chiudi">×</button>';
function openDlg(html){const d=$('#dlg');$('#dlgBody').innerHTML=html;if(!d.open)d.showModal();d.scrollTop=0}
const findMeal=k=>S.plan&&S.plan.meals.find(m=>m.day+m.slot===k);
function recipeHTML(r,am,n,share,k){const m=k&&findMeal(k),p=eff(),t=E.targets(p),scale=k?m.mult*p.people:dlgCtx.mult*p.people,fav=S.prefs.fav.includes(r.id),ban=S.prefs.ban.includes(r.id),e=k&&sim.meals[k];
  return `${close}<div class="rh">${art(r)}<div>${k?`<small>${WD[E.weekday(E.addDays(S.plan.start,m.day))]}, ${E.SLOT_NAME[m.slot].toLowerCase()}</small>`:''}<h2 id="dlgTitle">${esc(r.title)}</h2><p>${r.min} min · ${['','Facile','Intermedia','Impegnativa'][r.difficulty]} · ${plural(p.people,'persona','persone')}</p></div></div>
  ${r.notes?`<p class="note">Versione adattata: ${esc(r.notes.join(', '))}. Dove i passaggi citano l’originale, usa il sostituto e segui i tempi della sua confezione.</p>`:''}${e&&e.missing.length&&!m.done?`<p class="note bad">Ti manca: ${e.missing.map(([id,q])=>esc(qtyName(id,q))).join(', ')}.</p>`:''}
  <div class="row acts">${k?`<button class="btn ${m.done?'':'pri'}" data-act="cook" data-v="${k}">${m.done?'Annulla cucinato':'Cucinato'}</button>${m.done?'':`<button class="btn" data-act="swap" data-v="${k}">Cambia piatto</button><button class="btn" data-act="lock" data-v="${k}" aria-pressed="${!!m.lock}">${m.lock?'Sblocca':'Blocca'}</button>`}`:''}<button class="btn" data-act="fav" data-v="${r.id}" aria-pressed="${fav}">${fav?'♥ Preferita':'♡ Preferita'}</button><button class="btn" data-act="ban" data-v="${r.id}" aria-pressed="${ban}">${ban?'Riammetti':'Non proporla più'}</button></div>
  <div class="cols"><div><h3>Ingredienti</h3><ul class="ing">${am.map(([id,q])=>`<li><span aria-hidden="true">${ING[id].icon}</span>${ING[id].name}<b>${qty(id,q)}</b></li>`).join('')}${m&&m.fruit?`<li><span aria-hidden="true">${ING[m.fruit].icon}</span>${ING[m.fruit].name} a fine pasto<b>${qty(m.fruit,E.FRUIT[m.fruit]*p.people)}</b></li>`:''}</ul></div>
  <div><h3>Preparazione</h3><ol class="steps">${r.steps.map(s=>`<li><label><input type="checkbox"><span>${esc(E.renderStep(s,scale))}</span></label></li>`).join('')}</ol></div></div>
  <h3>Nutrizione per persona</h3><p class="muted">${share?'Confronto con la quota di questo pasto nella tua giornata.':'Confronto con un pranzo del tuo profilo.'}</p>${meters(n,share||E.shares(p).l,t)}`}
function showMeal(k){const m=findMeal(k),e=sim.meals[k];if(!m||!e)return;dlgCtx={k};openDlg(recipeHTML(e.r,e.am,e.n,E.shares(eff())[m.slot],k))}
function showRec(id){const p=eff(),q=Object.assign({},p,{ban:[]}),r=E.recipe(id,q),slot=r.slot==='breakfast'?'b':'l',mult=E.portion(r,slot,p,E.targets(p)),am=E.amounts(r,mult,p);dlgCtx={rec:id,mult};openDlg(recipeHTML(r,am,E.nutrition(am,p.people),E.shares(p)[slot],null))}
function showDay(i){const d=sim.days[i],t=sim.targets;dlgCtx=null;const w=PROFILES[S.prefs.profile].w,parts=Object.entries(d.score.parts).filter(([k])=>w[k]).sort((a,b)=>a[1]-b[1]);
  openDlg(`${close}<div class="rh">${ring(d.score.score,`Punteggio ${d.score.score} su 100`,72)}<div><h2 id="dlgTitle">${WD[d.wd]}</h2><p>${grade(d.score.score)} per ${plural(d.home.length,'pasto','pasti')} a casa, pari al ${nf(d.share*100)} % della giornata.</p></div></div>${meters(d.n,d.share,t)}
  <h3>Da dove viene il punteggio</h3><ul class="parts">${parts.map(([k,v])=>`<li><span>${E.LABEL[k]}</span><b>${nf(v*100)} %</b><small>peso ${nf(w[k],1)}</small></li>`).join('')}</ul>`)}
function showSwap(k){const day=Number(k[0]),slot=k[1],L=E.alternatives(S.plan.meals,S.items,eff(),S.plan.start,day,slot,10);dlgCtx={k,alts:L};
  openDlg(`${close}<h2 id="dlgTitle">Cambia ${E.SLOT_NAME[slot].toLowerCase()} di ${WD[E.weekday(E.addDays(S.plan.start,day))].toLowerCase()}</h2><p class="muted">Prima ciò che puoi fare senza comprare e senza togliere ingredienti agli altri pasti.</p><div class="alts">${L.map((a,i)=>`<button class="alt" data-act="pick" data-v="${i}">${art(a.r)}<span><b>${esc(a.r.title)}</b><small>${a.r.min} min · giornata ${a.score}/100</small>${a.missing.length?`<span class="chip warn">compra ${esc(a.missing.slice(0,2).map(([id])=>ING[id].name.toLowerCase()).join(', '))}${a.missing.length>2?` +${a.missing.length-2}`:''}</span>`:'<span class="chip ok">hai tutto</span>'}</span></button>`).join('')||'<p>Nessuna alternativa con i filtri attuali.</p>'}</div>`)}

/* ---------- render ---------- */
const VIEWS={menu:viewMenu,spesa:viewSpesa,ricette:viewRicette,profilo:viewProfilo,fonti:viewFonti};
function render(){const a=document.activeElement,fk=a&&a.dataset&&(a.dataset.act?`[data-act="${a.dataset.act}"][data-v="${a.dataset.v}"]`:a.dataset.pref?`[data-pref="${a.dataset.pref}"]`:null);
  $('#view').innerHTML=VIEWS[view]();
  document.querySelectorAll('#tabs a').forEach(x=>{if(x.hash==='#'+view)x.setAttribute('aria-current','page');else x.removeAttribute('aria-current')});
  const n=S.items.filter(i=>i.buy&&!i.got).length,b=$('#buyBadge');b.hidden=!n;b.textContent=n;
  if(fk&&!$('#dlg').open){const el=$('#view '+fk);if(el)el.focus({preventScroll:true})}
  if(view==='spesa')fillCards()}
let toastT;function toast(msg,undoState){const t=$('#toast');undo=undoState||null;t.innerHTML=`<span>${esc(msg)}</span>${undo?'<button data-act="undo">Annulla</button>':''}`;t.hidden=false;clearTimeout(toastT);toastT=setTimeout(()=>{t.hidden=true},undo?8000:4000)}
function route(){const v=location.hash.slice(1);view=VIEWS[v]?v:'menu';render();scrollTo(0,0)}

/* ---------- eventi ---------- */
const item=u=>S.items.find(i=>i.uid===u);
const cartText=()=>`Spesa Gnam\n`+groupBy(S.items.filter(i=>i.buy&&!i.got)).map(([g,L])=>`\n${g}\n`+L.map(i=>`- ${ING[i.id].name}: ${ING[i.id].unit==='pz'?i.qty+' pz':qty(i.id,i.qty)}`).join('\n')).join('\n');
const download=(name,txt)=>{const a=document.createElement('a');a.href=URL.createObjectURL(new Blob([txt],{type:'application/json'}));a.download=name;a.click();setTimeout(()=>URL.revokeObjectURL(a.href),1e3)};
const toggle=(k,v)=>{const L=S.prefs[k];S.prefs[k]=L.includes(v)?L.filter(x=>x!==v):L.concat(v)};
const ACT={
 quick(){S.mode='balanced';generate();commit('Settimana pronta')},
 regen(){const u=snap();S.seed++;generate();commit('Nuova combinazione pronta',u)},
 newweek(){S.plan=null;S.seed++;generate();commit('Nuova settimana pronta')},
 fill(){const u=snap();S.fill=true;generate('keep');commit('Ho aggiunto alla lista ciò che manca',u)},
 print(){window.print()},
 out(v){const o=S.prefs.out;if(o[v])delete o[v];else o[v]=1;if(S.plan)generate('keep');commit()},
 outday(v){const sl=S.prefs.breakfast?E.SLOTS:['l','d'],all=sl.every(s=>S.prefs.out[v+s]);for(const s of E.SLOTS)if(all)delete S.prefs.out[v+s];else S.prefs.out[v+s]=1;if(S.plan)generate('keep');commit()},
 preset(v){const u=S.plan?snap():null;S.mode=v;S.fill=false;S.plan=S.plan&&S.plan.meals.some(m=>m.done||m.lock)?S.plan:null;generate();commit(`Spesa ${PRESETS[v].name.toLowerCase()} pronta: menù e lista aggiornati`,u)},
 home(){const u=snap();S.mode='home';S.fill=false;S.items=homeItems();generate();location.hash='#menu';commit('Menù con quello che hai',u)},
 metric(v){metric=v;render()},
 open:showMeal,day:v=>showDay(Number(v)),swap:showSwap,rec:showRec,
 close(){$('#dlg').close()},
 pick(v){const a=dlgCtx.alts[Number(v)],u=snap(),k=dlgCtx.k;S.plan.meals=S.plan.meals.filter(m=>m.day+m.slot!==k).concat(Object.assign({},a.m,{lock:true}));if(a.missing.length&&S.mode==='home')S.fill=true;generate('keep');$('#dlg').close();commit(a.missing.length?'Piatto cambiato, lista della spesa aggiornata':'Piatto cambiato',u)},
 lock(v){const m=findMeal(v);if(m.lock)delete m.lock;else m.lock=true;commit();showMeal(v)},
 cook(v){const m=findMeal(v),u=snap();if(m.done){S.items=E.uncook(m.used,S.items);delete m.done;delete m.used}else{const r=E.cook(m,S.items,eff(),S.plan.start);S.items=r.items;m.done=true;m.used=r.used}$('#dlg').close();commit(m.done?'Segnato come cucinato, dispensa aggiornata':'Ingredienti rimessi in dispensa',u)},
 fav(v){toggle('fav',v);if(S.prefs.fav.includes(v))S.prefs.ban=S.prefs.ban.filter(x=>x!==v);commit();dlgCtx.k?showMeal(dlgCtx.k):showRec(v)},
 ban(v){const u=snap();toggle('ban',v);S.prefs.fav=S.prefs.fav.filter(x=>x!==v);if(S.plan&&S.prefs.ban.includes(v)&&S.plan.meals.some(m=>m.rid===v&&!m.done)){S.plan.meals=S.plan.meals.filter(m=>m.rid!==v||m.done);generate('keep')}$('#dlg').close();commit(S.prefs.ban.includes(v)?'Non la proporrò più':'Ricetta riammessa',u)},
 profile(v){S.prefs.profile=v;prefChanged()},
 avoid(v){toggle('avoid',v);prefChanged()},like(v){toggle('dislikes',v);prefChanged()},
 del(v){const u=snap();S.items=S.items.filter(i=>i.uid!==v);commit('Eliminato',u)},
 stow(){for(const i of S.items)if(i.got){delete i.buy;delete i.got;delete i.manual}commit('Spostato in dispensa: controlla le date sulle etichette')},
 freezeall(v){const i=item(v);i.frozen=true;delete i.opened;i.expiry=E.addDays(E.today(),ING[i.id].freeze);commit(`${ING[i.id].name}: in freezer`)},
 thaw(v){const i=item(v);delete i.frozen;i.expiry=E.addDays(E.today(),Math.max(1,ING[i.id].open||1));commit(`${ING[i.id].name}: da usare entro domani o dopodomani`)},
 opened(v){item(v).opened=E.today();commit(`Aperto oggi: da usare entro ${ING[item(v).id].open} giorni`)},
 freeze(v,el){const i=item(v),q=Math.min(i.qty,Number(el.dataset.q)),u=snap();delete i.buy;delete i.got;if(i.qty-q>1e-6)i.qty-=q;else S.items=S.items.filter(x=>x!==i);S.items.push(E.newItem(i.id,q,E.today(),{frozen:true,expiry:E.addDays(E.today(),ING[i.id].freeze)}));commit('In freezer',u)},
 findrec(v){recF={q:ING[v].name.toLowerCase(),f:''};location.hash='#ricette'},
 recf(v){recF.f=recF.f===v?'':v;render()},
 async share(){const t=cartText();try{if(navigator.share){await navigator.share({text:t});return}await navigator.clipboard.writeText(t);toast('Lista copiata')}catch(e){if(e.name!=='AbortError')toast('Copia non riuscita: usa Stampa dal menù')}},
 export(){download('gnam-dati.json',JSON.stringify(S,null,1))},
 reset(){if(!confirm('Cancello profilo, dispensa e menù da questo browser?'))return;S=fresh();localStorage.removeItem(OLD);commit('Tutto cancellato')},
 undo(){if(!undo)return;S=clean(JSON.parse(undo));undo=null;$('#toast').hidden=true;commit()},
 sug(v){choose(v)}
};
document.addEventListener('click',e=>{const b=e.target.closest('[data-act]');if(!b){if(e.target.id==='dlg')e.target.close();if(!e.target.closest('.grow'))hideSug();return}if(/^(INPUT|SELECT)$/.test(b.tagName))return;ACT[b.dataset.act](b.dataset.v,b)});
document.addEventListener('change',e=>{const el=e.target,a=el.dataset.act,k=el.dataset.pref;
  if(a==='got'){const i=item(el.dataset.v);if(el.checked){i.got=true;const st=startDay();if(E.today()>=st)i.expiry=E.addDays(E.today(),ING[i.id].shelf)}else delete i.got;commit()}
  else if(a==='exp'){if(isDate(el.value)){item(el.dataset.v).expiry=el.value;commit()}}
  else if(a==='dislike'){if(ING[el.value]){toggle('dislikes',el.value);prefChanged()}}
  else if(k){let v=el.type==='checkbox'?el.checked:el.value;if(['age','weight','height','people','difficulty','maxMin','pal'].includes(k))v=v===''?null:Number(v);if(k==='start'&&!isDate(v))v=null;
    if(k==='start'&&S.plan&&!S.plan.meals.some(m=>m.done))S.plan.start=v||E.today();
    S.prefs[k]=v;S.prefs=E.prefs(S.prefs);prefChanged()}
  else if(el.id==='imp'&&el.files[0])el.files[0].text().then(t=>{const u=snap();S=clean(JSON.parse(t));commit('Copia ripristinata',u)}).catch(()=>toast('Questo file non è una copia di Gnam.'));
});
const hideSug=()=>{const s=$('#sug');if(s){s.hidden=true;$('#aName').setAttribute('aria-expanded','false')}};
let chosen=null;
function choose(id){chosen=id;$('#aName').value=ING[id].name;const u=E.unitsFor(id);$('#aUnit').innerHTML=u.map(x=>`<option>${x}</option>`).join('');$('#aQty').value=ING[id].pack;$('#aExp').value=E.addDays(E.today(),ING[id].shelf);hideSug();$('#aErr').textContent='';$('#aQty').focus();$('#aQty').select()}
document.addEventListener('input',e=>{if(e.target.id==='recQ'){recF.q=e.target.value;$('#recOut').innerHTML=recGrid()}
  if(e.target.id==='aName'){chosen=null;const L=E.suggest(e.target.value),s=$('#sug');s.innerHTML=L.map(id=>`<button type="button" role="option" data-act="sug" data-v="${id}">${ING[id].icon} ${ING[id].name}</button>`).join('');s.hidden=!L.length;e.target.setAttribute('aria-expanded',String(!!L.length))}});
document.addEventListener('keydown',e=>{if(e.key==='Escape')hideSug();if(e.key==='ArrowDown'&&e.target.id==='aName'){const b=$('#sug button');if(b){e.preventDefault();b.focus()}}
  else if((e.key==='ArrowDown'||e.key==='ArrowUp')&&e.target.closest&&e.target.closest('#sug')){e.preventDefault();const n=e.key==='ArrowDown'?e.target.nextElementSibling:e.target.previousElementSibling;(n||$('#aName')).focus()}});
document.addEventListener('submit',e=>{if(e.target.id!=='addForm')return;e.preventDefault();const err=$('#aErr'),id=chosen||E.resolve($('#aName').value);
  if(!id){err.textContent='Scegli un ingrediente dai suggerimenti.';return}
  if(!chosen){choose(id);err.textContent='Controlla quantità e scadenza, poi aggiungi.';return}
  const q=E.toBase(id,Number($('#aQty').value),$('#aUnit').value);if(!(q>0)){err.textContent='Inserisci una quantità maggiore di zero.';return}
  const exp=$('#aExp').value;addTo=$('#aTo').value;chosen=null;
  S.items.push(E.newItem(id,q,E.today(),Object.assign({expiry:isDate(exp)?exp:E.addDays(E.today(),ING[id].shelf)},addTo==='buy'?{buy:true,manual:true}:{})));commit(`${ING[id].name} aggiunto`);$('#aName').focus()});
addEventListener('hashchange',route);
// se l'app resta aperta oltre mezzanotte, date e scadenze si aggiornano
let day=E.today();document.addEventListener('visibilitychange',()=>{if(!document.hidden&&E.today()!==day){day=E.today();refresh();render()}});
refresh();route();save();
})();
