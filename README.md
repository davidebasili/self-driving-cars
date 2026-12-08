# Auto che imparano a guidare

Una popolazione di auto impara a girare su una pista senza che nessuno le programmi per farlo. Ogni auto ha sette sensori e una piccola rete neurale con pesi casuali; a ogni generazione le auto che arrivano più lontano vengono copiate, con piccole modifiche, nella successiva. È una forma di neuroevoluzione: niente gradienti, niente backpropagation, solo selezione.

Tutto è scritto in JavaScript puro, senza librerie e senza passaggi di build.

**Demo:** https://davidebasili.github.io/self-driving-cars/

![La simulazione alla generazione 8: l'auto in testa con i suoi sensori, la rete neurale e il grafico dei progressi](docs/screenshot.jpg)

## Cosa si vede

- **La pista**, generata a caso da un seed: un cerchio deformato con alcune armoniche, scartando le forme con curve troppo strette.
- **Le auto**: quella in testa è arancione e mostra i suoi sette raggi, che passano dal giallo al rosso quando il muro si avvicina. Le auto eliminate restano dove si sono fermate.
- **Il cervello dell'auto in testa**: la rete neurale disegnata in tempo reale, con i valori dei sensori a sinistra e i comandi (sterzo e gas) a destra. Il colore dei collegamenti è il segno del peso, lo spessore è la sua forza.
- **Il grafico dei progressi**: distanza migliore e media della popolazione per ogni generazione, in giri di pista.

Di solito la prima generazione si schianta quasi tutta, la seconda o la terza completa già dei giri interi e nelle successive sale la media di tutta la popolazione.

## Come funziona

1. **Sensori.** Ogni auto lancia sette raggi tra -90 e +90 gradi e misura la distanza dal muro. La pista viene disegnata una volta su un canvas nascosto e letta come mappa di pixel, così il raycast è solo una serie di letture in un array.
2. **Rete neurale.** 8 ingressi (sette sensori più la velocità), 8 neuroni nascosti con tanh, 2 uscite: sterzo e acceleratore. Tutti i pesi stanno in un unico `Float32Array`, il genoma.
3. **Punteggio.** La posizione di ogni auto viene proiettata sulla linea centrale della pista per sapere quanta strada ha fatto. Chi tocca il muro si ferma, chi non avanza per tre secondi viene eliminato.
4. **Evoluzione.** Il 10% migliore passa invariato. Il resto della popolazione sono copie dei migliori, scelti più spesso se sono in alto in classifica, con rumore gaussiano su una parte dei pesi.

Ogni generazione parte da punti diversi della pista, così le auto imparano tutte le curve. Il pulsante **Nuova pista** cambia tracciato tenendo gli stessi cervelli: se le auto continuano a girare vuol dire che hanno imparato a guidare, non a memorizzare un percorso.

Dal pannello Parametri si possono cambiare numero di auto, neuroni nascosti, intensità della mutazione e partenze sparse.

## Struttura

| File | Contenuto |
|---|---|
| `js/track.js` | Generazione della pista, mappa di collisione, raycast, proiezione sulla linea centrale |
| `js/nn.js` | Rete neurale e mutazione |
| `js/sim.js` | Fisica dell'auto, sensori, popolazione e selezione |
| `js/render.js` | Disegno su canvas di pista, auto, rete e grafico |
| `js/main.js` | Ciclo di animazione, controlli e statistiche |

## Avvio in locale

Sono moduli ES, quindi serve un piccolo server statico:

```bash
git clone https://github.com/davidebasili/self-driving-cars.git
cd self-driving-cars
python3 -m http.server 8000
```

e poi apri http://localhost:8000. Aggiungendo `?seed=3` all'indirizzo si ottiene sempre la stessa pista.

## Crediti

L'idea viene dal corso [Self-Driving Car with JavaScript](https://www.youtube.com/watch?v=Rs_rAxEsAvI) di freeCodeCamp. Il codice di questo progetto è scritto da zero e usa un approccio diverso (pista chiusa generata a caso, selezione di popolazione invece del solo migliore).

Licenza MIT.
