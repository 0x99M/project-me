// Static markup for /hearts-v86. The engine draws the beads into the first canvas and three.js draws the mirrors into the second, which lies over it; React never re-renders either.
export const MARKUP = `
  <canvas id="hv86-gl" tabindex="0" role="img" aria-label="Far out among the stars hangs a great barrel of mirrors, ring behind ring, hundreds of them, dark, each turned its own way. At its end a rose light waits. A gold light goes as light goes, straight on from mirror to mirror, and each one flashes where he strikes it, and every turn brings him nearer to her. When he is with her, light goes out from the two to every mirror; all the mirrors turn and send it on from one to another in hundreds of thin beams. None of them is bent, and yet together they draw a heart, gold on his side and rose on hers, with the colours of the rainbow at its edge, and behind it the same heart again and again without end, and a little heart in every mirror. The light goes round in it for ever. Last small white hearts settle in it, an M and an S. With each beat the beams glow. After a touch the view pulls back: all of it is inside a glass bead, one of many on the outline of a giant heart; seventy-three beads hold scenes, the others are empty glass. The mirrors are a scene in three dimensions, drawn live."></canvas>
  <canvas id="hv86-3d" aria-hidden="true"></canvas>
  <div class="tap" aria-hidden="true"></div>
  <p class="next" lang="en">M <span>&#9829;&#xFE0E;</span> S</p>
  <p class="nope">هذا المتصفّح لا يستطيع عرض هذه الصفحة.</p>
`;
