// Static markup for /hearts-v73. The engine draws the beads into the first canvas and three.js draws the glasshouse into the second, which lies over it; React never re-renders either.
export const MARKUP = `
  <canvas id="hv73-gl" tabindex="0" role="img" aria-label="A night of rain in a dark wood; by a pond stands an old house of glass, shut and dark, its panes blind with dust, and in it a rose light waits. A gold light comes through the wood, straight to her, lamp after lamp waking beside his way, over the stones in the pond and in at the door. When he is with her the house grows warm: light runs along its ribs, the panes clear, palms and fruit trees and flowers fill it to the roof, gold on his side and rose on hers; the rain stops and the stars come out: the front of the house is a heart full of garden, and the pond holds it a second time. Last small white hearts settle on the panes, an M and an S. With each beat the lights glow. After a touch the view pulls back: all of it is inside a glass bead, one of many on the outline of a giant heart; sixty beads hold scenes, the others are empty glass. The house is a scene in three dimensions, drawn live."></canvas>
  <canvas id="hv73-3d" aria-hidden="true"></canvas>
  <div class="tap" aria-hidden="true"></div>
  <p class="next" lang="en">M <span>&#9829;&#xFE0E;</span> S</p>
  <p class="nope">هذا المتصفّح لا يستطيع عرض هذه الصفحة.</p>
`;
