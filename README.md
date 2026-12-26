# portfolio-ASCII

Morgan Koch's portfolio (moekoch.xyz): a game-style main menu over a set of
"herbarium plates" drawn live in ASCII.

## Run

```
npm install
npm run dev      # http://localhost:5173
npm run build    # static site in dist/
```

## Where things live

- `index.html`: all of the content. Edit copy here.
- `src/styles.css`: palette tokens at the top, then one block per screen.
- `src/ascii.ts`: the ASCII specimens (flowers, cherries, shell, DNA) and the canvas renderer.
- `src/main.ts`: menu, keyboard controls, routing and screen transitions.
- `public/`: drop `portrait.jpg` and `resume.pdf` here.

## Controls

Arrow keys or W/S to move, Enter to open, Esc to go back, left/right to
change section, 1 to 6 to jump. Everything also works by mouse and touch,
and with JavaScript off the page falls back to one long document.
