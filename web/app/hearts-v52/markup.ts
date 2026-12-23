// Static markup for /hearts-v52. The engine draws the beads into the first canvas and three.js draws the stones and the leaves into the second, which lies over it; React never re-renders either.
export const MARKUP = `
  <canvas id="hv52-gl" tabindex="0" role="img" aria-label="Paving stones in low autumn light, seen from above, bare but for a few brown leaves. A gold leaf comes down out of the air and the wind pushes it about over the stones, alone, turning, until it lies still. Then a rose leaf, alone, on its own side. The wind takes them both again and brings them together in the middle, stalk by stalk. Then a gust: leaves come in over the stones from both sides, gold from the one and rose from the other, tumbling, and where they come to rest they are a heart, gold in one half and rose in the other. Last, small pale leaves come down on it, an M and an S. With each beat the leaves stir. After a touch the view pulls back: all of it is inside a glass bead, one of many on the outline of a giant heart; thirty-nine beads hold scenes, the others are empty glass. The stones and the leaves are a scene in three dimensions, drawn live."></canvas>
  <canvas id="hv52-3d" aria-hidden="true"></canvas>
  <div class="tap" aria-hidden="true"></div>
  <p class="next" lang="en">M <span>&#9829;&#xFE0E;</span> S</p>
  <p class="nope">هذا المتصفّح لا يستطيع عرض هذه الصفحة.</p>
`;
