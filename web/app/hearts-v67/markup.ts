// Static markup for /hearts-v67. The engine draws the beads into the first canvas and three.js draws the field into the second, which lies over it; React never re-renders either.
export const MARKUP = `
  <canvas id="hv67-gl" tabindex="0" role="img" aria-label="A flat land before dawn, mist lying low on it: a field of bare earth in rows inside a canal, windmills standing still round it. In the middle of the field, by a small well, a rose light waits. From far down the gravel way a gold light comes, straight to her: over the wooden bridge and between the rows, the lamps on their posts waking beside his way. When the two are together it goes out from them over the field: the tulips come up out of the earth, row after row, and open, gold on the one side and rose on the other; the mist lifts, the sun rises, the windmills begin to turn, the meadows turn green, butterflies and geese come. The view draws back: inside its canal the field of tulips is a heart. Last some of them turn white, an M and an S. With each beat the lights glow. After a touch the view pulls back: all of it is inside a glass bead, one of many on the outline of a giant heart; fifty-four beads hold scenes, the others are empty glass. The field is a scene in three dimensions, drawn live."></canvas>
  <canvas id="hv67-3d" aria-hidden="true"></canvas>
  <div class="tap" aria-hidden="true"></div>
  <p class="next" lang="en">M <span>&#9829;&#xFE0E;</span> S</p>
  <p class="nope">هذا المتصفّح لا يستطيع عرض هذه الصفحة.</p>
`;
