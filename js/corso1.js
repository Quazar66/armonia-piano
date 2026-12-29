// Percorso di armonia, parti 1-2. Ogni lezione è una lista di passi brevi.
// Campi di un passo: h titolo, p testo, show etichette sui tasti, demo esempio da ascoltare e suonare,
// q domanda, gen [tipo, opzioni, quante] serie di domande generate, rule regola da ricordare.
import { scaleSeq as sc } from './theory.js';

export default [
{ id: 'basi', t: 'Le basi', d: 'Tastiera, mani, ritmo, toni e semitoni.', lessons: [
  { id: 'tastiera', t: 'La mappa della tastiera', steps: [
    { h: 'Sette nomi che si ripetono', p: 'I tasti bianchi si chiamano <b>Do Re Mi Fa Sol La Si</b>, poi si ricomincia da Do. La distanza da un Do al Do successivo si chiama <b>ottava</b>: è la stessa nota, più acuta. Verso destra i suoni salgono, verso sinistra scendono.', show: 'C4=Do D4=Re E4=Mi F4=Fa G4=Sol A4=La B4=Si C5=Do' },
    { h: 'I tasti neri ti orientano', p: 'I neri sono raggruppati a <b>due</b> e a <b>tre</b>. Il <b>Do</b> è il bianco subito a sinistra del gruppo di due; il <b>Fa</b> è subito a sinistra del gruppo di tre. Con questi due punti fissi trovi tutto il resto. Il Do al centro della tastiera si chiama <b>Do centrale</b> (Do4).', show: 'C4=Do F4=Fa C5=Do F5=Fa C3=Do F3=Fa' },
    { h: 'Riconosci i tasti', p: 'Guarda il tasto illuminato e scegli il nome.', gen: ['nome', {}, 5] },
    { h: 'Trova le note', p: 'Ora il contrario: leggi il nome e suona il tasto.', gen: ['nota', {}, 6] },
    { h: 'Da ricordare', rule: 'Do sta a sinistra dei due neri, Fa a sinistra dei tre neri. Dopo il Si torna il Do, un’ottava più su.' },
  ] },
  { id: 'mano', t: 'Le dita e la posizione', steps: [
    { h: 'Ogni dito ha un numero', p: 'Pollice <b>1</b>, indice <b>2</b>, medio <b>3</b>, anulare <b>4</b>, mignolo <b>5</b>. Vale per tutte e due le mani: il pollice è sempre 1. Nell’app la <b class="R">mano destra</b> è blu e la <b class="L">sinistra</b> è arancione; il numerino accanto a ogni nota è il dito da usare.<br>Siediti con i gomiti all’altezza dei tasti, polso morbido, dita curve come se tenessi una pallina.' },
    { h: 'Posizione di Do, mano destra', p: 'Cinque dita su cinque tasti vicini: pollice sul Do, mignolo sul Sol. Premi «Ascolta», guarda la mano, poi «Suona tu»: l’app aspetta la nota giusta.', demo: { title: 'Cinque dita, destra', bpm: 76, r: 'C4:1 D4:2 E4:3 F4:4 G4:5 F4:4 E4:3 D4:2 C4:1/4', l: '' } },
    { h: 'Posizione di Do, mano sinistra', p: 'La sinistra è allo specchio: il <b>mignolo</b> sta sul Do e il pollice sul Sol.', demo: { title: 'Cinque dita, sinistra', bpm: 76, r: '', l: 'C3:5 D3:4 E3:3 F3:2 G3:1 F3:2 E3:3 D3:4 C3:5/4' } },
    { h: 'Le due mani insieme, a specchio', p: 'Partire dai pollici e allargarsi è il modo più facile di unire le mani: le stesse dita suonano nello stesso momento. Si chiama <b>moto contrario</b>.', demo: { title: 'Moto contrario', bpm: 66, r: 'C4:1 D4:2 E4:3 F4:4 G4:5 F4:4 E4:3 D4:2 C4:1/4', l: 'C3:1 B2:2 A2:3 G2:4 F2:5 G2:4 A2:3 B2:2 C3:1/4' } },
    { h: 'Stesse note, dita diverse', p: 'Nel <b>moto parallelo</b> le mani suonano le stesse note, ma le dita sono opposte: 1 con 5, 2 con 4, 3 con 3. È più difficile: vai piano, abbassa la velocità al 50%.', demo: { title: 'Moto parallelo', bpm: 60, r: 'C4:1 D4:2 E4:3 F4:4 G4:5 F4:4 E4:3 D4:2 C4:1/4', l: 'C3:5 D3:4 E3:3 F3:2 G3:1 F3:2 E3:3 D3:4 C3:5/4' } },
    { h: 'Da ricordare', rule: 'Pollice = 1 in entrambe le mani. Prima mani separate, poi insieme, sempre a una velocità in cui non sbagli.' },
  ] },
  { id: 'ritmo', t: 'Il tempo: battute e durate', steps: [
    { h: 'La pulsazione', p: 'La musica ha un battito regolare, come un passo. Spesso i battiti si raggruppano in <b>battute</b> da quattro: <b>UN</b>-due-tre-quattro. Il primo è il più forte. Attiva «Metronomo» qui sotto e senti l’accento.<br>Una nota di un battito è un <b>quarto</b>, di due una <b>metà</b>, di quattro un <b>intero</b>.', demo: { title: 'Quarti, metà, intero', bpm: 72, r: 'E4:3 E4:3 E4:3 E4:3 | E4:3/2 E4:3/2 | E4:3/4', l: '' } },
    { h: 'Dividere il battito', p: 'Due note in un battito sono <b>ottavi</b>. Conta «un-e-due-e-tre-e-quattro-e»: i numeri sono i battiti, le «e» stanno in mezzo.', demo: { title: 'Ottavi', bpm: 66, r: 'C4:1/0.5 D4:2/0.5 E4:3 C4:1/0.5 D4:2/0.5 E4:3 | G4:5/0.5 F4:4/0.5 E4:3/0.5 D4:2/0.5 C4:1/2', l: '' } },
    { h: 'Una mano tiene, l’altra si muove', p: 'È il seme di tutta la musica per pianoforte: la sinistra tiene note lunghe, la destra canta. Non staccare la sinistra finché non cambia nota.', demo: { title: 'Prima indipendenza', bpm: 66, r: 'E4:3 D4:2 C4:1 D4:2 | E4:3 F4:4 G4:5/2 | F4:4 E4:3 D4:2 E4:3 | C4:1/4', l: 'C3:5/4 C3:5/4 G3:1/4 C3:5/4' } },
    { h: 'Verifica', q: { d: 'In una battuta di quattro battiti, quante metà ci stanno?', opts: ['Due', 'Quattro', 'Otto', 'Una'], a: 0, w: 'Una metà vale due battiti: 2 + 2 = 4.' } },
    { h: 'Da ricordare', rule: 'I battiti 1 e 3 sono forti, 2 e 4 deboli. Più avanti questa differenza deciderà dove mettere le note dell’accordo e dove le note di passaggio.' },
  ] },
  { id: 'toni', t: 'Toni, semitoni, diesis e bemolli', steps: [
    { h: 'La distanza più piccola', p: 'Da un tasto a quello <b>immediatamente vicino</b>, bianco o nero, c’è un <b>semitono</b>. Due semitoni fanno un <b>tono</b>. Fra Mi e Fa e fra Si e Do non c’è il nero: lì i tasti bianchi distano solo un semitono.', demo: { title: 'Tutti i semitoni', bpm: 90, r: 'C4:1 C#4:3 D4:1 D#4:3 E4:1 F4:2 F#4:3 G4:1 G#4:3 A4:1 A#4:3 B4:1 C5:2/4', l: '' } },
    { h: 'Diesis e bemolle', p: 'Il <b>diesis ♯</b> alza di un semitono, il <b>bemolle ♭</b> abbassa di un semitono. Quindi ogni tasto nero ha due nomi: il nero fra Do e Re è <b>Do♯</b> oppure <b>Re♭</b>. Il suono è lo stesso, il nome dipende dalla scala in cui ti trovi.', show: 'C#4=Do♯ D#4=Mi♭ F#4=Fa♯ G#4=La♭ A#4=Si♭' },
    { h: 'Trova i neri', gen: ['nota', { black: 1 }, 6] },
    { h: 'Verifica', q: { d: 'Fra quali tasti bianchi c’è solo un semitono?', opts: ['Mi–Fa e Si–Do', 'Do–Re e Fa–Sol', 'La–Si e Re–Mi', 'Sol–La e Mi–Fa'], a: 0, w: 'Sono i due punti senza tasto nero in mezzo.' } },
    { h: 'Da ricordare', rule: 'Semitono = tasto vicino. Tono = due semitoni. Tutta l’armonia si misura con queste due distanze.' },
  ] },
] },

{ id: 'scale', t: 'Scale e intervalli', d: 'Da dove vengono le note di un brano.', lessons: [
  { id: 'maggiore', t: 'La scala maggiore', steps: [
    { h: 'Una scala è una ricetta', p: 'Una <b>scala</b> sceglie sette note fra le dodici. La scala maggiore segue sempre questa ricetta: <b>Tono Tono Semitono Tono Tono Tono Semitono</b>. Partendo da Do cadono tutti tasti bianchi.<br>Nota il <b>pollice</b> che passa sotto il medio per arrivare al Fa: impari il gesto nella sezione Tecnica.', demo: { title: 'Do maggiore, destra', bpm: 84, r: sc('C', 'magg', 'R'), l: '' } },
    { h: 'La sinistra', p: 'La sinistra sale 5-4-3-2-1, poi il medio <b>scavalca</b> il pollice: 3-2-1.', demo: { title: 'Do maggiore, sinistra', bpm: 84, r: '', l: sc('C', 'magg', 'L') } },
    { h: 'La stessa ricetta da Sol', p: 'Partendo da Sol, per rispettare la ricetta il Fa deve salire a <b>Fa♯</b>. Ecco perché esistono le tonalità con i diesis: tengono uguali le distanze.', demo: { title: 'Sol maggiore', bpm: 84, r: sc('G', 'magg', 'R', { from: 55 }), l: '' } },
    { h: 'E da Fa', p: 'Partendo da Fa serve un <b>Si♭</b>. La destra qui usa 1-2-3-4 e poi passa il pollice, così evita di mettere il pollice sul nero.', demo: { title: 'Fa maggiore', bpm: 84, r: sc('F', 'magg', 'R'), l: '' } },
    { h: 'Costruiscile tu', p: 'Suona le scale salendo, contando T-T-S-T-T-T-S.', gen: ['scalaSu', { keys: ['C', 'G', 'F', 'D'] }, 4] },
    { h: 'Da ricordare', rule: 'Scala maggiore = T T S T T T S. I semitoni stanno fra 3° e 4° grado e fra 7° e 8°. Cambia la nota di partenza, non la ricetta.' },
  ] },
  { id: 'gradi', t: 'I gradi e la loro forza', steps: [
    { h: 'Numeri al posto dei nomi', p: 'Ogni nota della scala ha un numero, il suo <b>grado</b>. Ragionare per gradi ti permette di suonare la stessa idea in qualsiasi tonalità.<br>1 tonica · 2 sopratonica · 3 mediante · 4 sottodominante · 5 dominante · 6 sopradominante · 7 sensibile.', show: 'C4=1 D4=2 E4=3 F4=4 G4=5 A4=6 B4=7 C5=1' },
    { h: 'Note ferme e note che spingono', p: 'I gradi <b>1, 3 e 5</b> sono stabili: ci si può fermare. Gli altri vogliono muoversi verso il vicino stabile: <b>7→1</b>, <b>4→3</b>, <b>2→1</b>, <b>6→5</b>. Ascolta la tensione e poi il riposo.', demo: { title: 'Attrazioni', bpm: 60, r: 'B4:4/2 C5:5/2 | F4:4/2 E4:3/2 | D4:2/2 C4:1/2 | A4:5/2 G4:4/2', l: 'C3:5+G3:1/4 C3:5+G3:1/4 C3:5+G3:1/4 C3:5+G3:1/4' } },
    { h: 'La sensibile', p: 'Il 7° grado dista solo un semitono dalla tonica: è la nota che «vuole» di più. Suona la scala e fermati sul Si. Senti che manca qualcosa? Quel bisogno è il motore dell’armonia.', demo: { title: 'Scala con attesa', bpm: 92, r: 'C4:1 D4:2 E4:3 F4:1 G4:2 A4:3 B4:4/4 C5:5/4', l: '' } },
    { h: 'Verifica', q: { d: 'In Sol maggiore, qual è la sensibile?', opts: ['Fa♯', 'Fa', 'Re', 'La'], a: 0, w: 'È la nota un semitono sotto la tonica Sol.' } },
    { h: 'Da ricordare', rule: 'Stabili: 1, 3, 5. Mobili: 2, 4, 6, 7. Una melodia si muove fra le due famiglie: tensione, poi riposo.' },
  ] },
  { id: 'intervalli', t: 'Gli intervalli', steps: [
    { h: 'Misurare la distanza', p: 'Un <b>intervallo</b> è la distanza fra due note. Il nome si trova contando i nomi delle note, compresa la prima: Do–Mi è una <b>terza</b> (Do, Re, Mi), Do–Sol una <b>quinta</b>.', demo: { title: 'Intervalli da Do', bpm: 76, r: 'C4:1 D4:2 C4:1 E4:3 C4:1 F4:4 C4:1 G4:5 C4:1 A4:5 C4:1 B4:5 C4:1 C5:5/3', l: '' } },
    { h: 'Maggiori, minori, giusti', p: 'Seconde, terze, seste e settime possono essere <b>maggiori</b> o <b>minori</b> (un semitono in meno). Quarte, quinte e ottave sono <b>giuste</b>.<br>Le più importanti: terza minore 3 semitoni, <b>terza maggiore 4</b>, quarta giusta 5, <b>quinta giusta 7</b>, ottava 12.', demo: { title: 'Terza maggiore e minore', bpm: 60, r: 'C4:1 E4:3 C4:1+E4:3/2 | C4:1 Eb4:3 C4:1+Eb4:3/2', l: '' } },
    { h: 'Consonanza e dissonanza', p: 'Terze, seste, quinte e ottave suonano distese: <b>consonanti</b>. Seconde, settime e <b>tritono</b> (6 semitoni) suonano tese: <b>dissonanti</b>. Dissonante non vuol dire brutto, vuol dire «in movimento».', demo: { title: 'Dissonanze che si risolvono', bpm: 56, r: 'B3:1+F4:5/2 C4:1+E4:3/2 | F4:4+G4:5/2 E4:3+G4:5/2', l: '' } },
    { h: 'Costruisci gli intervalli', gen: ['intSu', { set: [3, 4, 5, 7] }, 6] },
    { h: 'Allena l’orecchio', p: 'Trucco: associa ogni intervallo all’inizio di una melodia che conosci. Seconda maggiore: <i>Fra Martino</i>. Terza maggiore: <i>When the Saints</i>. Quinta: <i>Brilla brilla la stellina</i>. Ottava: <i>Over the Rainbow</i>.', gen: ['intOr', { set: [2, 4, 7, 12] }, 5] },
    { h: 'Da ricordare', rule: 'Terza maggiore = 4 semitoni, terza minore = 3, quinta giusta = 7. Con questi tre numeri costruisci quasi tutti gli accordi.' },
  ] },
  { id: 'minore', t: 'La scala minore', steps: [
    { h: 'Lo stesso materiale, un altro centro', p: 'Prendi le note di Do maggiore ma parti da <b>La</b>: ottieni La minore naturale. Do maggiore e La minore sono <b>relative</b>: stesse note, casa diversa. La relativa minore si trova una terza minore sotto la tonica maggiore.', demo: { title: 'La minore naturale', bpm: 80, r: sc('A', 'min', 'R', { from: 57 }), l: '' } },
    { h: 'La minore armonica', p: 'Nella naturale il 7° grado (Sol) dista un tono dalla tonica: non spinge. Per avere una vera sensibile lo si alza: <b>Sol♯</b>. È la scala da cui nasce la dominante del modo minore. Il salto Fa–Sol♯ le dà il colore caratteristico.', demo: { title: 'La minore armonica', bpm: 80, r: sc('A', 'arm', 'R', { from: 57 }), l: '' } },
    { h: 'La minore melodica', p: 'Per cantare meglio, salendo si alza anche il 6° (Fa♯ e Sol♯); scendendo si torna alla naturale.', demo: { title: 'La minore melodica', bpm: 80, r: 'A3:1 B3:2 C4:3 D4:1 E4:2 F#4:3 G#4:4 A4:5 G4:4 F4:3 E4:2 D4:1 C4:3 B3:2 A3:1/2', l: '' } },
    { h: 'Verifica', q: { d: 'Quale nota distingue La minore armonica dalla naturale?', opts: ['Sol♯', 'Fa♯', 'Do♯', 'Si♭'], a: 0, w: 'È il 7° grado alzato: diventa sensibile.' } },
    { h: 'Suonale', gen: ['scalaSu', { types: ['min', 'arm'], keys: ['A', 'E', 'D'] }, 3] },
    { h: 'Da ricordare', rule: 'Naturale per le note, armonica per gli accordi, melodica per le melodie che salgono. A decidere il carattere minore è la terza: 3 semitoni dalla tonica.' },
  ] },
  { id: 'quinte', t: 'Tonalità e circolo delle quinte', steps: [
    { h: 'Cos’è una tonalità', p: 'Dire «siamo in Sol maggiore» significa: la casa è Sol, le note sono quelle della sua scala. Le alterazioni fisse si scrivono all’inizio del rigo: è l’<b>armatura di chiave</b>.', show: 'G4=1 A4=2 B4=3 C5=4 D5=5 E5=6 F#5=7 G5=1' },
    { h: 'Salire per quinte', p: 'Da Do, ogni volta che sali di una <b>quinta</b> aggiungi un <b>diesis</b>: Do 0, Sol 1, Re 2, La 3, Mi 4, Si 5. L’ultimo diesis aggiunto è sempre la sensibile della nuova tonalità.', demo: { title: 'Toniche per quinte', bpm: 60, r: '', l: 'C2:5 G2:1 D3:5 A3:1/5' }, circle: 1 },
    { h: 'Scendere per quinte', p: 'Nell’altro verso si aggiunge un <b>bemolle</b>: Fa 1, Si♭ 2, Mi♭ 3, La♭ 4, Re♭ 5. Tonalità vicine nel circolo hanno sei note su sette in comune: per questo passare dall’una all’altra suona naturale.', circle: 1 },
    { h: 'Allenati', gen: ['armat', {}, 6] },
    { h: 'Da ricordare', rule: 'Una quinta su = un diesis in più. Una quinta giù = un bemolle in più. Vicine nel circolo = facili da collegare quando componi.' },
  ] },
] },
];