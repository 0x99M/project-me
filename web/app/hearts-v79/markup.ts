// Static markup for /hearts-v79. The engine draws the beads into the first canvas and three.js draws the lamps into the second, which lies over it; React never re-renders either.
export const MARKUP = `
  <canvas id="hv79-gl" tabindex="0" role="img" aria-label="Ahe earth at night, and not a lamp on it. Far round the world a rose light waits in the dark. A gold light flies low over seas and mountains, straight to her, and wherever it passes the lamps come on under it. When he is with her their light goes out over the land: town after town, and the roads from each to the next, gold on his side and rose on hers, while northern lights stand up over the top of the world. From far off all the lamps are one great heart, and the morning begins on the rim of the earth. Last small white hearts settle before it, an M and an S. With each beat the road round the heart glows. After a touch the view pulls back: all of it is inside a glass bead, one of many on the outline of a giant heart; sixty-six beads hold scenes, the others are empty glass. The earth is a scene in three dimensions, drawn live."></canvas>
  <canvas id="hv79-3d" aria-hidden="true"></canvas>
  <div class="tap" aria-hidden="true"></div>
  <p class="next" lang="en">M <span>&#9829;&#xFE0E;</span> S</p>
  <p class="nope">هذا المتصفّح لا يستطيع عرض هذه الصفحة.</p>
`;
