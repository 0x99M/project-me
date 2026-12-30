// Static markup for /hearts-v81. The engine draws the beads into the first canvas and three.js draws the marble run into the second, which lies over it; React never re-renders either.
export const MARKUP = `
  <canvas id="hv81-gl" tabindex="0" role="img" aria-label="A great dark place, and in it the pieces of a toy, adrift: lengths of rail, and marbles of clear glass with no colour. In the middle a rose light waits. A gold light comes rolling down a long slope, round and round a tower and out along the last rail, straight to her. When he is with her every piece of rail goes to its place, one heart round another, and the marbles take their colours, drop on the rails and run, while the morning comes in. It never stops: hundreds of marbles that go round and round in a heart, gold on his side and rose on hers. Last small white hearts settle before it, an M and an S. With each beat the marbles glow. After a touch the view pulls back: all of it is inside a glass bead, one of many on the outline of a giant heart; sixty-eight beads hold scenes, the others are empty glass. The marble run is a scene in three dimensions, drawn live."></canvas>
  <canvas id="hv81-3d" aria-hidden="true"></canvas>
  <div class="tap" aria-hidden="true"></div>
  <p class="next" lang="en">M <span>&#9829;&#xFE0E;</span> S</p>
  <p class="nope">هذا المتصفّح لا يستطيع عرض هذه الصفحة.</p>
`;
