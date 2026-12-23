// node --test test/
const test=require('node:test'),A=require('node:assert/strict');
const E=require('../engine.js'),D=require('../data.js'),{ING,PRESETS,PROFILES,SOURCES}=D;
const st=E.today(),near=(a,b,t,m)=>A.ok(Math.abs(a-b)<=t,`${m||''} ${a} vs ${b}`);
const go=(preset,prefs={},o={})=>{const r=E.plan({items:[],prefs:{start:st,...prefs},preset,buy:true,seed:1,tries:6,...o});const items=(o.items||[]).concat(E.buysToItems(r.buys,st));return {r,items,p:r.prefs,sim:E.simulate(r.meals,items,r.prefs,st)}};
// controllo indipendente: ogni prelievo entro la data o dal freezer, mai più di quanto c'è
function audit({sim,items},label){
  for(const [k,e] of Object.entries(sim.meals)){A.equal(e.missing.length,0,`${label} ${k} manca ${JSON.stringify(e.missing)}`)}
  for(const it of items){const u=sim.used[it.uid]||[],end=E.diffDays(st,it.expiry);A.ok(u.reduce((s,x)=>s+x.q,0)<=it.qty+1e-3,label+' consumo oltre la scorta '+it.id);
    for(const x of u){if(x.day>end){A.ok(x.frozen&&ING[it.id].freeze>0,`${label} ${it.id} usato il giorno ${x.day}, scade ${end}`);A.ok(x.day<=end+ING[it.id].freeze)}}}
}
test('dati: ingredienti, ricette, fonti coerenti',()=>{
  const ids=new Set();
  for(const r of E.RECIPES){A.ok(!ids.has(r.id),'doppione '+r.id);ids.add(r.id);A.ok(r.steps.length>=3&&r.min>0&&[1,2,3].includes(r.difficulty),r.id);
    const s=new Set();for(const [id,q] of r.ingredients){A.ok(ING[id],r.id+' '+id);A.ok(q>0);A.ok(!s.has(id),r.id+' ripete '+id);s.add(id)}
    const n=E.nutrition(r.ingredients);if(r.slot==='main'){A.ok(n.kcal>430&&n.kcal<900,r.id+' '+n.kcal);A.ok(n.p>=15,r.id+' p '+n.p)}else A.ok(n.kcal>230&&n.kcal<500,r.id+' '+n.kcal)}
  for(const p of Object.values(PROFILES)){A.ok(p.src.length);for(const s of p.src)A.ok(SOURCES[s],s)}
  for(const i of Object.values(ING)){const e=4*i.n.p+4*i.n.c+9*i.n.f+2*i.n.fiber;if(i.group!=='herb_spice'&&i.n.kcal>30)A.ok(Math.abs(e-i.n.kcal)<Math.max(30,i.n.kcal*.25),`${i.id} energia ${i.n.kcal} stimata ${e}`)}
});
test('regressioni della v11',()=>{
  near(E.nutrition([['eggs',2]]).kcal,143,1,'due uova');            // prima valevano 1/100
  A.ok(ING.bellpepper.n.kcal<40&&ING.blackpepper.n.kcal>200);      // peperoni diventavano pepe
  A.equal(E.resolve(''),null);A.equal(E.resolve('latte di mandorla'),null);A.equal(E.resolve('peperoni'),'bellpepper');A.equal(E.resolve('pepe'),'blackpepper');A.equal(E.resolve('burro di noccioline'),'peanutbutter');
  A.equal(E.toBase('chicken',1,'kg'),1000);A.equal(E.toBase('eggs',100,'g'),2);A.equal(E.toBase('chicken',1,'pz'),null);
});
test('date locali, anche con cambio d’ora',()=>{
  A.equal(E.addDays('2026-10-24',2),'2026-10-26');A.equal(E.addDays('2026-03-28',2),'2026-03-30');A.equal(E.diffDays('2026-03-28','2026-03-30'),2);A.equal(E.weekday('2026-12-21'),0);
  const d=new Date();A.equal(E.today(),`${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,'0')}-${String(d.getDate()).padStart(2,'0')}`);
  for(const [tz,t] of [['Europe/Rome','2026-06-10T22:30:00Z'],['America/New_York','2026-06-11T02:00:00Z']]){const out=require('child_process').execFileSync(process.execPath,['-e',`const R=Date;global.Date=class extends R{constructor(...a){a.length?super(...a):super('${t}')}};console.log(require('./engine.js').today())`],{cwd:__dirname+'/..',env:{...process.env,TZ:tz}}).toString().trim();A.equal(out,tz==='Europe/Rome'?'2026-06-11':'2026-06-10')}
});
for(const k in PRESETS)test('stile '+k+': settimana completa e scadenze rispettate',()=>{for(const seed of [1,2,3])for(const freezer of [true,false]){const x=go(k,{freezer},{seed});audit(x,`${k} seed${seed} fz${freezer}`);
  const rs=x.r.meals.map(m=>m.rid);A.equal(rs.filter(Boolean).length,14,k);A.equal(new Set(rs).size,14);if(!freezer)A.equal(x.sim.freeze.length,0);
  for(const d of x.sim.days)A.ok(d.score.score>=70,`${k} ${d.score.score}`);if(PRESETS[k].min)for(const e of Object.values(x.sim.meals))A.ok(e.r.min<=PRESETS[k].min)}});
