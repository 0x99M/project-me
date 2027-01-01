// Static markup for /hearts-v98. The engine draws the beads into the first canvas and three.js draws the ground into the second, which lies over it; React never re-renders either.
export const MARKUP = `
  <canvas id="hv98-gl" tabindex="0" role="img" aria-label="A round world made of thousands of six-sided columns floats in the night, and in the middle a small rose light is shut in by the highest of them. A gold light comes over the edge, and where he goes the ground comes up to meet him: it is a sea, then hills with a river, then a town with lit windows, and planets come up through it. When he reaches her the high columns go down like a stair, and all the ground is one flower about the two. Then the ground stands up: its columns are a heart of cut stones set in gold, gold on his side and rose on hers. Others fly up and are small worlds, and below is a lake among hills. Morning comes. Last small white hearts settle on it, an M and an S. With each beat the stones of the heart glow. After a touch the view pulls back: all of it is inside a glass bead, one of many on the outline of a giant heart; eighty-five beads hold scenes, the others are empty glass. The ground is a scene in three dimensions, drawn live."></canvas>
  <canvas id="hv98-3d" aria-hidden="true"></canvas>
  <div class="tap" aria-hidden="true"></div>
  <p class="next" lang="en">M <span>&#9829;&#xFE0E;</span> S</p>
  <p class="nope">هذا المتصفّح لا يستطيع عرض هذه الصفحة.</p>
`;
