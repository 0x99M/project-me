// Static markup for /hearts-v51. The engine draws the beads into the first canvas and three.js draws the paper and the lines into the second, which lies over it; React never re-renders either.
export const MARKUP = `
  <canvas id="hv51-gl" tabindex="0" role="img" aria-label="A sheet of paper, and two pencil lines on it, a gold one and a rose one, each curled into a small round, side by side. The gold line leaves and goes out over the sheet: calm at first, a long easy curve, then it wavers, loops and crosses itself, messier the further it goes, until it is a tangle that covers the page. Then it goes back to the rose one and comes to rest beside her. The rose line reaches out of her round and touches the end of his, and from that touch, upward, the tangle comes undone: every piece of the gold line finds its place, and the rose line draws beside it. The mess is a heart edged with lace and filled with flowers, gold in one half and rose in the other. An M and an S are written in it and soft colour comes into its halves. With each beat the colour deepens. After a touch the view pulls back: all of it is inside a glass bead, one of many on the outline of a giant heart; thirty-eight beads hold scenes, the others are empty glass. The paper and the lines are a scene in three dimensions, drawn live."></canvas>
  <canvas id="hv51-3d" aria-hidden="true"></canvas>
  <div class="tap" aria-hidden="true"></div>
  <p class="next" lang="en">M <span>&#9829;&#xFE0E;</span> S</p>
  <p class="nope">هذا المتصفّح لا يستطيع عرض هذه الصفحة.</p>
`;
