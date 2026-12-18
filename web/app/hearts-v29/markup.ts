// Static markup for /hearts-v29. The engine draws the beads into the first canvas and three.js draws the cranes into the second, which lies over it; React never re-renders either.
export const MARKUP = `
  <canvas id="hv29-gl" tabindex="0" role="img" aria-label="A dark room with a polished floor. Hundreds of white paper cranes hang in it on threads, row over row, like a curtain; far lamps glow out of focus behind them. A gold paper crane flies in from the left, beating its wings; a rose one comes down from the right. The two meet before the curtain, nod to each other, and circle each other one and a half times, rising. They come to rest face to face, beak to beak. Light runs out from them through the curtain: each crane it reaches beats its wings once and begins to glow, gold on his side and rose on hers, and the ones that glow are the shape of one heart; within it brighter cranes spell an M on the left and an S on the right. The floor shows the heart again, upside down. The heart beats. After a touch the view pulls back: all of it is inside a glass bead, one of many on the outline of a giant heart; sixteen of the beads hold scenes and the rest are empty glass. The cranes, the room and the light are a scene in three dimensions, drawn live."></canvas>
  <canvas id="hv29-3d" aria-hidden="true"></canvas>
  <div class="tap" aria-hidden="true"></div>
  <p class="next" lang="en">M <span>&#9829;&#xFE0E;</span> S</p>
  <p class="nope">هذا المتصفّح لا يستطيع عرض هذه الصفحة.</p>
`;
