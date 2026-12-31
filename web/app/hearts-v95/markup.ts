// Static markup for /hearts-v95. The engine draws the beads into the first canvas and three.js draws the paint into the second, which lies over it; React never re-renders either.
export const MARKUP = `
  <canvas id="hv95-gl" tabindex="0" role="img" aria-label="A canvas is bare but for a few drawn lines, and on it shines a small rose light. A gold light comes and is the brush: wherever he goes the world is painted round him in thick strokes of oil, fields and a river, hills with lit windows, mountains, and a night in which every star turns. So he paints his way to her. When he is with her all the paint, still wet, is drawn into one great whirl about the two, and it is a heart: gold on his side and rose on hers, line within line. Morning is painted over the night, and what paint is over goes round them for ever. Last small white hearts settle on it, an M and an S. With each beat the paint in the heart glows. After a touch the view pulls back: all of it is inside a glass bead, one of many on the outline of a giant heart; eighty-two beads hold scenes, the others are empty glass. The painting is a scene in three dimensions, drawn live."></canvas>
  <canvas id="hv95-3d" aria-hidden="true"></canvas>
  <div class="tap" aria-hidden="true"></div>
  <p class="next" lang="en">M <span>&#9829;&#xFE0E;</span> S</p>
  <p class="nope">هذا المتصفّح لا يستطيع عرض هذه الصفحة.</p>
`;
