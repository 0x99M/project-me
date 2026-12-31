// Static markup for /hearts-v93. The engine draws the beads into the first canvas and three.js draws the window into the second, which lies over it; React never re-renders either.
export const MARKUP = `
  <canvas id="hv93-gl" tabindex="0" role="img" aria-label="In the night over still water hang seven great rings of coloured glass, far apart, each turned as it is turned; nobody could say what they are. Behind the last of them waits a rose light. A gold light goes to her through all of them, one after another, and every ring he goes through lights up and turns. When he is with her they slide into one another: they were one window all the time, his gold on one side and her rose on the other, and the worlds that floated about have each a round place in it. The window bends and is a heart, and morning comes through it. Last small white hearts settle on it, an M and an S. With each beat the light behind the glass grows. After a touch the view pulls back: all of it is inside a glass bead, one of many on the outline of a giant heart; eighty beads hold scenes, the others are empty glass. The window is a scene in three dimensions, drawn live."></canvas>
  <canvas id="hv93-3d" aria-hidden="true"></canvas>
  <div class="tap" aria-hidden="true"></div>
  <p class="next" lang="en">M <span>&#9829;&#xFE0E;</span> S</p>
  <p class="nope">هذا المتصفّح لا يستطيع عرض هذه الصفحة.</p>
`;
