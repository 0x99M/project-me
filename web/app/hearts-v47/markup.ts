// Static markup for /hearts-v47. The engine draws the beads into the first canvas and three.js draws the pond, the koi and the lilies into the second, which lies over it; React never re-renders either.
export const MARKUP = `
  <canvas id="hv47-gl" tabindex="0" role="img" aria-label="A clear pond in daylight, seen from above: round stones on its floor, nets of light moving over them, lily pads lying on the water, a closed bud on many of them. A gold koi comes in and swims its slow curves alone, its shadow under it on the stones. Then a rose koi comes in on the other side and swims alone. The two turn toward each other, find each other and circle, head to tail. Then they part at the top and swim down the two sides of the pond together, and behind each the buds open: yellow lilies after the gold koi and pink lilies after the rose koi. The lilies are a heart. The two koi meet again at its tip and go on circling each other inside it. Pale petals drift together on the water: an M in the gold half and an S in the rose half. With each beat the lilies swell a little and brighten. After a touch the view pulls back: all of it is inside a glass bead, one of many on the outline of a giant heart; thirty-four of the beads hold scenes and the rest are empty glass. The pond, the koi and the lilies are a scene in three dimensions, drawn live."></canvas>
  <canvas id="hv47-3d" aria-hidden="true"></canvas>
  <div class="tap" aria-hidden="true"></div>
  <p class="next" lang="en">M <span>&#9829;&#xFE0E;</span> S</p>
  <p class="nope">هذا المتصفّح لا يستطيع عرض هذه الصفحة.</p>
`;
