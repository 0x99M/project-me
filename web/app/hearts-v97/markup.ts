// Static markup for /hearts-v97. The engine draws the beads into the first canvas and three.js draws the cube into the second, which lies over it; React never re-renders either.
export const MARKUP = `
  <canvas id="hv97-gl" tabindex="0" role="img" aria-label="In a night where all is square there is a cube, and each of its sides was a world: a sea with the sun and the moon, a wood, a desert, a garden, ice and fire. But it has been turned, and nothing is in its place, and a small rose light is shut in it. A gold light comes and goes round it, and slice by slice it turns, until each world is whole again. Then it opens, and he goes in to her. The pieces go round the two and come together again, but not as a cube: each finds its place in a heart, gold on his side and rose on hers. The square worlds about them are round now. Morning comes. Last small white hearts settle on it, an M and an S. With each beat the pieces of the heart glow. After a touch the view pulls back: all of it is inside a glass bead, one of many on the outline of a giant heart; eighty-four beads hold scenes, the others are empty glass. The cube is a scene in three dimensions, drawn live."></canvas>
  <canvas id="hv97-3d" aria-hidden="true"></canvas>
  <div class="tap" aria-hidden="true"></div>
  <p class="next" lang="en">M <span>&#9829;&#xFE0E;</span> S</p>
  <p class="nope">هذا المتصفّح لا يستطيع عرض هذه الصفحة.</p>
`;
