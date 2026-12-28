// Static markup for /hearts-v71. The engine draws the beads into the first canvas and three.js draws the lane into the second, which lies over it; React never re-renders either.
export const MARKUP = `
  <canvas id="hv71-gl" tabindex="0" role="img" aria-label="A long lane of bare trees in the snow, in blue mist, a frozen brook down its middle, and at its far end a rose light waits. A gold light goes in, straight to her, and small flowers wake in the snow beside his way. Then the two come back along the same lane together, and tree after tree leans over to the one across from it and flowers as they pass, gold on his side and rose on hers: every two trees make a heart, heart behind heart to the end of the lane, where the sun comes up. The ice melts, the banks turn green, petals fall, and the pool before the lane holds it all a second time. Last small white hearts settle in the blossom, an M and an S. With each beat the lights glow. After a touch the view pulls back: all of it is inside a glass bead, one of many on the outline of a giant heart; fifty-eight beads hold scenes, the others are empty glass. The lane is a scene in three dimensions, drawn live."></canvas>
  <canvas id="hv71-3d" aria-hidden="true"></canvas>
  <div class="tap" aria-hidden="true"></div>
  <p class="next" lang="en">M <span>&#9829;&#xFE0E;</span> S</p>
  <p class="nope">هذا المتصفّح لا يستطيع عرض هذه الصفحة.</p>
`;