for(const k in PROFILES)test('profilo '+k,()=>{for(const b of [{sex:'f',weight:55,height:162,age:30},{sex:'m',weight:95,height:180,age:50}]){const x=go('balanced',{profile:k,personal:true,breakfast:true,...b},{tries:8});audit(x,k);const t=x.sim.targets;A.equal(x.r.meals.filter(m=>m.rid).length,21);
  const avg=f=>x.sim.days.reduce((s,d)=>s+f(d.n)/d.share,0)/7;near(avg(n=>n.kcal)/t.kcal,1,.1,k+' kcal');A.ok(avg(n=>n.p)>=t.prot*.9,`${k} proteine ${avg(n=>n.p)} / ${t.prot}`);A.ok(avg(n=>n.fiber)>=t.fiber*.95,k+' fibra');// oltre le 3000 kcal il limite di 5 g non è sempre raggiungibile con cibi salati di loro: controllo la densità, e l'app lo dichiara
  if(t.kcal>3000)A.ok(t.notes.some(n=>n.includes('5 g')));A.ok(avg(E.salt)<=Math.max(t.salt*1.2,t.kcal>3000?t.kcal/1000*2:0),`${k} sale ${avg(E.salt)}`);
  for(const d of x.sim.days)A.ok(d.score.score>=75,k+' '+d.score.score)}});
