# Gnam

Menù settimanale e lista della spesa in italiano, costruiti su ciò che hai in casa, sulle scadenze, sul tuo profilo e sui giorni in cui mangi fuori. È un sito statico: nessun server, nessuna registrazione, dati salvati solo nel browser.

## Cosa fa

- **134 ricette** (122 pranzi e cene, 12 colazioni) e 118 ingredienti.
- **12 stili di spesa**: Smart, Bilanciata, Comfort, Plus, Mediterranea, Amici del mare, Vegetariana, Vegana, Proteica, Express, Di stagione, Zero sprechi.
- **16 profili** per attività fisica e benessere, ognuno con le sue fonti e il livello di evidenza. Con età, peso e altezza calcola il fabbisogno.
- **Pasti fuori casa**: congeli un giorno intero o un singolo pasto. Gnam non compra per quei pasti e usa prima ciò che scadrebbe.
- **Scadenze**: ogni confezione ha la sua data, dura meno dopo l'apertura, può andare in freezer. Promemoria per congelare e scongelare.
- Diete, 11 allergeni, ingredienti sgraditi, sostituzioni automatiche.
- Blocca, cambia o segna come cucinato un piatto, con annulla. Preferite, dispensa, condivisione della lista, stampa, copia di riserva, tema scuro.

## Pubblicare

Servono tutti questi file nella stessa cartella: `index.html`, `styles.css`, `nutrition.js`, `data.js`, `recipes.js`, `engine.js`, `app.js`. Con GitHub Pages basta il branch pubblicato. In locale si apre `index.html` con un doppio clic.

| File | Contenuto |
|---|---|
| `nutrition.js` | Valori per 100 g, generati da `tools/build-nutrition.py`. Non modificare a mano |
| `data.js` | Prezzi, confezioni, durate, allergeni, profili, stili, fonti |
| `recipes.js` | Ricette, una per riga |
| `engine.js` | Calcoli e pianificazione, senza interfaccia |
| `app.js` | Interfaccia |

## Prove

```bash
node --test test/engine.test.cjs
```

```bash
node test/browser.test.cjs
```

La seconda richiede Playwright con Chromium.

## Metodo e fonti

- **Nutrienti**: USDA SR28, a crudo (o scolato per le conserve), senza perdite di cottura.
- **Energia**: Mifflin-St Jeor per il livello di attività EFSA. Il deficit per perdere peso si applica solo da BMI 25 in su.
- **Obiettivi**: EFSA, OMS, WCRF, posizioni ISSN e studi elencati nella scheda **Fonti**.
- **Come sono state controllate**: i valori USDA vengono dai file SR28, presi da una copia su GitHub. Le altre cifre sono state riscontrate in estratti delle fonti, non rileggendo i testi integrali. Due (carboidrati di Burke 2011, porzioni di legumi CREA) solo in fonti secondarie. La scheda Fonti lo indica voce per voce.
- **Scelte dell'app, non dati scientifici**: pesi del punteggio, quota di energia per pasto, prezzi, durata di verdura e dispensa.

## Limiti

- I prezzi sono stime e non seguono le offerte.
- Oltre 3000 kcal al giorno il sale può superare i 5 g: l'app lo segnala.
- Le sarde usano i valori dell'acciuga cruda, i fagioli quelli del fagiolo rosso in scatola.
- La data sull'etichetta vale più di quella proposta. Con un'allergia controlla sempre l'etichetta.
- È pensata per adulti sani. In gravidanza, allattamento, sotto i 18 anni, con malattie o disturbi alimentari serve un professionista.
