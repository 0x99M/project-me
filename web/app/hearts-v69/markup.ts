// Static markup for /hearts-v69. The engine draws the beads into the first canvas and three.js draws the fountain into the second, which lies over it; React never re-renders either.
export const MARKUP = `
  <canvas id="hv69-gl" tabindex="0" role="img" aria-label="A palace garden lies asleep under the moon: a long channel of still water between tiles, hedges and cypresses, and at its end, in the middle of a round pool, a marble bowl in which a rose light waits. From far down the channel a gold light comes over the water, straight to her, and thin arcs of water spring up on both sides of his way. When he is with her the great fountain wakes: jet beside jet rises out of the bowl in a fan, gold on his side and rose on hers, the windows of the palace light up and the roses open; two streams run up the rim of the fan, his and hers, and meet at the top and fall together, and the water of the fountain is a heart, mirrored in the pool and the channel. Last small white hearts of light settle in the water, an M and an S. With each beat the lights glow. After a touch the view pulls back: all of it is inside a glass bead, one of many on the outline of a giant heart; fifty-six beads hold scenes, the others are empty glass. The fountain is a scene in three dimensions, drawn live."></canvas>
  <canvas id="hv69-3d" aria-hidden="true"></canvas>
  <div class="tap" aria-hidden="true"></div>
  <p class="next" lang="en">M <span>&#9829;&#xFE0E;</span> S</p>
  <p class="nope">هذا المتصفّح لا يستطيع عرض هذه الصفحة.</p>
`;
