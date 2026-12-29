// Static markup for /hearts-v75. The engine draws the beads into the first canvas and three.js draws the world into the second, which lies over it; React never re-renders either.
export const MARKUP = `
  <canvas id="hv75-gl" tabindex="0" role="img" aria-label="A deep night between the stars; far off hangs a small world, grey and dead, without air or water, and on it a rose light waits. A gold light comes through the dark, past drifting stones, straight to her. When he is with her the world wakes: grass runs out from the two, trees flower, gold on his side and rose on hers, the seas fill, the air turns blue, clouds gather, its two moons take their colours and the sun comes round: the land of this world is a heart. Then two lights go out from them, gold and rose, down to one point and up on either side; every dead world they pass comes to life, and where they meet a burnt-out sun takes fire: the whole sky is a heart, and the little world lies in its middle. Last small white hearts settle in it, an M and an S. With each beat the lights glow. After a touch the view pulls back: all of it is inside a glass bead, one of many on the outline of a giant heart; sixty-two beads hold scenes, the others are empty glass. The world is a scene in three dimensions, drawn live."></canvas>
  <canvas id="hv75-3d" aria-hidden="true"></canvas>
  <div class="tap" aria-hidden="true"></div>
  <p class="next" lang="en">M <span>&#9829;&#xFE0E;</span> S</p>
  <p class="nope">هذا المتصفّح لا يستطيع عرض هذه الصفحة.</p>
`;
