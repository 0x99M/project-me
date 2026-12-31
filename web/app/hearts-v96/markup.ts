// Static markup for /hearts-v96. The engine draws the beads into the first canvas and three.js draws the blanket into the second, which lies over it; React never re-renders either.
export const MARKUP = `
  <canvas id="hv96-gl" tabindex="0" role="img" aria-label="In the night float worlds that are balls of wool, and far off a small rose light. A gold light sets out with the thread, and stitch by stitch he knits the world he goes over: fields and a river, houses and hills, and behind them the sky with its moon and its stars. From every ball a thread runs into the one blanket. When he is with her no stitch is missing. Then the blanket gathers itself up and wraps itself round, with all that is in it, and is one soft heart: gold wool on his side and rose on hers. Morning comes, and the balls that are left float round it. Last small white hearts settle on it, an M and an S. With each beat the wool of the heart glows. After a touch the view pulls back: all of it is inside a glass bead, one of many on the outline of a giant heart; eighty-three beads hold scenes, the others are empty glass. The blanket is a scene in three dimensions, drawn live."></canvas>
  <canvas id="hv96-3d" aria-hidden="true"></canvas>
  <div class="tap" aria-hidden="true"></div>
  <p class="next" lang="en">M <span>&#9829;&#xFE0E;</span> S</p>
  <p class="nope">هذا المتصفّح لا يستطيع عرض هذه الصفحة.</p>
`;
