// Static markup for /hearts-v54. The engine draws the beads into the first canvas and three.js draws the pond and its boats into the second, which lies over it; React never re-renders either.
export const MARKUP = `
  <canvas id="hv54-gl" tabindex="0" role="img" aria-label="A pond in daylight, seen from straight above: clear green-blue water with the sun's net of light moving in it, a few blossoms afloat. A boat folded of gold paper drifts in from the one side, alone, turning as it goes, and comes to rest. Then one of rose paper, alone, from the other side. The two turn to each other and drift together in the middle, side by side. Then the others come: small paper boats from both shores, gold from the one and rose from the other, and they moor bow to stern round the two: a heart of paper boats. White blossoms drift in and lie inside it, an M and an S. With each beat the boats stir. After a touch the view pulls back: all of it is inside a glass bead, one of many on the outline of a giant heart; forty-one beads hold scenes, the others are empty glass. The pond and the boats are a scene in three dimensions, drawn live."></canvas>
  <canvas id="hv54-3d" aria-hidden="true"></canvas>
  <div class="tap" aria-hidden="true"></div>
  <p class="next" lang="en">M <span>&#9829;&#xFE0E;</span> S</p>
  <p class="nope">هذا المتصفّح لا يستطيع عرض هذه الصفحة.</p>
`;
