// Static markup for /hearts-v74. The engine draws the beads into the first canvas and three.js draws the valley into the second, which lies over it; React never re-renders either.
export const MARKUP = `
  <canvas id="hv74-gl" tabindex="0" role="img" aria-label="A night of blowing snow in high mountains; behind them, shut in by the peaks, lies a frozen lake, and on its ice a rose light waits. A gold light climbs through the storm to the pass and goes down to her, straight, the snow melting and flowers waking beside his way. When he is with her the ice opens, ring after ring; the snow draws back up the slopes, the meadows flower, gold on his side and rose on hers, streams come down through the firs, and the sun takes peak after peak: the lake the mountains hid is a heart. Last small white hearts settle on the water, an M and an S. With each beat the lights glow. After a touch the view pulls back: all of it is inside a glass bead, one of many on the outline of a giant heart; sixty-one beads hold scenes, the others are empty glass. The valley is a scene in three dimensions, drawn live."></canvas>
  <canvas id="hv74-3d" aria-hidden="true"></canvas>
  <div class="tap" aria-hidden="true"></div>
  <p class="next" lang="en">M <span>&#9829;&#xFE0E;</span> S</p>
  <p class="nope">هذا المتصفّح لا يستطيع عرض هذه الصفحة.</p>
`;