test('fabbisogni: formule e limiti di sicurezza',()=>{
  const t=E.targets({personal:true,sex:'m',weight:80,height:180,age:30});near(t.ree,1780,1);near(t.kcal,1780*1.6,2);
  const w=E.targets({profile:'weight',personal:true,sex:'f',weight:85,height:165,age:40});near(w.kcal,Math.max(w.ree,(10*85+6.25*165-200-161)*1.4-500),2);A.ok(w.kcal>=1200);
  const thin=E.targets({profile:'weight',personal:true,sex:'f',weight:55,height:168,age:30});near(thin.kcal,thin.ree*1.4,2);A.ok(thin.notes.length);
  near(E.targets({profile:'strength',personal:true,sex:'m',weight:80,height:180}).prot,128,1);A.ok(E.targets({profile:'endurance',personal:true,sex:'m',weight:70,height:178,age:30}).carb[0]>=349);
  A.ok(E.targets({age:'boh',weight:-4,profile:'x',personal:true}).kcal>1000);
});
test('diete e allergeni non trapelano mai',()=>{const bad={vegan:['poultry','red_meat','fish','egg','dairy'],vegetarian:['poultry','red_meat','fish'],pescatarian:['poultry','red_meat']};
  for(const diet in bad)for(const k of ['balanced','plus','vegan']){const x=go(k,{diet,breakfast:true});audit(x,diet);for(const e of Object.values(x.sim.meals))for(const [id] of e.am)A.ok(!bad[diet].includes(ING[id].group),diet+' '+e.r.id+' '+id)}
  for(const a of Object.keys(D.ALLERGENS)){const x=go('balanced',{avoid:[a],breakfast:true});audit(x,a);A.equal(x.r.meals.filter(m=>m.rid).length,21,'allergene '+a);for(const i of x.items)A.ok(!ING[i.id].al.includes(a),a+' '+i.id)}
  const x=go('vegan',{avoid:['g','s','n','p','t','c']});audit(x,'multi');A.ok(x.r.meals.filter(m=>m.rid).length>=10);
  const y=go('balanced',{dislikes:['tomato','passata']});for(const i of y.items)A.ok(!['tomato','passata'].includes(i.id));
});
test('giorni fuori: niente pasti, niente acquisti in più',()=>{const wd=n=>E.weekday(E.addDays(st,n)),out={};for(const d of [1,4])for(const s of ['b','l','d'])out[wd(d)+s]=1;out[wd(2)+'d']=1;
  const x=go('balanced',{out});audit(x,'fuori');A.equal(x.r.meals.length,9);A.ok(!x.r.meals.some(m=>m.day===1||m.day===4||(m.day===2&&m.slot==='d')));A.ok(x.sim.days[1].allOut&&x.sim.days[1].score===null);
  near(x.sim.days[2].share,.4,1e-9);A.ok(E.usedCost(x.sim)<E.usedCost(go('balanced').sim));
  const all={};for(let i=0;i<7;i++)for(const s of ['l','d'])all[i+s]=1;const z=go('balanced',{out:all});A.equal(z.r.meals.length,0);A.equal(z.items.length,0);
});
test('scade prima, si usa prima; i giorni fuori anticipano l’uso',()=>{
  const items=[E.newItem('salmon',150,st,{expiry:E.addDays(st,2)}),E.newItem('spinach',250,st,{expiry:E.addDays(st,2)})];const out={};for(const d of [1,2])for(const s of ['l','d'])out[E.weekday(E.addDays(st,d))+s]=1;
  const x=go('balanced',{out,freezer:false},{items,tries:14});audit(x,'urgente');const u=x.sim.used[items[0].uid];A.ok(u&&u.every(m=>m.day===0),'salmone usato oggi');
  const lots=[E.newItem('chicken',300,st,{expiry:E.addDays(st,2),uid:'b'}),E.newItem('chicken',300,st,{expiry:st,uid:'a'})],p=E.prefs({freezer:false}),s=E.makeStock(lots,st,p);A.equal(E.available(s,'chicken',0),600);A.equal(E.available(s,'chicken',1),300);A.equal(E.take(s,'chicken',100,0)[0].uid,'a');
});
test('scaduti: mai carne o uova, tolleranza solo per il secco',()=>{const y=E.addDays(st,-1),p=E.prefs({});for(const id of ['chicken','eggs','yogurt','bread','tofu'])A.equal(E.available(E.makeStock([E.newItem(id,500,st,{expiry:y})],st,p),id,0),0,id);
  A.equal(E.available(E.makeStock([E.newItem('pasta',500,st,{expiry:y})],st,p),'pasta',0),500);A.equal(E.available(E.makeStock([E.newItem('pasta',500,st,{expiry:E.addDays(st,-40)})],st,p),'pasta',0),0)});
test('confezioni aperte durano meno',()=>{const p=E.prefs({freezer:false}),s=E.makeStock([E.newItem('chickpeas',480,st)],st,p);E.take(s,'chickpeas',100,0);A.equal(E.available(s,'chickpeas',3),380);A.equal(E.available(s,'chickpeas',4),240);
  E.take(s,'chickpeas',300,3);A.equal(E.available(s,'chickpeas',4),80,'una sola confezione aperta alla volta');
  const o=E.makeStock([E.newItem('milk',300,st,{opened:E.addDays(st,-2)})],st,p);A.equal(E.available(o,'milk',1),300);A.equal(E.available(o,'milk',2),0)});
