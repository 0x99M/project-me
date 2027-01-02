// Static markup for /hearts-v103. The engine draws the beads into the first canvas and three.js draws the world into the second, which lies over it; React never re-renders either.
export const MARKUP = `
  <canvas id="hv103-gl" tabindex="0" role="img" aria-label="A world asleep under snow, and deep in the middle of it one small rose light. A gold light goes to seek her, down through all that a world is made of: snow and roots, old stone with shells in it, caves with still water, rooms of crystal, rock with gold in it, the slow fire. At the very middle he finds her, and the world wakes from there outward: the fire runs, the crystals shine, the water lights up, the roots draw the light up, and the trees come into flower. When it is seen whole, the world is a heart, and they are at the heart of it. Last small white hearts settle on it, an M and an S. With each beat the fire in the middle glows. After a touch the view pulls back: all of it is inside a glass bead, one of many on the outline of a giant heart; ninety beads hold scenes, the others are empty glass. This view is a scene in three dimensions, drawn live."></canvas>
  <canvas id="hv103-3d" aria-hidden="true"></canvas>
  <div class="tap" aria-hidden="true"></div>
  <p class="next" lang="en">M <span>&#9829;&#xFE0E;</span> S</p>
  <p class="nope">هذا المتصفّح لا يستطيع عرض هذه الصفحة.</p>
`;
