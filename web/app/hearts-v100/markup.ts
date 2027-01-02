// Static markup for /hearts-v100. The engine draws the beads into the first canvas and three.js draws the pieces into the second, which lies over it; React never re-renders either.
export const MARKUP = `
  <canvas id="hv100-gl" tabindex="0" role="img" aria-label="Broken pieces lie everywhere in the night, and there is no sense in them. A small rose light is among them, and a gold light goes to her. At three places on his way the eye stands just where the pieces fall into line, and they are a world with its seas, a world with a ring, a moon. Not one piece has moved: each only lies nearer or farther on its own line of sight. When he is with her the eye comes round to where they look from, and all that is left falls into line too: a heart with one picture over all of it, gold on his side and rose on hers, small worlds about it, and sparks that are two fine lines. Then it is whole from everywhere. Morning comes. Last small white hearts settle on it, an M and an S. With each beat the flower of the heart glows. After a touch the view pulls back: all of it is inside a glass bead, one of many on the outline of a giant heart; eighty-seven beads hold scenes, the others are empty glass. This view is a scene in three dimensions, drawn live."></canvas>
  <canvas id="hv100-3d" aria-hidden="true"></canvas>
  <div class="tap" aria-hidden="true"></div>
  <p class="next" lang="en">M <span>&#9829;&#xFE0E;</span> S</p>
  <p class="nope">هذا المتصفّح لا يستطيع عرض هذه الصفحة.</p>
`;
