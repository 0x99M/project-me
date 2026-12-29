// Static markup for /hearts-v78. The engine draws the beads into the first canvas and three.js draws the ring into the second, which lies over it; React never re-renders either.
export const MARKUP = `
  <canvas id="hv78-gl" tabindex="0" role="img" aria-label="A great world with the sun behind it, and round it only a cloud of broken ice, dark and adrift. Over its night side a rose light waits. A gold light finds its way in through the ice, straight to her. When he is with her the sun comes up from behind the world; every piece of ice leaves its drifting and takes its place with the others, and from under the two a ring draws itself out both ways and closes at the top. It is a ring in the shape of a heart, that goes round and round the world, gold on his side and rose on hers. Last small white hearts settle before it, an M and an S. With each beat the edge of the ring glows. After a touch the view pulls back: all of it is inside a glass bead, one of many on the outline of a giant heart; sixty-five beads hold scenes, the others are empty glass. The ring is a scene in three dimensions, drawn live."></canvas>
  <canvas id="hv78-3d" aria-hidden="true"></canvas>
  <div class="tap" aria-hidden="true"></div>
  <p class="next" lang="en">M <span>&#9829;&#xFE0E;</span> S</p>
  <p class="nope">هذا المتصفّح لا يستطيع عرض هذه الصفحة.</p>
`;
