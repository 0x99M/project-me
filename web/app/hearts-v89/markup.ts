// Static markup for /hearts-v89. The engine draws the beads into the first canvas and three.js draws the rings into the second, which lies over it; React never re-renders either.
export const MARKUP = `
  <canvas id="hv89-gl" tabindex="0" role="img" aria-label="The dark is full of great thin rings, and each of them goes once through every other one, and no two of them touch. Deep within, where they all go round, a rose light waits. A gold light comes in through them from far outside, ring after ring, to her. When he is with her all of it turns in the fourth direction, inside out through the two of them, and comes round again; and the rings nearest about them take the outline of a heart, gold on his side and rose on hers, and run on in it for ever. Not one of them can be taken from the rest. Last small white hearts settle in it, an M and an S. With each beat the rings shine. After a touch the view pulls back: all of it is inside a glass bead, one of many on the outline of a giant heart; seventy-six beads hold scenes, the others are empty glass. The woven heart is a scene in three dimensions, drawn live."></canvas>
  <canvas id="hv89-3d" aria-hidden="true"></canvas>
  <div class="tap" aria-hidden="true"></div>
  <p class="next" lang="en">M <span>&#9829;&#xFE0E;</span> S</p>
  <p class="nope">هذا المتصفّح لا يستطيع عرض هذه الصفحة.</p>
`;
