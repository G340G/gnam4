// Prova l'interfaccia in Chromium. Richiede Playwright: node test/browser.test.cjs
const {chromium}=require('playwright'),A=require('node:assert/strict'),path=require('path');
const URL='file://'+path.resolve(__dirname,'../index.html');let n=0;const ok=(c,m)=>{A.ok(c,m);n++};
(async()=>{const b=await chromium.launch(),err=[];
const open=async(o={},init)=>{const c=await b.newContext({viewport:{width:1200,height:900},locale:'it-IT',timezoneId:'Europe/Rome',...o});if(init)await c.addInitScript(init);const p=await c.newPage();p.on('pageerror',e=>err.push(e.message));p.on('console',m=>m.type()==='error'&&err.push(m.text()));p.on('dialog',d=>d.accept());await p.goto(URL);return p};
const S=p=>p.evaluate(()=>JSON.parse(localStorage.getItem('gnam-v12-state')));const tab=async(p,h)=>{await p.evaluate(h=>{location.hash=h},h);await p.waitForTimeout(80)};
const act=(p,a,v)=>p.locator(`[data-act="${a}"]${v===undefined?'':`[data-v="${v}"]`}`).first().click();
const p=await open();let s;
await act(p,'quick');s=await S(p);ok(s.plan.meals.length===14,'14 pasti');
// giorno fuori e ritorno
const wd=await p.evaluate(()=>GNAM_ENGINE.weekday(GNAM_ENGINE.addDays(GNAM_ENGINE.today(),2)));
await act(p,'outday',wd);s=await S(p);ok(s.plan.meals.length===12&&!s.plan.meals.some(m=>m.day===2),'giorno fuori');
await act(p,'outday',wd);s=await S(p);ok(s.plan.meals.length===14,'giorno rimesso');
await act(p,'out',wd+'d');s=await S(p);ok(s.plan.meals.length===13,'solo cena fuori');await p.reload();s=await S(p);ok(s.prefs.out[wd+'d'],'resta dopo il ricaricamento');
// blocco, cambio, cucinato, annulla
const first=p.locator('.meal[data-act=open]').first();await first.click();await act(p,'lock');s=await S(p);ok(s.plan.meals.some(m=>m.lock),'bloccato');const lk=s.plan.meals.find(m=>m.lock);await p.keyboard.press('Escape');
await act(p,'regen');s=await S(p);ok(s.plan.meals.find(m=>m.day===lk.day&&m.slot===lk.slot).rid===lk.rid,'il blocco regge alla rigenerazione');
await p.locator('.meal[data-act=open]').nth(2).click();await act(p,'swap');await p.waitForTimeout(300);await p.screenshot({path:process.env.SHOTS?process.env.SHOTS+'/swap.png':undefined});const bef=JSON.stringify((await S(p)).plan);await act(p,'pick',0);ok(JSON.stringify((await S(p)).plan)!==bef,'piatto cambiato');
const qty=s=>s.items.reduce((a,i)=>a+i.qty,0);const q0=qty(await S(p));await first.click();await act(p,'cook');s=await S(p);ok(qty(s)<q0&&s.plan.meals.some(m=>m.done),'cucinato scala la dispensa');
await first.click();await act(p,'cook');s=await S(p);ok(Math.abs(qty(s)-q0)<1e-6,'annullare rimette tutto');
await act(p,'day',0);await p.waitForTimeout(100);if(process.env.SHOTS)await p.screenshot({path:process.env.SHOTS+'/day.png'});ok(await p.locator('#dlg[open]').count()===1,'dettaglio giorno');await p.keyboard.press('Escape');
// spesa: sconosciuto, kg, preso, dispensa, freezer
await tab(p,'spesa');await p.fill('#aName','xyzzy');await p.click('#addForm button[type=submit], #addForm button:not([type=button])');ok((await p.textContent('#aErr')).length>5,'ingrediente sconosciuto rifiutato');
await p.fill('#aName','petto di pollo');await p.waitForTimeout(100);await p.locator('#sug button').first().click();await p.fill('#aQty','0.5');await p.selectOption('#aUnit','kg');await p.selectOption('#aTo','home');const c0=(await S(p)).items.length;await p.locator('#addForm').evaluate(f=>f.requestSubmit());s=await S(p);ok(s.items.length===c0+1&&s.items.at(-1).id==='chicken'&&s.items.at(-1).qty===500,'0,5 kg = 500 g');
await act(p,'freezeall',s.items.at(-1).uid);s=await S(p);ok(s.items.at(-1).frozen,'in freezer');await act(p,'thaw',s.items.at(-1).uid);s=await S(p);ok(!s.items.at(-1).frozen,'scongelato');
await act(p,'got');await act(p,'stow');s=await S(p);ok(s.items.filter(i=>!i.buy).length>=2,'riposto in dispensa');
const buys=s.items.filter(i=>i.buy).length;await tab(p,'menu');await act(p,'regen');s=await S(p);ok(s.items.some(i=>!i.buy),'la dispensa sopravvive alla rigenerazione');
// cambio stile per tutti
await tab(p,'spesa');for(const k of await p.evaluate(()=>Object.keys(GNAM_DATA.PRESETS))){await act(p,'preset',k);s=await S(p);ok(s.mode===k&&s.plan.meals.length===13&&s.plan.meals.every(m=>m.rid),'stile '+k)}
// profili e allergie
await tab(p,'profilo');for(const k of await p.evaluate(()=>Object.keys(GNAM_DATA.PROFILES))){await act(p,'profile',k);ok((await S(p)).prefs.profile===k,k)}
await p.locator('[data-pref=personal]').check({force:true});await p.fill('[data-pref=weight]','-5');await p.locator('[data-pref=weight]').blur();ok(!/NaN|undefined|Infinity/.test(await p.textContent('#view')),'peso assurdo gestito');
await act(p,'avoid','g');ok(!(await p.evaluate(()=>JSON.parse(localStorage.getItem('gnam-v12-state')).items.filter(i=>i.buy&&GNAM_DATA.ING[i.id].al.includes('g')).length)),'niente glutine in lista');
// ricette e fonti
await tab(p,'ricette');await p.fill('#recQ','lenticchie');await p.waitForTimeout(150);ok(await p.locator('[data-act=rec]').count()>1,'ricerca ricette');if(process.env.SHOTS)await p.screenshot({path:process.env.SHOTS+'/ricette.png'});
for(const h of ['menu','spesa','ricette','profilo','fonti']){await tab(p,h);const t=await p.textContent('#view');ok(!/NaN|undefined|\[object/.test(t),'testo pulito '+h);if(process.env.SHOTS)await p.screenshot({path:process.env.SHOTS+`/v-${h}.png`,fullPage:true})}
// esporta/importa
await tab(p,'profilo');const [dl]=await Promise.all([p.waitForEvent('download'),act(p,'export')]);const f=await dl.path();const before=await S(p);await act(p,'reset');ok(!(await S(p)).plan,'azzerato');await tab(p,'profilo');await p.setInputFiles('#imp',f);await p.waitForTimeout(200);s=await S(p);ok(require('util').isDeepStrictEqual(s.plan,before.plan)&&require('util').isDeepStrictEqual(s.items,before.items),'import identico');
await p.setInputFiles('#imp',{name:'x.json',mimeType:'application/json',buffer:Buffer.from('{"items":[{"id":"__proto__","qty":"<img>"}],"plan":{"start":"boh"}}')});await p.waitForTimeout(150);ok(await p.locator('#view *').count()>5,'file malformato non rompe');
// migrazione v11, dati corrotti, settimana passata
const old=await open({},()=>{if(!localStorage.getItem('gnam-v12-state'))localStorage.setItem('gnam-v11-state',JSON.stringify({preset:null,items:[{id:'eggs',qty:6,unit:'pz',expiry:'2099-01-01'},{id:'pepper',qty:300,unit:'g',expiry:'2099-01-01'}]}))});s=await S(old);ok(s.items.some(i=>i.id==='bellpepper'&&i.qty===300)&&s.items.some(i=>i.id==='eggs'&&i.qty===6),'migrazione');
const bad=await open({},()=>localStorage.setItem('gnam-v12-state','{oops'));ok(await bad.locator('#view *').count()>5,'stato corrotto');
const past=await open();await act(past,'quick');await past.evaluate(()=>{const s=JSON.parse(localStorage.getItem('gnam-v12-state'));s.plan.start=GNAM_ENGINE.addDays(s.plan.start,-9);localStorage.setItem('gnam-v12-state',JSON.stringify(s))});await past.reload();await act(past,'newweek');s=await S(past);ok(s.plan.start>=await past.evaluate(()=>GNAM_ENGINE.today()),'settimana passata rinnovata');
// mobile, chiaro e scuro
for(const colorScheme of ['light','dark'])for(const width of [320,390,768]){const m=await open({viewport:{width,height:800},colorScheme});await act(m,'quick');for(const h of ['menu','spesa','ricette','profilo','fonti']){await tab(m,h);const o=await m.evaluate(()=>{const w=innerWidth;return [document.documentElement.scrollWidth-w,...[...document.querySelectorAll('#view *')].filter(e=>e.getBoundingClientRect().right>w+1&&!e.closest('[class*=scroll],.chips,table,.tip')).slice(0,2).map(e=>e.className||e.tagName)]});ok(o[0]<=0,`${width} ${h} deborda ${o}`);if(o.length>1)console.log('taglio?',width,h,o);if(process.env.SHOTS&&width===390)await m.screenshot({path:process.env.SHOTS+`/m-${colorScheme}-${h}.png`})}}
A.deepEqual(err,[]);console.log(n+' controlli superati, nessun errore in console');await b.close()})().catch(e=>{console.error(e);process.exit(1)});
