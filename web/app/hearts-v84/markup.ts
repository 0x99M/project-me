// Static markup for /hearts-v84. The engine draws the beads into the first canvas and three.js draws the pinwheels into the second, which lies over it; React never re-renders either.
export const MARKUP = `
  <canvas id="hv84-gl" tabindex="0" role="img" aria-label="A place high in the night with no wind in it. Hundreds of paper pinwheels stand there on long sticks, great ones and small ones, pale and grey, and not one of them turns. In the middle a rose light waits. A gold light comes between them, and where he goes the wind goes with him: they turn a little and are still again behind him. He goes straight to her. When he is with her the wind has come to stay: the pinwheels take their colours and gather round the two, a bouquet in the shape of a heart, tied under it with a ribbon, and all of them turn, gold on his side and rose on hers, while the morning comes, blue, with white clouds. They never stop. Last small white hearts settle before it, an M and an S. With each beat the pinwheels glow. After a touch the view pulls back: all of it is inside a glass bead, one of many on the outline of a giant heart; seventy-one beads hold scenes, the others are empty glass. The bouquet is a scene in three dimensions, drawn live."></canvas>
  <canvas id="hv84-3d" aria-hidden="true"></canvas>
  <div class="tap" aria-hidden="true"></div>
  <p class="next" lang="en">M <span>&#9829;&#xFE0E;</span> S</p>
  <p class="nope">هذا المتصفّح لا يستطيع عرض هذه الصفحة.</p>
`;
