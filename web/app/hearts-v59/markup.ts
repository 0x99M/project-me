// Static markup for /hearts-v59. The engine draws the beads into the first canvas and three.js draws the tiled floor into the second, which lies over it; React never re-renders either.
export const MARKUP = `
  <canvas id="hv59-gl" tabindex="0" role="img" aria-label="A floor being laid, seen from straight above: a bare bed of grey mortar. In its middle one tile is already set, a star of rose glaze. Far off lies a star of gold glaze, askew. It sets out and goes straight to the rose one, turning true as it comes, and is set down beside it. From the two the floor goes down, tile after tile, stars and crosses of glazed clay: gold stars on the one side and rose on the other, and together they make a heart, a dark blue line round it. Then the rest of the floor is laid round the heart, pale stars and crosses in bands of sea-green, blue and sage that follow the heart outward. Last some tiles in the heart turn white, an M and an S. With each beat the heart's glaze brightens. After a touch the view pulls back: all of it is inside a glass bead, one of many on the outline of a giant heart; forty-six beads hold scenes, the others are empty glass. The floor is a scene in three dimensions, drawn live."></canvas>
  <canvas id="hv59-3d" aria-hidden="true"></canvas>
  <div class="tap" aria-hidden="true"></div>
  <p class="next" lang="en">M <span>&#9829;&#xFE0E;</span> S</p>
  <p class="nope">هذا المتصفّح لا يستطيع عرض هذه الصفحة.</p>
`;
