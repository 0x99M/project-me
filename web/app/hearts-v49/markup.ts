// Static markup for /hearts-v49. The engine draws the beads into the first canvas and three.js draws the comb and the bees into the second, which lies over it; React never re-renders either.
export const MARKUP = `
  <canvas id="hv49-gl" tabindex="0" role="img" aria-label="A honeycomb in warm light, every cell of it empty wax. A gold bee flies in over the comb and wanders alone. Then a rose bee flies in on the other side and wanders alone. The two turn to each other, meet in the middle and dance, each swinging on its own side. Then their dance grows wider and other bees come in behind them, gold ones on one side and rose ones on the other; where they have passed the cells are full, amber honey in one half and rose honey in the other. The full cells are a heart. The other bees fly home and the two stay in the middle of the heart. Pale wax closes over some cells: an M in the gold half and an S in the rose half. With each beat the heart brightens. After a touch the view pulls back: all of it is inside a glass bead, one of many on the outline of a giant heart; thirty-six of the beads hold scenes and the rest are empty glass. The comb and the bees are a scene in three dimensions, drawn live."></canvas>
  <canvas id="hv49-3d" aria-hidden="true"></canvas>
  <div class="tap" aria-hidden="true"></div>
  <p class="next" lang="en">M <span>&#9829;&#xFE0E;</span> S</p>
  <p class="nope">هذا المتصفّح لا يستطيع عرض هذه الصفحة.</p>
`;
