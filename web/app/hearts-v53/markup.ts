// Static markup for /hearts-v53. The engine draws the beads into the first canvas and three.js draws the board and its lights into the second, which lies over it; React never re-renders either.
export const MARKUP = `
  <canvas id="hv53-gl" tabindex="0" role="img" aria-label="A circuit board seen from above, dark green, its copper tracks asleep, a few black chips on it. A pulse of gold light comes in along a track, alone, turning its corners, and stops at a small lamp, which lights. Then a pulse of rose light, alone, from the other side. The two go on, each along its own track, and meet under the middle. From there they run up together, gold round the one side and rose round the other, and every small lamp they pass lights: the track they run is a heart. They meet again at its top and go down into its middle, where two round lamps light, side by side. Small points of light come on inside it, an M and an S. With each beat the lights swell. After a touch the view pulls back: all of it is inside a glass bead, one of many on the outline of a giant heart; forty beads hold scenes, the others are empty glass. The board and its lights are a scene in three dimensions, drawn live."></canvas>
  <canvas id="hv53-3d" aria-hidden="true"></canvas>
  <div class="tap" aria-hidden="true"></div>
  <p class="next" lang="en">M <span>&#9829;&#xFE0E;</span> S</p>
  <p class="nope">هذا المتصفّح لا يستطيع عرض هذه الصفحة.</p>
`;