test('cucinato e annulla sono simmetrici',()=>{const x=go('balanced',{people:2}),sum=I=>{const o={};for(const i of I)o[i.id]=(o[i.id]||0)+i.qty;return o};const [a,b]=x.r.meals;
  const c1=E.cook(a,x.items,x.p,st),c2=E.cook(b,c1.items,x.p,st);A.ok(E.cost(c2.items)<E.cost(c1.items)&&E.cost(c1.items)<E.cost(x.items));
  const u=E.uncook(c1.used,c2.items),v=E.uncook(c2.used,u),s0=sum(x.items),s1=sum(v);for(const k in s0)near(s1[k],s0[k],1e-6,k);
  a.done=true;const sim=E.simulate(x.r.meals,c1.items,x.p,st);for(const [k,e] of Object.entries(sim.meals))A.equal(e.missing.length,0,k)});
test('tenere i pasti conserva il menù; alternative valide',()=>{const x=go('balanced');const keep=x.r.meals.slice(2),r=E.plan({items:[],prefs:x.p,preset:'balanced',buy:true,keep,tries:5});for(const m of keep)A.equal(r.meals.find(y=>y.day===m.day&&y.slot===m.slot).rid,m.rid);A.equal(new Set(r.meals.map(m=>m.rid)).size,14);
  const alt=E.alternatives(x.r.meals,x.items,x.p,st,3,'l');A.ok(alt.length>=5);for(const a of alt)A.ok(!x.r.meals.some(m=>m.rid===a.r.id))});
test('solo ciò che ho: non inventa ingredienti',()=>{const items=[E.newItem('pasta',500,st),E.newItem('passata',700,st),E.newItem('eggs',6,st)];const r=E.plan({items,prefs:{start:st,staples:true},buy:false});A.deepEqual(r.buys,{});const s=E.simulate(r.meals,items,r.prefs,st);for(const e of Object.values(s.meals))A.equal(e.missing.length,0);A.ok(r.meals.some(m=>!m.rid))});
test('prezzi: Smart tra le più economiche, Plus più cara',()=>{const m=k=>{let s=0;for(const seed of [1,2,3,4,5])s+=E.cost(go(k,{},{seed}).items);return s/5};const a=m('smart');A.ok(a<m('balanced'));A.ok(a<m('plus'));A.ok(m('balanced')<m('plus'))});
test('settimana futura e più persone',()=>{const s=E.addDays(st,4),r=E.plan({items:[],prefs:{start:s,people:4},preset:'plus',buy:true});const it=E.buysToItems(r.buys,s),x=E.simulate(r.meals,it,r.prefs,s);for(const e of Object.values(x.meals))A.equal(e.missing.length,0);near(x.days[0].n.kcal/(x.targets.kcal*.75),1,.2)});
test('i titoli seguono i sostituti e i pasti bloccati rispettano le nuove allergie',()=>{
  for(const r of E.pool(E.prefs({avoid:['g']})))A.ok(!/bulgur|cous ?cous|farro|\borzo|integrali|pasta integrale|pane integrale/i.test(r.title),r.title);
  for(const r of E.pool(E.prefs({diet:'vegan'})))A.ok(!/parmigiano|feta|yogurt greco/i.test(r.title),r.title);
  for(const a of Object.keys(D.ALLERGENS)){const x=go('balanced',{},{tries:2}),r=E.plan({items:x.items,prefs:{start:st,avoid:[a]},preset:'balanced',buy:true,keep:x.r.meals.map(m=>({...m,lock:true})),tries:2});
    const s=E.simulate(r.meals,x.items.concat(E.buysToItems(r.buys,st)),r.prefs,st);for(const e of Object.values(s.meals))for(const [id] of e.am||[])A.ok(!ING[id].al.includes(a),a+' '+id)}});
