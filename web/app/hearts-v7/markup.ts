// Static markup for /hearts-v7. The engine draws into the two canvases (the scene, and the water laid over it) and shows the signature and the replay button at the end; React never re-renders it.
export const MARKUP = `
  <canvas id="hv7-cv" tabindex="0" role="img" aria-label="Half a golden heart and half a rose heart lie under clear spring water. The water rises as water-coloured butterflies, which fall asleep across the night sky as small hearts. Each half is a single wing and cannot fly; brought together they make one heart, which warms under a touch, opens down its middle and becomes a butterfly. It wakes the sleeping hearts into butterflies, they settle into one great heart that opens its wings too, and together they fly to the moon, where the water becomes a small home and they rest."></canvas>
  <canvas class="wl" id="hv7-wl" aria-hidden="true"></canvas>
  <p class="sig fade" id="hv7-sig" aria-hidden="true">M<svg viewBox="0 0 100 94"><defs><linearGradient id="hv7-sg" x1="0" y1="0" x2="1" y2="0"><stop offset=".5" stop-color="#f0c76a"/><stop offset=".5" stop-color="#f0506f"/></linearGradient></defs><path fill="url(#hv7-sg)" d="M50 88 C 46 84, 6 60, 6 32 C 6 16, 18 6, 31 6 C 40 6, 47 11, 50 19 C 53 11, 60 6, 69 6 C 82 6, 94 16, 94 32 C 94 60, 54 84, 50 88 Z"/></svg>S</p>
  <button class="again fade" id="hv7-again" type="button" aria-label="Play again">↻</button>
`;
