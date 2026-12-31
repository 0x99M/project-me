// Static markup for /hearts-v90. The engine draws the beads into the first canvas and three.js draws the lantern into the second, which lies over it; React never re-renders either.
export const MARKUP = `
  <canvas id="hv90-gl" tabindex="0" role="img" aria-label="A great dark hall with arches and a dome; in it a rose light waits, and between her and a gold light stand round screens of brass, cut full of stars. He comes to her through them: each opens at its middle when he is near, and his light goes through the stars and moves over the walls before him. When he is with her the screens come apart, star by star, and all that stood between them comes together about them: a lantern, a great round heart cut full of stars, gold on his side and rose on hers. And the light of the two goes out through it: every wall, the floor and the dome are full of stars. Last small white hearts settle on it, an M and an S. With each beat the stars on the walls shine. After a touch the view pulls back: all of it is inside a glass bead, one of many on the outline of a giant heart; seventy-seven beads hold scenes, the others are empty glass. The hall is a scene in three dimensions, drawn live."></canvas>
  <canvas id="hv90-3d" aria-hidden="true"></canvas>
  <div class="tap" aria-hidden="true"></div>
  <p class="next" lang="en">M <span>&#9829;&#xFE0E;</span> S</p>
  <p class="nope">هذا المتصفّح لا يستطيع عرض هذه الصفحة.</p>
`;
