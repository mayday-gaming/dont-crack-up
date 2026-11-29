# Don't Crack Up!

Party game comico in vista isometrica, giocabile da browser (anche da telefono).
Sei chiuso in una stanza con altri comici: devi farli ridere senza ridere mai.
Una risata vale un'ammonizione, alla seconda sei fuori. Vince l'ultimo che resta serio.

## Come si gioca

- **Muoversi:** tocca il pavimento.
- **Attaccare:** tocca un concorrente vicino e scegli una battuta (in uno dei tre stili proposti), una faccia, un'imitazione o un oggetto di scena.
- **Difendersi:** quando ti prendono di mira premi **TRATTIENI** (o la barra spaziatrice) mentre l'indicatore è nella zona verde.
- **Strategia:** ogni concorrente ha un punto debole e uno stile a cui è immune. Li scopri osservando le reazioni.
- **Memoria:** le gag ripetute fanno meno effetto. Una gag che ha già fatto ridere può tornare più forte come *tormentone*.
- **Regia:** ogni tanto succede qualcosa: ospiti a sorpresa, blackout, una scatola misteriosa, concorrenti che rientrano travestiti.
- **Scene:** due concorrenti possono partire con una scenetta scritta che colpisce tutti quelli vicini.

## Contenuti

Tutto è dato e si estende senza toccare la logica:

- `src/data/jokes.ts`: template combinabili per stile, battute singole, facce, imitazioni, oggetti, scene, ospiti, travestimenti
- `src/data/characters.ts`: 4 personaggi iconici scritti a mano più un generatore (nome, soprannome, stile, punto debole, carattere, tic, aspetto a strati)

## Sviluppo

```bash
npm install
npm run dev      # sviluppo
npm run build    # typecheck + build in dist/
```

Stack: TypeScript, Phaser 3, Vite. Il deploy su GitHub Pages parte da solo a ogni push su `main` (repo previsto: `mayday-gaming/dont-crack-up`).
