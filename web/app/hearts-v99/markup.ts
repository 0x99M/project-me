// Static markup for /hearts-v99. The engine draws the beads into the first canvas and three.js draws the ribbons into the second, which lies over it; React never re-renders either.
export const MARKUP = `
  <canvas id="hv99-gl" tabindex="0" role="img" aria-label="A small rose light is wrapped in three worlds, one in another: seas and lands, then a world of coloured winds, then a night with its stars. Each is made of ribbons that lie edge to edge. A gold light goes round them, and where he goes the ribbons come off with all that is on them, and float about like the arms of a galaxy. When the last is off there is only she, and he is with her. Then the ribbons come back and wind themselves round the two: a heart, gold on his side and rose on hers, with light between the ribbons. The small worlds about them have opened too, and there is a light in each. Morning comes. Last small white hearts settle on it, an M and an S. With each beat the ribbons of the heart glow. After a touch the view pulls back: all of it is inside a glass bead, one of many on the outline of a giant heart; eighty-six beads hold scenes, the others are empty glass. The unwound world is a scene in three dimensions, drawn live."></canvas>
  <canvas id="hv99-3d" aria-hidden="true"></canvas>
  <div class="tap" aria-hidden="true"></div>
  <p class="next" lang="en">M <span>&#9829;&#xFE0E;</span> S</p>
  <p class="nope">هذا المتصفّح لا يستطيع عرض هذه الصفحة.</p>
`;
