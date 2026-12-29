// Static markup for /hearts-v76. The engine draws the beads into the first canvas and three.js draws the land into the second, which lies over it; React never re-renders either.
export const MARKUP = `
  <canvas id="hv76-gl" tabindex="0" role="img" aria-label="A wide dry land at night; all its rivers have gone, and their beds run from the far mountains to one great empty gorge, and on its floor a rose light waits. A gold light comes down the driest bed of all, straight to her, over the edge and down. When he is with her light runs out from the two, through the cracks of the floor, up the cliffs and along every bed to the mountains, and the rivers come back: from all sides the water runs in, the land greening beside it, and falls into the gorge all round. The gorge fills, trees and cliffs flower, gold on his side and rose on hers, and white birds circle in the spray: the place all the rivers run to is a heart. Last small white hearts settle on the water, an M and an S. With each beat the lights glow. After a touch the view pulls back: all of it is inside a glass bead, one of many on the outline of a giant heart; sixty-three beads hold scenes, the others are empty glass. The land is a scene in three dimensions, drawn live."></canvas>
  <canvas id="hv76-3d" aria-hidden="true"></canvas>
  <div class="tap" aria-hidden="true"></div>
  <p class="next" lang="en">M <span>&#9829;&#xFE0E;</span> S</p>
  <p class="nope">هذا المتصفّح لا يستطيع عرض هذه الصفحة.</p>
`;
