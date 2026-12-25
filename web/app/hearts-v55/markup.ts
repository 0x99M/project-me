// Static markup for /hearts-v55. The engine draws the beads into the first canvas and three.js draws the meadow and its fireflies into the second, which lies over it; React never re-renders either.
export const MARKUP = `
  <canvas id="hv55-gl" tabindex="0" role="img" aria-label="A meadow at night, seen from straight above: dark grass, a few pale flowers closed for the night. A firefly with a gold light flies in from the one side, alone, flashing in its own time, and settles. Then one with a rose light, alone, from the other side, in a time of its own. The gold one flashes and the rose one answers, turn by turn; they fly to each other and meet in the middle, and now they flash together. Then small lights wake all over the grass, gold on the one side and rose on the other, each flashing in its own time, and they rise and gather round the two: a heart of fireflies. One by one they fall into step, until the whole heart flashes as one and then stays alight. Small still lights come on inside it, an M and an S. With each beat the lights swell. After a touch the view pulls back: all of it is inside a glass bead, one of many on the outline of a giant heart; forty-two beads hold scenes, the others are empty glass. The meadow and the fireflies are a scene in three dimensions, drawn live."></canvas>
  <canvas id="hv55-3d" aria-hidden="true"></canvas>
  <div class="tap" aria-hidden="true"></div>
  <p class="next" lang="en">M <span>&#9829;&#xFE0E;</span> S</p>
  <p class="nope">هذا المتصفّح لا يستطيع عرض هذه الصفحة.</p>
`;
