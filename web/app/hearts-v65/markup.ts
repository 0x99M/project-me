// Static markup for /hearts-v65. The engine draws the beads into the first canvas and three.js draws the hill into the second, which lies over it; React never re-renders either.
export const MARKUP = `
  <canvas id="hv65-gl" tabindex="0" role="img" aria-label="A hill of rice terraces before dawn, dry and grey, no water on it. At its top a rose light waits by the dry spring. From the foot of the hill a gold light comes up, straight to her, terrace after terrace, small lamps waking on the banks beside his way. When the two are together the spring gives water: it fills the top terrace and runs down from one to the next, and each is a mirror of the sky as the sun rises, gold on the one side and rose on the other; the banks turn green, the young rice comes up in rows, the woods round the hill wake. The view draws back: seen from above the terraces are a heart, one inside the other. Last, small lights float on the water, an M and an S. With each beat the lights glow. After a touch the view pulls back: all of it is inside a glass bead, one of many on the outline of a giant heart; fifty-two beads hold scenes, the others are empty glass. The hill is a scene in three dimensions, drawn live."></canvas>
  <canvas id="hv65-3d" aria-hidden="true"></canvas>
  <div class="tap" aria-hidden="true"></div>
  <p class="next" lang="en">M <span>&#9829;&#xFE0E;</span> S</p>
  <p class="nope">هذا المتصفّح لا يستطيع عرض هذه الصفحة.</p>
`;
