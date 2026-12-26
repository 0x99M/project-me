// Static markup for /hearts-v62. The engine draws the beads into the first canvas and three.js draws the sea into the second, which lies over it; React never re-renders either.
export const MARKUP = `
  <canvas id="hv62-gl" tabindex="0" role="img" aria-label="Under a sea without life: grey silt, grey coral, weed lying flat, fish hanging still. A gold light is alone in it. It goes straight to a rose light that waits. The rose light goes down and touches the bed of the sea, once. From the touch it goes out through the whole sea: the water clears, light plays on the sand, the coral takes colour, gold on the one side and rose on the other, the weed stands and sways, the fish swim in their schools, a whale swims, bubbles rise. Then the view draws back: the sea has a shore of gold and its shape is a heart. Last small lights wake over it, an M and an S. With each beat the heart glows. After a touch the view pulls back: all of it is inside a glass bead, one of many on the outline of a giant heart; forty-nine beads hold scenes, the others are empty glass. The sea is a scene in three dimensions, drawn live."></canvas>
  <canvas id="hv62-3d" aria-hidden="true"></canvas>
  <div class="tap" aria-hidden="true"></div>
  <p class="next" lang="en">M <span>&#9829;&#xFE0E;</span> S</p>
  <p class="nope">هذا المتصفّح لا يستطيع عرض هذه الصفحة.</p>
`;
