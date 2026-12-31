// Static markup for /hearts-v94. The engine draws the beads into the first canvas and three.js draws the shell into the second, which lies over it; React never re-renders either.
export const MARKUP = `
  <canvas id="hv94-gl" tabindex="0" role="img" aria-label="In the night, before a great wheel of stars that curls as it curls, floats a shell cut open: a winding house of mother-of-pearl, room after room, each a little smaller than the last. In the innermost waits a rose light. A gold light comes in at the mouth and goes to her through every room, and each he comes into fills with light, and a small world comes to live in it. When he is with her the shell opens: behind it was its other half. No other in the world fits it. Side by side, each the mirror of the other, the two halves are a heart, gold on his side and rose on hers, and at its foot is one more room, that is for both. Last small white hearts settle on it, an M and an S. With each beat the light in the rooms grows. After a touch the view pulls back: all of it is inside a glass bead, one of many on the outline of a giant heart; eighty-one beads hold scenes, the others are empty glass. The shell is a scene in three dimensions, drawn live."></canvas>
  <canvas id="hv94-3d" aria-hidden="true"></canvas>
  <div class="tap" aria-hidden="true"></div>
  <p class="next" lang="en">M <span>&#9829;&#xFE0E;</span> S</p>
  <p class="nope">هذا المتصفّح لا يستطيع عرض هذه الصفحة.</p>
`;
