// Static markup for /hearts-v80. The engine draws the beads into the first canvas and three.js draws the carpet into the second, which lies over it; React never re-renders either.
export const MARKUP = `
  <canvas id="hv80-gl" tabindex="0" role="img" aria-label="Aigh over a sea of clouds, at night, a great loom with only its bare threads on it, and round it spools with no colour. In the middle of the threads a rose light waits. A gold light comes past the spools with a thread behind it, in and out of the bare ones, straight to her. When he is with her a carpet begins between them and grows, a knot at a time, a garden full of flowers, gold on his side and rose on hers, and the spools take their colours. When its border is shut the loom lets it go, the morning comes, and it flies: a carpet in the shape of a heart, over the clouds. Last small white hearts settle before it, an M and an S. With each beat the edge of the carpet glows. After a touch the view pulls back: all of it is inside a glass bead, one of many on the outline of a giant heart; sixty-seven beads hold scenes, the others are empty glass. The carpet is a scene in three dimensions, drawn live."></canvas>
  <canvas id="hv80-3d" aria-hidden="true"></canvas>
  <div class="tap" aria-hidden="true"></div>
  <p class="next" lang="en">M <span>&#9829;&#xFE0E;</span> S</p>
  <p class="nope">هذا المتصفّح لا يستطيع عرض هذه الصفحة.</p>
`;
