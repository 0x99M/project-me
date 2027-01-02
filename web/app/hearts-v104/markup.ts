// Static markup for /hearts-v104. The engine draws the beads into the first canvas and three.js draws the hours into the second, which lies over it; React never re-renders either.
export const MARKUP = `
  <canvas id="hv104-gl" tabindex="0" role="img" aria-label="One valley with all the hours of the day and all the seasons of the year in it at once, side by side, each in a slice of its own. A gold light sets out at dawn in spring to seek her, and goes through every hour: noon and summer, evening and the fall of leaves, and the long winter night. There, in the deepest hour, is a small rose light. He comes to her, and the hours open round the two of them like a fan, a whole day and a whole year in one wheel, and the suns and the moons stand round them in a heart. In the heart there are no slices: it is one hour, theirs. Last small white hearts settle on its sky, an M and an S. With each beat the heart glows. After a touch the view pulls back: all of it is inside a glass bead, one of many on the outline of a giant heart; ninety-one beads hold scenes, the others are empty glass. This view is a scene in three dimensions, drawn live."></canvas>
  <canvas id="hv104-3d" aria-hidden="true"></canvas>
  <div class="tap" aria-hidden="true"></div>
  <p class="next" lang="en">M <span>&#9829;&#xFE0E;</span> S</p>
  <p class="nope">هذا المتصفّح لا يستطيع عرض هذه الصفحة.</p>
`;
