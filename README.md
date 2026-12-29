# portfolio-ASCII

Morgan Koch's portfolio (moekoch.xyz): a game-style main menu set in
one flowing slice of agate, with specimens drawn live in ASCII.

## Run

```
npm install
npm run dev      # http://localhost:5173
npm run build    # static site in dist/
```

## Where things live

- `index.html`: all of the content. Edit copy here.
- `src/styles.css`: palette tokens at the top, then one block per screen.
- `src/phone.css`: the phone layout, upright and sideways. Most sections fit one screen with longer text behind a tap; Experience and About scroll.
- `src/agate.ts`: the stone backdrop, a shader whose bands wrap each screen's `[data-eye]`. `SLICES` sets the colors for each screen.
- `src/ascii.ts`: the ASCII specimens (orchid, salamander, shell, DNA, donut, gamepad) and the canvas renderer.
- `src/main.ts`: menu, keyboard controls, routing and screen transitions.
- `public/`: `portrait.webp` (must be 3:4, what the page loads; `portrait.jpg` is the original) and `resume.pdf`.
- `public/art/`: the drawings on the About page, graded to one paper tone. `-small` files are the previews.

## Controls

Arrow keys or W/S to move, Enter to open, Esc to go back, left/right to
change section, 1 to 6 to jump. Everything also works by mouse and touch,
and with JavaScript off the page falls back to one long document.
