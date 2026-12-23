// Static markup for /hearts-v45. The engine draws the beads into the first canvas and three.js draws the sky, the water and the birds into the second, which lies over it; React never re-renders either.
export const MARKUP = `
  <canvas id="hv45-gl" tabindex="0" role="img" aria-label="Dusk over still water: the last warm light low in the sky, the first stars above, a dark line of trees on the far shore. A flock of birds comes in from one side, every bird gold in the last light, and wheels in the air alone; it stretches, folds and turns as one. Then a rose flock comes in from the other side and wheels alone. The two flocks drift toward each other and pass into each other: one great turning cloud of gold and rose birds. The cloud opens. Bird after bird finds its place, gold ones on one side and rose ones on the other, until the whole flock is a heart in the sky. Pale birds leave the two halves and draw an M before the gold half and an S before the rose half. With each beat the heart swells a little and brightens. After a touch the view pulls back: all of it is inside a glass bead, one of many on the outline of a giant heart; thirty-two of the beads hold scenes and the rest are empty glass. The sky, the water and the birds are a scene in three dimensions, drawn live."></canvas>
  <canvas id="hv45-3d" aria-hidden="true"></canvas>
  <div class="tap" aria-hidden="true"></div>
  <p class="next" lang="en">M <span>&#9829;&#xFE0E;</span> S</p>
  <p class="nope">هذا المتصفّح لا يستطيع عرض هذه الصفحة.</p>
`;
