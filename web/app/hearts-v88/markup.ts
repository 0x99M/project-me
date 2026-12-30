// Static markup for /hearts-v88. The engine draws the beads into the first canvas and three.js draws the sand into the second, which lies over it; React never re-renders either.
export const MARKUP = `
  <canvas id="hv88-gl" tabindex="0" role="img" aria-label="A great dark disc hangs among the stars with fine sand strewn on it, and nothing stirs; far across it a rose light waits. A gold light comes over it to her, and wherever he touches it, it rings, and the sand leaps up and lies down again in the figure of that note: each touch another note, each note another figure. When he is with her they ring together, two notes at once, and slowly, from the two of them outward, the sand lies down in the figure that neither note has alone: a great heart, gold on his side and rose on hers. Last small white hearts settle on it, an M and an S. With each beat the sand leaps. After a touch the view pulls back: all of it is inside a glass bead, one of many on the outline of a giant heart; seventy-five beads hold scenes, the others are empty glass. The disc is a scene in three dimensions, drawn live."></canvas>
  <canvas id="hv88-3d" aria-hidden="true"></canvas>
  <div class="tap" aria-hidden="true"></div>
  <p class="next" lang="en">M <span>&#9829;&#xFE0E;</span> S</p>
  <p class="nope">هذا المتصفّح لا يستطيع عرض هذه الصفحة.</p>
`;
