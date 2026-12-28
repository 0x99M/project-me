// Static markup for /hearts-v70. The engine draws the beads into the first canvas and three.js draws the cenote into the second, which lies over it; React never re-renders either.
export const MARKUP = `
  <canvas id="hv70-gl" tabindex="0" role="img" aria-label="A cave deep under the ground, dark, still water in it, and over a stone in the water a rose light waits. From high up in the dark a gold light comes down, straight to her, past the hanging stones, and small lights wake on the rock beside his way. When he is with her the rock over them opens: stone after stone lifts away, and the opening is a heart full of morning sky, gold on his side and rose on hers. The sun falls through it into the water, the water turns blue and green and holds a second heart, flowers open round the rim, vines hang down, thin falls run, white birds come in. Last small white hearts settle before the sky, an M and an S. With each beat the lights glow. After a touch the view pulls back: all of it is inside a glass bead, one of many on the outline of a giant heart; fifty-seven beads hold scenes, the others are empty glass. The cave is a scene in three dimensions, drawn live."></canvas>
  <canvas id="hv70-3d" aria-hidden="true"></canvas>
  <div class="tap" aria-hidden="true"></div>
  <p class="next" lang="en">M <span>&#9829;&#xFE0E;</span> S</p>
  <p class="nope">هذا المتصفّح لا يستطيع عرض هذه الصفحة.</p>
`;
