// Dati statici di Gnam: ingredienti, conservazione, profili, stili di spesa, fonti.
(function(g){'use strict';
const NUTRITION=(typeof module!=='undefined'&&module.exports)?require('./nutrition.js'):g.GNAM_NUTRITION;

// Riga: nome, icona, gruppo, unità, grammi per unità, confezione, € per unità, giorni in frigo/dispensa,
//       giorni dopo l'apertura (0 = non rilevante), giorni in freezer (0 = non congelare), opzioni.
// opzioni: al = allergeni, best = termine "preferibilmente entro", staple = dispensa di base,
//          risk = alimento con scadenza di sicurezza, seas = mesi di stagione in Italia.
// I giorni sono volutamente prudenti; l'etichetta prevale sempre. I prezzi sono stime, non rilevazioni.
const ROWS={
 pasta:['Pasta secca','🍝','cereal','g',1,500,.0024,365,0,0,{al:'g',best:1}],
 pastawg:['Pasta integrale','🍝','cereal','g',1,500,.0030,365,0,0,{al:'g',best:1}],
 pastagf:['Pasta di mais senza glutine','🍝','cereal','g',1,400,.0055,365,0,0,{best:1}],
 rice:['Riso','🍚','cereal','g',1,500,.0032,365,0,0,{best:1}],
 brownrice:['Riso integrale','🍚','cereal','g',1,500,.0040,180,0,0,{best:1}],
 barley:['Orzo perlato','🌾','cereal','g',1,500,.0032,365,0,0,{al:'g',best:1}],
 farro:['Farro','🌾','cereal','g',1,500,.0045,365,0,0,{al:'g',best:1}],
 couscous:['Cous cous','🌾','cereal','g',1,500,.0035,365,0,0,{al:'g',best:1}],
 bulgur:['Bulgur','🌾','cereal','g',1,500,.0045,365,0,0,{al:'g',best:1}],
 quinoa:['Quinoa','🌾','cereal','g',1,400,.0085,365,0,0,{best:1}],
 buckwheat:['Grano saraceno','🌾','cereal','g',1,400,.0065,365,0,0,{best:1}],
 polenta:['Farina per polenta','🌽','cereal','g',1,500,.0026,365,0,0,{best:1}],
 bread:['Pane','🍞','cereal','g',1,250,.0044,3,0,90,{al:'g',best:1}],
 breadwg:['Pane integrale','🍞','cereal','g',1,250,.0050,4,0,90,{al:'g',best:1}],
 breadgf:['Pane senza glutine','🍞','cereal','g',1,250,.0110,30,4,90,{best:1}],
 oats:['Fiocchi d’avena','🌾','cereal','g',1,500,.0035,240,0,0,{al:'g',best:1}],
 potato:['Patate','🥔','starch','g',1,50,.0016,21,0,0,{}],
 sweetpotato:['Patate dolci','🍠','starch','g',1,50,.0032,14,0,0,{seas:[9,10,11,12,1,2,3]}],
 passata:['Passata di pomodoro','🥫','veg','g',1,350,.0022,365,5,90,{best:1}],
 tomato:['Pomodori freschi','🍅','veg','g',1,50,.0032,6,0,0,{seas:[5,6,7,8,9,10]}],
 zucchini:['Zucchine','🥒','veg','g',1,50,.0030,5,0,0,{seas:[4,5,6,7,8,9,10]}],
 bellpepper:['Peperoni','🫑','veg','g',1,50,.0038,7,0,0,{seas:[5,6,7,8,9,10]}],
 eggplant:['Melanzane','🍆','veg','g',1,50,.0028,5,0,0,{seas:[6,7,8,9,10]}],
 spinach:['Spinaci freschi','🥬','veg','g',1,250,.0068,4,0,0,{seas:[9,10,11,12,1,2,3,4,5]}],
 broccoli:['Broccoli','🥦','veg','g',1,250,.0036,5,0,0,{seas:[10,11,12,1,2,3,4]}],
 cauliflower:['Cavolfiore','🥦','veg','g',1,300,.0028,7,0,0,{seas:[10,11,12,1,2,3,4]}],
 cabbage:['Verza','🥬','veg','g',1,300,.0022,10,0,0,{seas:[10,11,12,1,2,3]}],
 kale:['Cavolo nero','🥬','veg','g',1,200,.0055,5,0,0,{seas:[10,11,12,1,2,3]}],
 fennel:['Finocchi','🥬','veg','g',1,50,.0026,9,0,0,{seas:[10,11,12,1,2,3,4,5]}],
 pumpkin:['Zucca','🎃','veg','g',1,50,.0026,10,0,0,{seas:[9,10,11,12,1,2]}],
 radicchio:['Radicchio','🥬','veg','g',1,50,.0042,7,0,0,{seas:[10,11,12,1,2,3]}],
 celery:['Sedano','🥬','veg','g',1,50,.0024,10,0,0,{al:'c'}],
 cucumber:['Cetrioli','🥒','veg','g',1,50,.0026,6,0,0,{seas:[5,6,7,8,9]}],
 asparagus:['Asparagi','🥬','veg','g',1,250,.0090,3,0,0,{seas:[3,4,5,6]}],
 artichoke:['Carciofi','🥬','veg','g',1,200,.0080,6,0,0,{seas:[10,11,12,1,2,3,4,5]}],
 carrot:['Carote','🥕','veg','g',1,50,.0017,21,0,0,{}],
 onion:['Cipolle','🧅','veg','g',1,50,.0018,30,0,0,{}],
 leek:['Porri','🧅','veg','g',1,50,.0038,10,0,0,{seas:[9,10,11,12,1,2,3,4]}],
 mushroom:['Funghi champignon','🍄','veg','g',1,50,.0072,4,0,0,{}],
 greenbean:['Fagiolini','🫛','veg','g',1,50,.0058,4,0,0,{seas:[5,6,7,8,9]}],
 lettuce:['Insalata','🥬','veg','g',1,150,.0060,4,0,0,{}],
 corn:['Mais in scatola','🌽','cereal','g',1,140,.0060,365,3,0,{best:1}],
 olives:['Olive','🫒','fat','g',1,150,.0110,180,14,0,{best:1}],
 capers:['Capperi','🫒','herb_spice','g',1,80,.0200,365,60,0,{best:1,staple:1}],
 chickpeas:['Ceci lessati','🥫','legume','g',1,240,.0038,365,3,0,{best:1}],
 lentils:['Lenticchie lessate','🥫','legume','g',1,240,.0042,365,3,0,{best:1}],
 redlentils:['Lenticchie rosse secche','🫘','legume','g',1,400,.0060,365,0,0,{best:1}],
 beans:['Fagioli lessati','🥫','legume','g',1,240,.0038,365,3,0,{best:1}],
 peas:['Piselli surgelati','🫛','legume','g',1,450,.0042,240,0,0,{best:1,frozen:1}],
 edamame:['Edamame surgelati','🫛','legume','g',1,300,.0100,240,0,0,{al:'s',best:1,frozen:1}],
 tofu:['Tofu','🧊','plant_protein','g',1,250,.0088,21,3,90,{al:'s',risk:1}],
 tempeh:['Tempeh','🧊','plant_protein','g',1,200,.0160,14,3,90,{al:'s',risk:1}],
 chicken:['Petto di pollo','🍗','poultry','g',1,50,.0118,2,1,270,{risk:1}],
 turkey:['Fesa di tacchino','🍗','poultry','g',1,50,.0125,2,1,270,{risk:1}],
 beef:['Manzo magro','🥩','red_meat','g',1,50,.0175,3,2,180,{risk:1}],
 groundbeef:['Macinato magro di manzo','🥩','red_meat','g',1,50,.0135,1,1,90,{risk:1}],
 pork:['Filetto di maiale','🥩','red_meat','g',1,50,.0120,3,2,120,{risk:1}],
 salmon:['Salmone','🐟','fish','g',1,50,.0240,2,1,60,{al:'f',risk:1}],
 cod:['Merluzzo','🐟','fish','g',1,50,.0170,2,1,180,{al:'f',risk:1}],
 seabass:['Filetti di branzino','🐟','fish','g',1,50,.0260,2,1,120,{al:'f',risk:1}],
 trout:['Trota','🐟','fish','g',1,50,.0180,2,1,60,{al:'f',risk:1}],
 squid:['Calamari','🦑','fish','g',1,50,.0190,2,1,90,{al:'m',risk:1}],
 shrimp:['Gamberi sgusciati','🦐','fish','g',1,50,.0260,2,1,90,{al:'x',risk:1}],
 tuna:['Tonno al naturale','🥫','fish','g',1,112,.0170,730,2,0,{al:'f',best:1}],
 mackerel:['Sgombro in scatola','🥫','fish','g',1,90,.0190,730,2,0,{al:'f',best:1}],
 sardine:['Sarde','🐟','fish','g',1,50,.0110,1,1,60,{al:'f',risk:1}],
 anchovy:['Acciughe sott’olio','🥫','fish','g',1,50,.0500,180,14,0,{al:'f',best:1}],
 eggs:['Uova','🥚','egg','pz',50,6,.33,21,0,0,{al:'e',risk:1}],
 yogurt:['Yogurt greco 2%','🥛','dairy','g',1,150,.0070,14,3,0,{al:'l',risk:1}],
 milk:['Latte parz. scremato','🥛','dairy','ml',1.03,500,.0016,6,3,0,{al:'l',risk:1}],
 ricotta:['Ricotta','🧀','dairy','g',1,250,.0068,7,3,0,{al:'l',risk:1}],
 mozzarella:['Mozzarella','🧀','dairy','g',1,125,.0088,7,1,0,{al:'l',risk:1}],
 feta:['Feta','🧀','dairy','g',1,200,.0120,30,5,0,{al:'l',risk:1}],
 parmesan:['Parmigiano','🧀','dairy','g',1,150,.0200,60,28,0,{al:'l',best:1}],
 soymilk:['Bevanda di soia','🥛','plant_dairy','ml',1.03,500,.0020,180,4,0,{al:'s',best:1}],
 soyyogurt:['Yogurt di soia','🥛','plant_dairy','g',1,250,.0060,14,3,0,{al:'s',risk:1}],
 coconutmilk:['Latte di cocco','🥥','fat','ml',1,200,.0075,365,4,60,{best:1}],
 oliveoil:['Olio EVO','🫒','fat','ml',.916,500,.0100,365,0,0,{best:1,staple:1}],
 nuts:['Noci','🌰','fat','g',1,150,.0160,90,0,0,{al:'n',best:1}],
 almonds:['Mandorle','🌰','fat','g',1,150,.0150,120,0,0,{al:'n',best:1}],
 peanutbutter:['Burro di arachidi','🥜','fat','g',1,300,.0110,180,60,0,{al:'p',best:1}],
 tahini:['Tahina','🥜','fat','g',1,250,.0150,180,90,0,{al:'t',best:1}],
 sesame:['Semi di sesamo','🌰','fat','g',1,100,.0120,180,0,0,{al:'t',best:1}],
 pumpkinseeds:['Semi di zucca','🌰','fat','g',1,150,.0140,120,0,0,{best:1}],
 chia:['Semi di chia','🌰','fat','g',1,150,.0140,240,0,0,{best:1}],
 avocado:['Avocado','🥑','fat','pz',150,1,1.40,4,1,0,{}],
 chocolate:['Cioccolato fondente','🍫','sweet','g',1,100,.0180,240,0,0,{al:'ls',best:1}],
 honey:['Miele','🍯','sweet','g',1,250,.0120,730,0,0,{best:1}],
 raisins:['Uvetta','🍇','sweet','g',1,150,.0080,240,0,0,{best:1}],
 lemon:['Limoni','🍋','fruit_accent','pz',45,1,.40,21,4,0,{}],
 apple:['Mele','🍎','fruit','pz',180,1,.45,21,0,0,{seas:[9,10,11,12,1,2,3,4,5]}],
 orange:['Arance','🍊','fruit','pz',150,1,.42,14,0,0,{seas:[11,12,1,2,3,4,5]}],
 banana:['Banane','🍌','fruit','pz',118,1,.32,5,0,0,{}],
 pear:['Pere','🍐','fruit','pz',178,1,.50,7,0,0,{seas:[8,9,10,11,12,1,2,3,4]}],
 kiwi:['Kiwi','🥝','fruit','pz',75,1,.40,10,0,0,{seas:[11,12,1,2,3,4,5]}],
 clementine:['Clementine','🍊','fruit','pz',74,2,.24,8,0,0,{seas:[10,11,12,1,2]}],
 strawberry:['Fragole','🍓','fruit','g',1,250,.0090,2,0,0,{seas:[4,5,6]}],
 berries:['Mirtilli','🫐','fruit','g',1,125,.0180,5,0,180,{seas:[6,7,8,9]}],
 peach:['Pesche','🍑','fruit','pz',150,1,.55,4,0,0,{seas:[6,7,8,9]}],
 grapes:['Uva','🍇','fruit','g',1,500,.0040,5,0,0,{seas:[8,9,10,11]}],
 garlic:['Aglio','🧄','herb_spice','g',1,50,.0100,30,0,0,{staple:1}],
 ginger:['Zenzero fresco','🫚','herb_spice','g',1,50,.0080,21,0,0,{}],
 curry:['Curry','🌶️','herb_spice','g',1,40,.0500,365,0,0,{best:1,staple:1}],
 turmeric:['Curcuma','🌶️','herb_spice','g',1,40,.0500,365,0,0,{best:1,staple:1}],
 paprika:['Paprika','🌶️','herb_spice','g',1,40,.0450,365,0,0,{best:1,staple:1}],
 cumin:['Cumino','🌶️','herb_spice','g',1,40,.0500,365,0,0,{best:1,staple:1}],
 cinnamon:['Cannella','🌶️','herb_spice','g',1,40,.0450,365,0,0,{best:1,staple:1}],
 oregano:['Origano','🌿','herb_spice','g',1,20,.0700,365,0,0,{best:1,staple:1}],
 basil:['Basilico fresco','🌿','herb_spice','g',1,20,.0600,5,0,0,{}],
 rosemary:['Rosmarino','🌿','herb_spice','g',1,20,.0550,10,0,0,{}],
 thyme:['Timo','🌿','herb_spice','g',1,20,.0550,10,0,0,{}],
 parsley:['Prezzemolo','🌿','herb_spice','g',1,30,.0350,6,0,0,{}],
 chili:['Peperoncino','🌶️','herb_spice','g',1,20,.0800,365,0,0,{best:1,staple:1}],
 salt:['Sale iodato','🧂','herb_spice','g',1,500,.0010,3650,0,0,{best:1,staple:1}],
 blackpepper:['Pepe nero','🌶️','herb_spice','g',1,40,.0500,365,0,0,{best:1,staple:1}],
 soysauce:['Salsa di soia','🥫','herb_spice','ml',1.1,150,.0140,365,60,0,{al:'gs',best:1,staple:1}],
 tamari:['Tamari senza glutine','🥫','herb_spice','ml',1.1,150,.0260,365,60,0,{al:'s',best:1,staple:1}],
 vinegar:['Aceto di vino','🍾','herb_spice','ml',1,500,.0030,730,0,0,{best:1,staple:1}],
};
const ING={};
for(const [id,x] of Object.entries(ROWS)){
  if(!NUTRITION[id])throw new Error('Valori nutrizionali mancanti: '+id);
  const o=x[10];
  ING[id]={id,name:x[0],icon:x[1],group:x[2],unit:x[3],g:x[4],pack:x[5],price:x[6],shelf:x[7],open:x[8],freeze:x[9],
    al:o.al||'',best:!!o.best,staple:!!o.staple,risk:!!o.risk,frozen:!!o.frozen,seas:o.seas||null,
    n:NUTRITION[id].n,ndb:NUTRITION[id].ndb,usda:NUTRITION[id].usda};
}
const GROUPS={cereal:'Pane, pasta e cereali',starch:'Patate',veg:'Verdura',fruit:'Frutta',fruit_accent:'Frutta',legume:'Legumi',plant_protein:'Proteine vegetali',
 poultry:'Macelleria',red_meat:'Macelleria',fish:'Pescheria e conserve',egg:'Uova e latticini',dairy:'Uova e latticini',plant_dairy:'Uova e latticini',fat:'Olio, semi e frutta secca',sweet:'Dispensa dolce',herb_spice:'Erbe, spezie e condimenti'};
const ALLERGENS={g:'glutine',l:'latte',e:'uova',f:'pesce',x:'crostacei',m:'molluschi',s:'soia',n:'frutta a guscio',p:'arachidi',t:'sesamo',c:'sedano'};

const ALIASES={
 pasta:'spaghetti penne rigatoni fusilli maccheroni',pastagf:'pasta senza glutine|pasta di mais',rice:'riso bianco|riso carnaroli|riso arborio|riso basmati|rice',barley:'orzo',couscous:'couscous|cuscus',polenta:'polenta|farina di mais',
 bread:'pane bianco|pagnotta|baguette',breadwg:'pane integrale',oats:'avena|fiocchi avena|porridge',potato:'patata',sweetpotato:'patata dolce|batata',passata:'passata|pelati|polpa di pomodoro|salsa di pomodoro',
 tomato:'pomodoro|pomodori|pomodorini|ciliegini',zucchini:'zucchina|zucchini',bellpepper:'peperone|peperoni rossi',eggplant:'melanzana',spinach:'spinaci|spinacino',broccoli:'broccolo',fennel:'finocchio',cabbage:'cavolo verza|cavolo',
 cucumber:'cetriolo',asparagus:'asparago',artichoke:'carciofo',carrot:'carota',onion:'cipolla',leek:'porro',mushroom:'funghi|fungo|champignon',greenbean:'fagiolino',lettuce:'lattuga|rucola|insalata mista',corn:'mais',
 chickpeas:'ceci',lentils:'lenticchie',redlentils:'lenticchie rosse',beans:'fagioli|borlotti|cannellini',peas:'piselli',edamame:'edamame',chicken:'pollo',turkey:'tacchino',beef:'manzo|vitello|spezzatino',groundbeef:'macinato|carne macinata|hamburger',
 pork:'maiale|lonza',salmon:'filetto di salmone',cod:'baccala|nasello|platessa',seabass:'branzino|spigola|orata',squid:'calamaro|totani',shrimp:'gamberi|gamberetti|mazzancolle',tuna:'tonno',mackerel:'sgombro',sardine:'sardine|alici fresche',anchovy:'acciughe|alici',
 eggs:'uovo|uova',yogurt:'yogurt|yogurt greco',milk:'latte',parmesan:'grana|grana padano|pecorino|parmigiano reggiano',soymilk:'latte di soia',oliveoil:'olio|olio extravergine|olio d oliva',nuts:'noce',almonds:'mandorla',
 peanutbutter:'burro di noccioline|peanut butter',tahini:'tahin|tahina',sesame:'sesamo',chocolate:'cioccolata|cioccolato',lemon:'limone',apple:'mela',orange:'arancia',banana:'banana',pear:'pera',clementine:'clementina|mandarini|mandarino',
 strawberry:'fragola',berries:'frutti di bosco|mirtillo|lamponi',peach:'pesca|nettarine',garlic:'aglio',ginger:'zenzero',basil:'basilico',parsley:'prezzemolo',chili:'peperoncino',salt:'sale',blackpepper:'pepe',soysauce:'soia salsa|shoyu',vinegar:'aceto'};

// Sostituzioni usate quando una dieta o un allergene lo richiede. null = si omette.
const SUBS={
 gluten:{pasta:'pastagf',pastawg:'pastagf',bread:'breadgf',breadwg:'breadgf',couscous:'quinoa',bulgur:'quinoa',farro:'buckwheat',barley:'brownrice',soysauce:'tamari'},
 milk:{milk:'soymilk',yogurt:'soyyogurt',parmesan:null,feta:'tofu',chocolate:null},
 vegan:{milk:'soymilk',yogurt:'soyyogurt',parmesan:null,honey:null,feta:'tofu',chocolate:null}
};

// Fonti. check: come è stato verificato il valore usato dall'app (dic 2026).
const SOURCES={
 usda:{t:'USDA National Nutrient Database for Standard Reference, Release 28',u:'https://fdc.nal.usda.gov/',d:'Valori nutrizionali di tutti gli ingredienti (file ufficiali SR28, codice NDB per ciascuno).',check:'dati'},
 mifflin:{t:'Mifflin et al. 1990, Am J Clin Nutr 51:241–7',u:'https://pubmed.ncbi.nlm.nih.gov/2305711/',d:'Equazione del dispendio a riposo, derivata su 498 adulti sani di 19–78 anni.',check:'estratto'},
 efsa_energy:{t:'EFSA NDA 2013, Dietary Reference Values for energy',u:'https://www.efsa.europa.eu/en/efsajournal/pub/3005',d:'Livelli di attività fisica (PAL) 1,4 · 1,6 · 1,8 · 2,0. EFSA li abbina all’equazione di Henry; Gnam a Mifflin-St Jeor.',check:'estratto'},
 efsa_drv:{t:'EFSA 2017, Dietary Reference Values – Summary report',u:'https://www.efsa.europa.eu/en/supporting/pub/e15121',d:'Proteine 0,83 g/kg; carboidrati 45–60 % e grassi 20–35 % dell’energia; fibra 25 g; calcio 950–1000 mg; ferro 11 mg (16 in età fertile); potassio 3500 mg.',check:'estratto'},
 efsa_n3:{t:'EFSA 2010, reference values for fats (comunicato)',u:'https://www.efsa.europa.eu/en/press/news/nda100326',d:'250 mg al giorno di omega-3 a catena lunga (EPA+DHA).',check:'estratto'},
 efsa_fish:{t:'EFSA NDA 2014, health benefits of seafood',u:'https://www.efsa.europa.eu/en/efsajournal/pub/3761',d:'1–2 porzioni di pesce a settimana si associano a minore mortalità coronarica.',check:'estratto'},
 who_fat:{t:'OMS 2023, linee guida su grassi e carboidrati',u:'https://www.who.int/news/item/17-07-2023-who-updates-guidelines-on-fats-and-carbohydrates',d:'Grassi saturi ≤ 10 % dell’energia; almeno 400 g di frutta e verdura e 25 g di fibra al giorno.',check:'estratto'},
 who_diet:{t:'OMS, Healthy diet (scheda informativa)',u:'https://www.who.int/news-room/fact-sheets/detail/healthy-diet',d:'Meno di 5 g di sale al giorno. Patate e tuberi non contano tra le verdure.',check:'estratto'},
 crea:{t:'CREA, Linee guida per una sana alimentazione 2018',u:'https://www.epicentro.iss.it/alimentazione/linee-guida-sana-alimentazione-crea-2018',d:'Legumi 3–4 porzioni a settimana (citate da fonte secondaria).',check:'secondaria'},
 wcrf:{t:'World Cancer Research Fund, limit red and processed meat',u:'https://www.wcrf.org/diet-activity-and-cancer/cancer-prevention-recommendations/limit-red-and-processed-meat/',d:'Carne rossa: non più di circa 3 porzioni, 350–500 g cotti a settimana.',check:'estratto'},
 issn:{t:'Jäger et al. 2017, ISSN Position Stand: protein and exercise',u:'https://pubmed.ncbi.nlm.nih.gov/28642676/',d:'1,4–2,0 g/kg di proteine al giorno per la maggior parte di chi si allena.',check:'estratto'},
 morton:{t:'Morton et al. 2018, Br J Sports Med',u:'https://pubmed.ncbi.nlm.nih.gov/28698222/',d:'49 studi, 1863 persone: oltre 1,62 g/kg al giorno nessun ulteriore aumento di massa magra.',check:'estratto'},
 burke:{t:'Burke et al. 2011, Carbohydrates for training and competition',u:'https://pubmed.ncbi.nlm.nih.gov/21660838/',d:'Carboidrati: 3–5 g/kg attività leggera, 5–7 circa 1 h al giorno, 6–10 per 1–3 h (tabella riportata da fonti secondarie).',check:'secondaria'},
 protage:{t:'Bauer et al. 2013, PROT-AGE',u:'https://pubmed.ncbi.nlm.nih.gov/23867520/',d:'Oltre i 65 anni almeno 1,0–1,2 g/kg di proteine; non vale con grave malattia renale.',check:'estratto'},
 dash:{t:'Sacks et al. 2001, DASH-Sodium, N Engl J Med 344:3–10',u:'https://pubmed.ncbi.nlm.nih.gov/11136953/',d:'DASH e poco sodio: sistolica −7,1 mmHg senza ipertensione, −11,5 con ipertensione, rispetto alla dieta di controllo ricca di sodio.',check:'estratto'},
 predimed:{t:'Estruch et al. 2018, PREDIMED, N Engl J Med 378:e34',u:'https://doi.org/10.1056/NEJMoa1800389',d:'Dieta mediterranea con olio EVO (HR 0,69) o frutta secca (HR 0,72) ed eventi cardiovascolari. Ripubblicato dopo errori di randomizzazione.',check:'estratto'},
 esc:{t:'ESC 2021, Guidelines on CVD prevention',u:'https://doi.org/10.1093/eurheartj/ehab484',d:'Grassi saturi sotto il 10 % dell’energia, più fibre, pesce almeno una volta a settimana.',check:'estratto'},
 reynolds:{t:'Reynolds et al. 2019, Lancet 393:434–445',u:'https://pubmed.ncbi.nlm.nih.gov/30638909/',d:'Benefici con almeno 25–29 g di fibra al giorno; evidenza moderata per la fibra, bassa per l’indice glicemico.',check:'estratto'},
 ada:{t:'Evert et al. 2019, ADA Consensus Report',u:'https://pmc.ncbi.nlm.nih.gov/articles/PMC7011201/',d:'Nessuno schema unico per diabete e prediabete: la terapia nutrizionale va individualizzata.',check:'estratto'},
 aha:{t:'AHA/ACC/TOS 2013, Overweight and Obesity Guideline',u:'https://pubmed.ncbi.nlm.nih.gov/24239920/',d:'Deficit di 500 kcal al giorno in chi ha sovrappeso; livelli tipici non sotto 1200 kcal (donne) e 1500 (uomini).',check:'estratto'},
 smiles:{t:'Jacka et al. 2017, SMILES, BMC Medicine',u:'https://pubmed.ncbi.nlm.nih.gov/28137247/',d:'Dieta mediterranea e depressione maggiore: remissione 32 % contro 8 %. Studio piccolo (67 persone), non in cieco per i partecipanti.',check:'estratto'},
 stonge:{t:'St-Onge et al. 2016, J Clin Sleep Med 12:19–24',u:'https://pubmed.ncbi.nlm.nih.gov/26156950/',d:'Più fibra e meno grassi saturi si associano a più sonno profondo. 26 persone: associazione, non causa.',check:'estratto'},
 cook:{t:'Cook & Reddy 2001, Am J Clin Nutr 73:93–98',u:'https://pubmed.ncbi.nlm.nih.gov/11124756/',d:'L’effetto della vitamina C sull’assorbimento del ferro è molto più debole nella dieta completa che nel singolo pasto.',check:'estratto'},
 storage:{t:'FoodSafety.gov, Cold Food Storage Chart',u:'https://www.foodsafety.gov/food-safety-charts/cold-food-storage-charts',d:'In frigo: pollame, macinato e pesce 1–2 giorni, tagli di carne 3–5, uova 3–5 settimane. In freezer a −18 °C i tempi riguardano la qualità.',check:'estratto'},
 thaw:{t:'USDA FSIS, The Big Thaw',u:'https://www.fsis.usda.gov/food-safety/safe-food-handling-and-preparation/food-safety-basics/big-thaw-safe-defrosting-methods',d:'Dopo lo scongelamento in frigo: pollame, macinato e pesce entro 1–2 giorni, tagli di carne rossa 3–5.',check:'estratto'},
 opened:{t:'Clemson Extension, Safety of Stored Food',u:'https://hgic.clemson.edu/factsheet/safety-of-stored-food/',d:'Scatolame aperto in frigo: verdure circa 3 giorni, carne e pesce 2, salsa di pomodoro 5–7.',check:'estratto'},
 temps:{t:'FoodSafety.gov, Safe Minimum Internal Temperatures',u:'https://www.foodsafety.gov/food-safety-charts/safe-minimum-internal-temperatures',d:'Pollame 74 °C, macinato e piatti a base di uova 71 °C, pesce e tagli interi 63 °C (3 minuti di riposo per la carne).',check:'estratto'},
 efsa_date:{t:'EFSA 2020–2021, Guidance on date marking (parti 1 e 2)',u:'https://www.efsa.europa.eu/en/efsajournal/pub/6306',d:'«Da consumare entro» riguarda la sicurezza, «preferibilmente entro» la qualità. Dopo l’apertura il tempo può accorciarsi.',check:'estratto'}
};

// Profili. prot in g/kg; carb = intervallo % energia; sat = max % energia; salt = max g; fiber = min g;
// w = pesi del punteggio; boost = preferenze (gruppi o ingredienti); saltF = quota del sale aggiunto in ricetta.
const BASE_W={kcal:3,prot:3,carb:1.5,fat:1.5,sat:2,fiber:3,salt:2,fv:3,calcium:1,iron:.7};
const PROFILES={
 balance:{cat:'base',icon:'⚖️',name:'Equilibrio',sub:'Alimentazione varia per adulti sani',pal:1.6,prot:.83,w:{},boost:{},ev:'forte',why:'Segue i valori di riferimento europei per la popolazione adulta.',src:['efsa_drv','who_fat','who_diet','crea']},
 sedentary:{cat:'sport',icon:'💻',name:'Lavoro alla scrivania',sub:'Poco movimento, porzioni misurate',pal:1.4,prot:.83,w:{kcal:4,fiber:4},boost:{veg:4,legume:3},ev:'forte',why:'Energia calcolata su un’attività bassa (PAL 1,4), più verdura e fibra a parità di calorie.',src:['efsa_energy','efsa_drv']},
 walker:{cat:'sport',icon:'🚶',name:'Cammino ogni giorno',sub:'Camminate, bici tranquilla, yoga',pal:1.6,prot:1.0,w:{},boost:{veg:2,legume:2},ev:'media',why:'Attività leggera: 3–5 g/kg di carboidrati bastano; proteine poco sopra il riferimento per scelta dell’app.',src:['efsa_energy','burke']},
 strength:{cat:'sport',icon:'🏋️',name:'Forza e massa',sub:'Pesi 3 o più volte a settimana',pal:1.8,prot:1.6,delta:200,w:{prot:6,kcal:4},boost:{poultry:5,fish:4,egg:4,dairy:3,plant_protein:4,legume:2},ev:'forte',why:'1,6 g/kg di proteine: oltre, in media, la massa magra non cresce di più. Il +200 kcal è una scelta prudente dell’app.',src:['morton','issn']},
 endurance:{cat:'sport',icon:'🏃',name:'Resistenza',sub:'Corsa, ciclismo, nuoto, circa 1 h al giorno',pal:2.0,prot:1.4,carb:[50,65],carbKg:5,w:{carb:5,prot:4,kcal:4},boost:{cereal:7,starch:5},ev:'forte',why:'Carboidrati almeno 5 g/kg per ripristinare il glicogeno, proteine 1,4 g/kg.',src:['burke','issn','efsa_energy']},
 team:{cat:'sport',icon:'⚽',name:'Sport di squadra e HIIT',sub:'Calcio, basket, tennis, circuiti',pal:1.8,prot:1.5,carb:[47,62],carbKg:4.5,w:{carb:3,prot:5,kcal:4},boost:{cereal:4,poultry:3,fish:3,legume:2},ev:'media',why:'Unisce sforzi intensi e recupero: carboidrati e proteine entrambi sopra la media.',src:['issn','burke']},
 weight:{cat:'well',icon:'🎯',name:'Perdere peso',sub:'Deficit moderato e sazietà',pal:1.4,prot:1.2,delta:-500,w:{kcal:5,prot:4,fiber:5},boost:{veg:6,legume:5,poultry:3,fish:3},ev:'forte',why:'−500 kcal al giorno, applicate solo se il BMI è almeno 25 e mai sotto le soglie minime. Le proteine a 1,2 g/kg sono una scelta dell’app.',src:['aha','reynolds']},
 heart:{cat:'well',icon:'❤️',name:'Cuore e colesterolo',sub:'Mediterranea, pochi grassi saturi',pal:1.6,prot:.9,sat:8,fiber:30,saltF:.7,w:{sat:6,fiber:5,salt:3},boost:{legume:6,fish:6,nuts:5,almonds:5,oats:5,red_meat:-9,dairy:-2},ev:'forte',why:'Olio EVO, legumi, pesce e frutta secca, con saturi sotto la soglia del 10 % (qui 8 %).',src:['predimed','esc','reynolds']},
 pressure:{cat:'well',icon:'🩺',name:'Pressione',sub:'Stile DASH, poco sale',pal:1.6,prot:.9,salt:4,sat:8,saltF:.3,w:{salt:7,fv:5,sat:4},boost:{veg:5,legume:4,yogurt:3,red_meat:-6,feta:-8,olives:-6,capers:-5,soysauce:-8,anchovy:-8},ev:'forte',why:'Più verdura e potassio, molto meno sale aggiunto, latticini magri.',src:['dash','who_diet']},
 glucose:{cat:'well',icon:'📉',name:'Glicemia stabile',sub:'Integrali, legumi, fibra',pal:1.6,prot:1.0,carb:[40,52],fiber:32,w:{carb:3,fiber:6},boost:{legume:7,pastawg:6,brownrice:5,farro:5,barley:6,veg:4,rice:-5,bread:-4,honey:-5,raisins:-4},ev:'media',why:'Punta su fibra e cereali integrali. Con diabete o farmaci serve un piano individuale.',src:['reynolds','ada']},
 gut:{cat:'well',icon:'🌱',name:'Intestino',sub:'Molta fibra e varietà vegetale',pal:1.6,prot:.9,fiber:32,w:{fiber:6,fv:5},boost:{legume:6,yogurt:4,oats:4,barley:4,farro:4,veg:4},variety:1.6,ev:'media',why:'Fibra oltre i 25 g che EFSA lega alla regolarità, da tante piante diverse. Aumentala gradualmente.',src:['efsa_drv','reynolds']},
 iron:{cat:'well',icon:'🩸',name:'Ferro',sub:'Per chi ha un fabbisogno alto',pal:1.6,prot:1.0,iron:16,w:{iron:6},boost:{legume:6,beef:4,redlentils:6,spinach:2,sardine:4,tofu:3,pumpkinseeds:4},ev:'media',why:'Obiettivo 16 mg. La vitamina C aiuta nel singolo pasto, molto meno sull’intera dieta. Un’anemia va diagnosticata dal medico.',src:['efsa_drv','cook']},
 bones:{cat:'well',icon:'🦴',name:'Ossa',sub:'Calcio e proteine',pal:1.6,prot:1.0,calcium:1000,w:{calcium:6,prot:4},boost:{dairy:6,kale:5,tofu:5,sardine:5,mackerel:5,soymilk:4,tahini:3},ev:'media',why:'Obiettivo 1000 mg di calcio. Vitamina D ed esercizio contano quanto il piatto e qui non sono calcolati.',src:['efsa_drv']},
 senior:{cat:'well',icon:'🌿',name:'Dopo i 65',sub:'Conservare muscolo e autonomia',pal:1.4,prot:1.1,w:{prot:6,fiber:3},boost:{fish:4,egg:4,dairy:4,poultry:3,legume:2},ev:'media',why:'1,0–1,2 g/kg di proteine al giorno. Non adatto in caso di grave malattia renale.',src:['protage','efsa_energy']},
 mood:{cat:'well',icon:'☀️',name:'Umore',sub:'Schema mediterraneo',pal:1.6,prot:.9,sat:9,fiber:28,w:{fiber:4,fv:5,sat:3},boost:{fish:6,legume:5,nuts:5,veg:4,red_meat:-3},ev:'limitata',why:'Un piccolo studio incoraggiante, non una cura: non sostituisce terapie o farmaci.',src:['smiles']},
 sleep:{cat:'well',icon:'🌙',name:'Sonno',sub:'Cene leggere, più fibra',pal:1.6,prot:.9,sat:8,fiber:30,dinner:.3,w:{fiber:5,sat:5},boost:{legume:3,veg:4,oats:4,farro:3,red_meat:-3},ev:'limitata',why:'Più fibra e meno saturi si associano a più sonno profondo in 26 persone. La cena più leggera è una scelta dell’app.',src:['stonge']}
};
for(const p of Object.values(PROFILES)){p.w=Object.assign({},BASE_W,p.w);p.carb=p.carb||[45,60];p.fat=p.fat||[20,35];p.sat=p.sat||10;p.salt=p.salt||5;p.fiber=p.fiber||25;p.saltF=p.saltF||1}

// Stili di spesa. cost = peso del prezzo; only = filtro; boost = preferenze; min = minuti massimi.
const PRESETS={
 smart:{icon:'🪙',name:'Smart',sub:'Spende il meno possibile',cost:3.2,boost:{legume:4,egg:3}},
 balanced:{icon:'🧺',name:'Bilanciata',sub:'Un po’ di tutto, buon margine',cost:.9,boost:{}},
 comfort:{icon:'🍲',name:'Comfort',sub:'Piatti caldi e casalinghi',cost:.6,boost:{'#comfort':9}},
 plus:{icon:'✨',name:'Plus',sub:'Pesce fresco e ingredienti scelti',cost:0,boost:{'#premium':10}},
 med:{icon:'🫒',name:'Mediterranea',sub:'Legumi, pesce, olio, cereali',cost:.7,boost:{legume:5,fish:6,farro:4,barley:3,red_meat:-12,nuts:3,olives:3}},
 sea:{icon:'🐟',name:'Amici del mare',sub:'Pesce più volte a settimana',cost:.5,fish:4,boost:{fish:10,red_meat:-20,poultry:-5}},
 veggie:{icon:'🥕',name:'Vegetariana',sub:'Senza carne né pesce',cost:.7,diet:'vegetarian',boost:{legume:3}},
 vegan:{icon:'🌱',name:'Vegana',sub:'Solo ingredienti vegetali',cost:.7,diet:'vegan',boost:{plant_protein:3,legume:3}},
 protein:{icon:'💪',name:'Proteica',sub:'Proteine in ogni pasto',cost:.5,boost:{'#highprotein':10}},
 express:{icon:'⏱️',name:'Express',sub:'Tutto pronto in 25 minuti',cost:.7,min:25,boost:{'#quick':3}},
 season:{icon:'🍂',name:'Di stagione',sub:'Verdura e frutta del mese',cost:.8,season:3,boost:{veg:3}},
 zero:{icon:'♻️',name:'Zero sprechi',sub:'Pochi prodotti, usati fino in fondo',cost:1.2,waste:3,boost:{}}
};
const DIETS={omnivore:'Onnivora',pescatarian:'Pescetariana',vegetarian:'Vegetariana',vegan:'Vegana'};
const api={ING,GROUPS,ALLERGENS,ALIASES,SUBS,SOURCES,PROFILES,PRESETS,DIETS};
if(typeof module!=='undefined'&&module.exports)module.exports=api;else g.GNAM_DATA=api;
})(typeof globalThis!=='undefined'?globalThis:this);
