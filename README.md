# Armonia al Piano

App web per imparare l'armonia al pianoforte partendo da zero, con la stessa tastiera 3D e le mani di Piano Spartiti.
Solo HTML e JavaScript, nessuna compilazione. I progressi e i pezzi restano nel browser del dispositivo.

**Apri l'app: <https://quazar66.github.io/armonia-piano/>**

## Avvio

Doppio clic su `Avvia Armonia.bat` (serve Python 3): si apre <http://localhost:8090>.
Per il tablet pubblica la cartella su un indirizzo https (per esempio trascinandola su Netlify Drop, come per Piano Spartiti),
poi «Installa app» o «Aggiungi alla schermata Home».

## Che cosa c'è

- **Percorso**: 34 lezioni in 8 parti. Basi, scale e intervalli, accordi, funzioni e cadenze, note di passaggio e altre note
  estranee, formule per la sinistra, improvvisazione, composizione.
- **Tecnica**: 13 lezioni. Postura, indipendenza, tocco, passaggio del pollice, dita delle scale, cromatica, arpeggi, terze e ottave,
  abbellimenti, transizioni, pedale, metodo di studio.
- **Palestra**: esercizi generati senza fine (note, intervalli, accordi, gradi, cadenze, orecchio).
- **Improvvisa**: l'app gira gli accordi con la sinistra e accende le note adatte; commenta ogni nota che suoni.
- **Componi**: accordi con suggerimenti, melodia nota a nota con analisi (reale, passaggio, volta...), salvataggio,
  esportazione MusicXML da aprire in Piano Spartiti.
- **Atlante**: tutte le scale maggiori e minori con le dita, accordi e rivolti. **Glossario**: termini.
- **Schemi**: figure in tutte le parti del corso, calcolate dalla teoria (scale, intervalli, accordi, gradi, funzioni) o ricavate dall’esempio del passo (voci, melodia, battiti, dita); si toccano per ascoltare. Nei passi: `fig: [['tipo', {…}]]`.
- **Movimento**: mani a contorno, senza ombre, che si muovono di continuo, dito protagonista colorato, frecce, moviola e spiegazione del gesto (passaggio e scavalco del
  pollice, volta, contrazione, espansione, cambio dito, salto). Si apre da sola nelle lezioni in cui il gesto conta; altrove c'è il pulsante.
- **Sigle**: guida alla lettura delle sigle (triadi, sus, add, settime, none, undicesime, tredicesime, alterati, barra) e sesta napoletana.

Ogni esempio si ascolta («Ascolta») e si suona («Suona tu»: l'app aspetta la nota giusta), anche a mani separate e più lento.

## Ingressi

Tocco o mouse sui tasti, pianoforte digitale via USB/MIDI (Chrome o Edge), microfono (una nota alla volta),
tastiera del computer (`A W S E D F T G Y H U J K`, `Z`/`X` per l'ottava, `Spazio` per ascoltare).
Microfono e MIDI funzionano solo su `localhost` o `https`.

Il suono usa i campioni Salamander Grand Piano scaricati da tonejs.github.io alla prima apertura e poi conservati;
senza rete c'è un sintetizzatore di riserva.

## Struttura

```
js/corso1-3.js, tecnica.js   testi, esempi ed esercizi delle lezioni
js/theory.js                 note, scale, accordi, gradi, diteggiature
js/dock.js                   lettore, esercizio "Suona tu", striscia delle note
js/palestra.js               domande ed esercizi generati
js/arrangia.js               accompagnamenti, analisi e proposta di melodie, MusicXML
js/schemi.js                 schemi delle lezioni (tastiere, tabelle, rigo) in SVG
js/schemi2.js                altri schemi: accordi, funzioni, voci, melodia, ritmo, diteggiatura
js/movimento.js              posizione di mano e dita nel tempo e riconoscimento dei gesti
js/sigle.js                  lettura delle sigle degli accordi
js/lab.js                    Atlante, Improvvisa, Componi, circolo delle quinte, Glossario
js/piano3d.js, models/       pianoforte e mani 3D (da Piano Spartiti; licenze nelle cartelle)
test/controllo.html          controllo di tutti i contenuti (durate, dita, note estranee, scale)
test/prova.html              prova automatica dell'app, lezione per lezione (azzera i progressi del browser in cui gira)
```