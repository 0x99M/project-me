// Static markup for /hearts-v85. The engine draws the beads into the first canvas and three.js draws the worlds into the second, which lies over it; React never re-renders either.
export const MARKUP = `
  <canvas id="hv85-gl" tabindex="0" role="img" aria-label="Among the stars and the planets stands a round gate, and in it is another world, and in that world another gate. All of them sleep, grey and still. In the last one a rose light waits. A gold light goes in at the first gate and through one world after another, a sky of clouds, a sea with fish, a garden, straight to her. When he is with her the last world wakes. The two come back together, and every world wakes as they come through it, and every gate becomes a heart. Then all the worlds are seen at once, one in another, a heart in a heart, and the stars all round. Last small white hearts settle before it, an M and an S. With each beat the frames glow. After a touch the view pulls back: all of it is inside a glass bead, one of many on the outline of a giant heart; seventy-two beads hold scenes, the others are empty glass. The worlds are a scene in three dimensions, drawn live."></canvas>
  <canvas id="hv85-3d" aria-hidden="true"></canvas>
  <div class="tap" aria-hidden="true"></div>
  <p class="next" lang="en">M <span>&#9829;&#xFE0E;</span> S</p>
  <p class="nope">هذا المتصفّح لا يستطيع عرض هذه الصفحة.</p>
`;
