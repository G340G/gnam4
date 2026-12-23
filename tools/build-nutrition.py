#!/usr/bin/env python3
"""Genera nutrition.js dai file ASCII USDA SR28 (FOOD_DES.txt e NUT_DATA.txt).

Uso: python3 tools/build-nutrition.py <cartella sr28asc> > nutrition.js
SR28: https://www.ars.usda.gov/northeast-area/beltsville-md-bhnrc/beltsville-human-nutrition-research-center/methods-and-application-of-food-composition-laboratory/mafcl-site-pages/sr11-sr28/
I valori sono per 100 g di parte edibile, nello stato (crudo / secco / sgocciolato)
in cui la ricetta pesa l'ingrediente. c = carboidrati disponibili (totali - fibra).
"""
import json, os, sys

MAP = {
 # cereali
 'pasta':'20420','pastawg':'20124','pastagf':'20091','rice':'20450','brownrice':'20040','barley':'20005',
 'farro':'20140','couscous':'20028','bulgur':'20012','quinoa':'20035','buckwheat':'20009','polenta':'20422',
 'bread':'18033','breadwg':'18075','breadgf':'28339','oats':'08120','potato':'11352','sweetpotato':'11507',
 # verdure
 'passata':'11547','tomato':'11529','zucchini':'11477','bellpepper':'11821','eggplant':'11209','spinach':'11457',
 'broccoli':'11090','cauliflower':'11135','cabbage':'11114','kale':'11233','fennel':'11957','pumpkin':'11485',
 'radicchio':'11952','celery':'11143','cucumber':'11205','asparagus':'11011','artichoke':'11007','carrot':'11124',
 'onion':'11282','leek':'11246','mushroom':'11260','greenbean':'11052','lettuce':'11251','corn':'11172',
 'olives':'09193','capers':'02054',
 # legumi e proteine vegetali
 'chickpeas':'16359','lentils':'16070','redlentils':'16144','beans':'16335','peas':'11312','edamame':'11211',
 'tofu':'16126','tempeh':'16114',
 # carne, pesce, uova
 'chicken':'05062','turkey':'05219','beef':'23093','groundbeef':'23562','pork':'10060','salmon':'15236','cod':'15015',
 'seabass':'15091','trout':'15240','squid':'15175','shrimp':'15270','tuna':'15121','mackerel':'15048',
 'sardine':'15001','anchovy':'15002','eggs':'01123',
 # latticini e alternative
 'yogurt':'01287','milk':'01174','ricotta':'01036','mozzarella':'01026','feta':'01019','parmesan':'01033',
 'soymilk':'16222','soyyogurt':'16252','coconutmilk':'12118',
 # grassi e semi
 'oliveoil':'04053','nuts':'12155','almonds':'12061','peanutbutter':'16398','tahini':'12166','sesame':'12023',
 'pumpkinseeds':'12014','chia':'12006','avocado':'09037','chocolate':'19904','honey':'19296','raisins':'09298',
 # frutta
 'lemon':'09152','apple':'09003','orange':'09200','banana':'09040','pear':'09252','kiwi':'09148','clementine':'09433',
 'strawberry':'09316','berries':'09050','peach':'09236','grapes':'09132',
 # aromi
 'garlic':'11215','ginger':'11216','curry':'02015','turmeric':'02043','paprika':'02028','cumin':'02014',
 'cinnamon':'02010','oregano':'02027','basil':'02044','rosemary':'02063','thyme':'02049','parsley':'11297',
 'chili':'02031','salt':'02047','blackpepper':'02030','soysauce':'16123','tamari':'16124','vinegar':'02068',
}
NUT = {'208':'kcal','203':'p','204':'f','205':'_c','291':'fiber','606':'sat','307':'na','301':'ca','303':'fe','306':'k','629':'_epa','621':'_dha'}

def main(folder):
    rd = lambda n: open(os.path.join(folder, n), encoding='latin1')
    want = {v: k for k, v in MAP.items()}
    desc, val = {}, {k: {} for k in MAP}
    for l in rd('FOOD_DES.txt'):
        p = l.split('^')
        if p[0].strip('~') in want: desc[want[p[0].strip('~')]] = p[2].strip('~')
    for l in rd('NUT_DATA.txt'):
        p = l.split('^', 3)
        n, t = p[0].strip('~'), p[1].strip('~')
        if n in want and t in NUT: val[want[n]][NUT[t]] = float(p[2])
    print('// GENERATO da tools/build-nutrition.py - non modificare a mano.')
    print('// USDA National Nutrient Database for Standard Reference, Release 28. Valori per 100 g.')
    print('// kcal, p/f/c/fiber/sat in g, na/ca/fe/k in mg, o3 = EPA+DHA in mg. c = carboidrati disponibili.')
    print("(function(g){'use strict';\nconst NUTRITION={")
    for k in MAP:
        v = val[k]
        miss = [x for x in NUT.values() if x not in v and x not in ('_epa', '_dha')]
        if k not in desc: sys.exit('manca ' + k)
        if miss: print(k, desc[k], 'senza', miss, file=sys.stderr)
        o = {x: round(v.get(x, 0), 2) for x in ('kcal', 'p', 'f')}
        o['c'] = round(max(0, v['_c'] - v.get('fiber', 0)), 2)
        o.update({x: round(v.get(x, 0), 2) for x in ('fiber', 'sat', 'na', 'ca', 'fe', 'k')})
        o['o3'] = round((v.get('_epa', 0) + v.get('_dha', 0)) * 1000)
        print(f"  {k}:{{ndb:'{MAP[k]}',usda:{json.dumps(desc[k])},n:{json.dumps(o, separators=(',',':'))}}},")
    print("};\nif(typeof module!=='undefined'&&module.exports)module.exports=NUTRITION;else g.GNAM_NUTRITION=NUTRITION;\n})(typeof globalThis!=='undefined'?globalThis:this);")

main(sys.argv[1])
