// Static markup for /hearts-v82. The engine draws the beads into the first canvas and three.js draws the orrery into the second, which lies over it; React never re-renders either.
export const MARKUP = `
  <canvas id="hv82-gl" tabindex="0" role="img" aria-label="A great brass machine of the heavens hangs among the stars: rings within rings, toothed wheels, and worlds that ride on the rings. It has stopped, its brass is dark and its worlds are grey. In the middle, where its sun should be, a rose light waits. A gold light comes from far off, past the still worlds, round through the rings and straight to her. When he is with her the machine has its sun again: the wheels turn, every round ring bends into a heart, and the worlds take their colours and go round. It never stops, gold on his side and rose on hers, and the dark behind it fills with light. Last small white hearts settle before it, an M and an S. With each beat the lamps glow. After a touch the view pulls back: all of it is inside a glass bead, one of many on the outline of a giant heart; sixty-nine beads hold scenes, the others are empty glass. The machine is a scene in three dimensions, drawn live."></canvas>
  <canvas id="hv82-3d" aria-hidden="true"></canvas>
  <div class="tap" aria-hidden="true"></div>
  <p class="next" lang="en">M <span>&#9829;&#xFE0E;</span> S</p>
  <p class="nope">هذا المتصفّح لا يستطيع عرض هذه الصفحة.</p>
`;
