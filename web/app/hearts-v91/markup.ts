// Static markup for /hearts-v91. The engine draws the beads into the first canvas and three.js draws the sheet into the second, which lies over it; React never re-renders either.
export const MARKUP = `
  <canvas id="hv91-gl" tabindex="0" role="img" aria-label="The world is a single sheet of paper, blue as the night, folded into mountains. A gold light goes over it to a rose light, and the mountains lie down where he goes; small flat papers in the air open into stars. When he is with her the whole sheet rises and folds itself about them. It is not cut anywhere, only folded; and so its two far edges, that had all the world between them, come to lie side by side. Now its other side is out, that nobody had seen: gold on his half and rose on hers, a great round heart. Last small white hearts settle on it, an M and an S. With each beat the paper glows. After a touch the view pulls back: all of it is inside a glass bead, one of many on the outline of a giant heart; seventy-eight beads hold scenes, the others are empty glass. The sheet is a scene in three dimensions, drawn live."></canvas>
  <canvas id="hv91-3d" aria-hidden="true"></canvas>
  <div class="tap" aria-hidden="true"></div>
  <p class="next" lang="en">M <span>&#9829;&#xFE0E;</span> S</p>
  <p class="nope">هذا المتصفّح لا يستطيع عرض هذه الصفحة.</p>
`;
