// Static markup for /hearts-v60. The engine draws the beads into the first canvas and three.js draws the maze into the second, which lies over it; React never re-renders either.
export const MARKUP = `
  <canvas id="hv60-gl" tabindex="0" role="img" aria-label="A garden maze of clipped hedges before dawn, dark. In its middle a rose light waits. A gold light comes to the gate at the foot of the maze, goes in, and takes the right turn every time, not one wrong way; small lamps wake on the gravel behind it. It reaches the rose light and stays beside it. From where the two stand the hedges come into flower, further and further out, gold flowers on the one side and rose on the other, and the day comes; small flowers open in the lawn. Seen from above, the maze is a heart. Last small lanterns rise over it, an M and an S. With each beat the two lights and the flowers brighten. After a touch the view pulls back: all of it is inside a glass bead, one of many on the outline of a giant heart; forty-seven beads hold scenes, the others are empty glass. The maze is a scene in three dimensions, drawn live."></canvas>
  <canvas id="hv60-3d" aria-hidden="true"></canvas>
  <div class="tap" aria-hidden="true"></div>
  <p class="next" lang="en">M <span>&#9829;&#xFE0E;</span> S</p>
  <p class="nope">هذا المتصفّح لا يستطيع عرض هذه الصفحة.</p>
`;
