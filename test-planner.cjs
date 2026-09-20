require('./app.js');
const T=global.__GNAM_TEST__;
for (const key of Object.keys(T.PRESET_META)) {
  const costs=[];
  for(let variant=0;variant<2;variant++){
    const data=T.buildPresetData(key,variant);
    const cost=data.items.reduce((s,x)=>s+x.cost,0); costs.push(cost);
    const ids=data.days.flatMap(d=>[d.a.id,d.b.id]);
    console.log(key,'v'+variant,'cost=',cost.toFixed(2),'days=',data.days.length,'unique=',new Set(ids).size,'scores=',data.days.map(d=>T.dayScore(d.a,d.b,d.fruitId)).join(','));
    if(data.days.length!==7||new Set(ids).size!==14)process.exitCode=1;
    if(data.days.some(d=>T.dayScore(d.a,d.b,d.fruitId)<65))process.exitCode=1;
    const exp={};for(const it of data.items)exp[it.id]=it.expiry;
    for(let day=0;day<7;day++)for(const r of [data.days[day].a,data.days[day].b])for(const [id] of r.ingredients){const dd=Math.round((new Date(exp[id]+'T00:00:00')-new Date('2026-09-20T00:00:00'))/86400000);if(dd<day){console.error('expiry violation',key,variant,day,id,exp[id]);process.exitCode=1}}
  }
  console.log(key,'variant costs',costs.map(x=>x.toFixed(2)).join('/'));
}
const baseCosts={};for(const key of Object.keys(T.PRESET_META))baseCosts[key]=T.buildPresetData(key,0).items.reduce((s,x)=>s+x.cost,0);console.log('base costs',baseCosts);
if(!(baseCosts.smart<=baseCosts.balanced&&baseCosts.balanced<=baseCosts.comfort&&baseCosts.comfort<=baseCosts.plus)){console.error('preset cost order broken');process.exitCode=1}
console.log('alias burro',T.resolveIngredient('burro di noccioline'));
console.log('price invariance',T.ING.chicken.pricePerUnit,T.ING.salmon.pricePerUnit);
const balanced=T.buildPresetData('balanced',0);const salmonDay=balanced.days.findIndex(d=>[d.a,d.b].some(r=>r.ingredients.some(([id])=>id==='salmon')));console.log('balanced salmon expiry',balanced.items.find(x=>x.id==='salmon')?.expiry,'scheduled day',salmonDay+1);
