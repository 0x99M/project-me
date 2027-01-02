// Static markup for /hearts-v102. The engine draws the beads into the first canvas and three.js draws the light into the second, which lies over it; React never re-renders either.
export const MARKUP = `
  <canvas id="hv102-gl" tabindex="0" role="img" aria-label="A great darkness stands in the night, and she is behind it. Light cannot go through it, only round it: all that is seen of her is a thin ring of rose. A gold light goes to seek her, past worlds and stones, over the bright dust that turns about the dark, round its edge and behind it, and there his light and hers make one ring, half gold and half rose. The bent light becomes a heart, and every world, galaxy and star that goes by behind it is drawn out along its line. Then the two come through the middle, and the dark opens: it was a door, and a morning is in it, with mountains and water. Last small white hearts settle on it, an M and an S. With each beat the edge of the heart glows. After a touch the view pulls back: all of it is inside a glass bead, one of many on the outline of a giant heart; eighty-nine beads hold scenes, the others are empty glass. This view is a scene in three dimensions, drawn live."></canvas>
  <canvas id="hv102-3d" aria-hidden="true"></canvas>
  <div class="tap" aria-hidden="true"></div>
  <p class="next" lang="en">M <span>&#9829;&#xFE0E;</span> S</p>
  <p class="nope">هذا المتصفّح لا يستطيع عرض هذه الصفحة.</p>
`;
