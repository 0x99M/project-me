// Static markup for /hearts-v48. The engine draws the beads into the first canvas and three.js draws the table and the puzzle pieces into the second, which lies over it; React never re-renders either.
export const MARKUP = `
  <canvas id="hv48-gl" tabindex="0" role="img" aria-label="A wooden table under a warm lamp, and the pieces of a jigsaw puzzle lying about on it, face up, turned every way. A gold piece lifts, wanders over the table alone, and is set down. Then a rose piece lifts and wanders alone, and is set down a little way off. The two lift again, turn the same way, come side by side and go down together, the knob of the one in the hole of the other: they fit. Then the other pieces come, one after another, the nearest first, each turning as it comes and locking on. The finished puzzle is a heart, gold in one half and rose in the other. Pale paint comes up in its picture: an M in the gold half and an S in the rose half. With each beat the heart brightens. After a touch the view pulls back: all of it is inside a glass bead, one of many on the outline of a giant heart; thirty-five of the beads hold scenes and the rest are empty glass. The table and the pieces are a scene in three dimensions, drawn live."></canvas>
  <canvas id="hv48-3d" aria-hidden="true"></canvas>
  <div class="tap" aria-hidden="true"></div>
  <p class="next" lang="en">M <span>&#9829;&#xFE0E;</span> S</p>
  <p class="nope">هذا المتصفّح لا يستطيع عرض هذه الصفحة.</p>
`;
