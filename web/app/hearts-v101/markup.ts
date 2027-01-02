// Static markup for /hearts-v101. The engine draws the beads into the first canvas and three.js draws the colours into the second, which lies over it; React never re-renders either.
export const MARKUP = `
  <canvas id="hv101-gl" tabindex="0" role="img" aria-label="A night with no colour in it: seven grey worlds, and far away one small rose light. A gold light goes to seek her, and behind it runs a road of seven threads of light. To each world he passes he leaves one thread, and the world wakes in that colour: fire, canyons, gold sand, forests, seas, cities at night, crystals. He comes to her with only his own light. Then the seven threads come after him, each with its world, and go round the two as seven heart-shaped roads on which the worlds travel; and where all the colours meet there is a heart of clear glass, gold on his side and rose on hers. Morning comes. Last small white hearts settle on it, an M and an S. With each beat the light in the glass glows. After a touch the view pulls back: all of it is inside a glass bead, one of many on the outline of a giant heart; eighty-eight beads hold scenes, the others are empty glass. This view is a scene in three dimensions, drawn live."></canvas>
  <canvas id="hv101-3d" aria-hidden="true"></canvas>
  <div class="tap" aria-hidden="true"></div>
  <p class="next" lang="en">M <span>&#9829;&#xFE0E;</span> S</p>
  <p class="nope">هذا المتصفّح لا يستطيع عرض هذه الصفحة.</p>
`;
