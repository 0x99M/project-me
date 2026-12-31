// Static markup for /hearts-v92. The engine draws the beads into the first canvas and three.js draws the hourglass into the second, which lies over it; React never re-renders either.
export const MARKUP = `
  <canvas id="hv92-gl" tabindex="0" role="img" aria-label="A great hourglass stands in the night over the edge of a world, and its sand is stars. In the room below is a rose light. A gold light is above; between them there is one way only, the narrowest there is, where time goes through. He goes round with the whirl of the stars, and through, and down to her. And when he is with her, time stands still. The glass is laid on its side, half of the sand is his and half is hers, and it does not run to either side any more; the two rooms round themselves and are the two halves of a heart, and the gold ring at the neck is the line where they are one. All the other glasses far off stand still too. Last small white hearts settle on it, an M and an S. With each beat the gold line between the halves shines. After a touch the view pulls back: all of it is inside a glass bead, one of many on the outline of a giant heart; seventy-nine beads hold scenes, the others are empty glass. The hourglass is a scene in three dimensions, drawn live."></canvas>
  <canvas id="hv92-3d" aria-hidden="true"></canvas>
  <div class="tap" aria-hidden="true"></div>
  <p class="next" lang="en">M <span>&#9829;&#xFE0E;</span> S</p>
  <p class="nope">هذا المتصفّح لا يستطيع عرض هذه الصفحة.</p>
`;
