// Static markup for /hearts-v57. The engine draws the beads into the first canvas and three.js draws the sand, the palm and the spring into the second, which lies over it; React never re-renders either.
export const MARKUP = `
  <canvas id="hv57-gl" tabindex="0" role="img" aria-label="Bare sand in daylight, seen from straight above, many date stones lying on it. A light passes over them, from one to another, and stays on one: the chosen one. Far off a spring of clear water wells up in the sand and stays where it is. The chosen stone sets out over the sand, the light with it, and goes straight to the spring. Beside it the stone becomes a palm that stands upright, its shade over the water. Now the water runs: down, and round in two arms that meet at the top, and its way is a heart. Inside it the sand turns green, flowers open, gold on the one side and rose on the other, and two white doves come down and settle by the spring, one on each side. Small white flowers open, an M and an S. With each beat the garden stirs. After a touch the view pulls back: all of it is inside a glass bead, one of many on the outline of a giant heart; forty-four beads hold scenes, the others are empty glass. The sand, the palm and the spring are a scene in three dimensions, drawn live."></canvas>
  <canvas id="hv57-3d" aria-hidden="true"></canvas>
  <div class="tap" aria-hidden="true"></div>
  <p class="next" lang="en">M <span>&#9829;&#xFE0E;</span> S</p>
  <p class="nope">هذا المتصفّح لا يستطيع عرض هذه الصفحة.</p>
`;
