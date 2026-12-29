// Static markup for /hearts-v72. The engine draws the beads into the first canvas and three.js draws the islands into the second, which lies over it; React never re-renders either.
export const MARKUP = `
  <canvas id="hv72-gl" tabindex="0" role="img" aria-label="A sea of cloud before dawn, and over it, far apart, two halves of an island hang in the sky, grey and bare; on the farther one a rose light waits. A gold light sets out from his half, straight to her, from floating stone to floating stone, and each stone turns green and flowers behind him. When he is with her his half of the land comes after him through the cloud and the two halves close; light runs down the seam, a spring rises where they meet and falls from ledge to ledge into the cloud, and trees flower outward from the two, gold on his side and rose on hers, while the sun comes up behind: the land the two halves make is a heart in the sky. Last small white hearts settle on it, an M and an S. With each beat the lights glow. After a touch the view pulls back: all of it is inside a glass bead, one of many on the outline of a giant heart; fifty-nine beads hold scenes, the others are empty glass. The islands are a scene in three dimensions, drawn live."></canvas>
  <canvas id="hv72-3d" aria-hidden="true"></canvas>
  <div class="tap" aria-hidden="true"></div>
  <p class="next" lang="en">M <span>&#9829;&#xFE0E;</span> S</p>
  <p class="nope">هذا المتصفّح لا يستطيع عرض هذه الصفحة.</p>
`;
