// Static markup for /hearts-v77. The engine draws the beads into the first canvas and three.js draws the galaxies into the second, which lies over it; React never re-renders either.
export const MARKUP = `
  <canvas id="hv77-gl" tabindex="0" role="img" aria-label="Ahe empty dark and two galaxies far from each other, each with a heart of light at its middle. The gold one sets out past bare worlds that take its light, straight to the rose one. They swing once round each other, their stars are drawn out in long arms and let go, and every star of the two finds its place with the others; a ring of light goes out, worlds and far galaxies light up, comets come. What they are together is one galaxy, a heart that turns, gold on his side and rose on hers. Last small white hearts settle before it, an M and an S. With each beat its edge glows. After a touch the view pulls back: all of it is inside a glass bead, one of many on the outline of a giant heart; sixty-four beads hold scenes, the others are empty glass. The galaxies are a scene in three dimensions, drawn live."></canvas>
  <canvas id="hv77-3d" aria-hidden="true"></canvas>
  <div class="tap" aria-hidden="true"></div>
  <p class="next" lang="en">M <span>&#9829;&#xFE0E;</span> S</p>
  <p class="nope">هذا المتصفّح لا يستطيع عرض هذه الصفحة.</p>
`;
