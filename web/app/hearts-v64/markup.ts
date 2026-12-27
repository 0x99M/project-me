// Static markup for /hearts-v64. The engine draws the beads into the first canvas and three.js draws the bank into the second, which lies over it; React never re-renders either.
export const MARKUP = `
  <canvas id="hv64-gl" tabindex="0" role="img" aria-label="A bank of damp sand by a meadow before dawn, grey. All over it butterflies sit with their wings shut, dull as dry leaves. In the middle one sits with her wings open, rose, and waits. From the meadow's edge a gold butterfly comes flying, straight to her, and those he flies over part their wings a little as he goes by. When he has come down beside her it goes out from the two over the whole bank: the wings open, gold on the one side and rose on the other, the sun rises, the meadow flowers, and some rise and flutter over their places. The view draws back: the open wings are a heart in the green meadow. Last some of them turn white, an M and an S. With each beat the wings open. After a touch the view pulls back: all of it is inside a glass bead, one of many on the outline of a giant heart; fifty-one beads hold scenes, the others are empty glass. The bank is a scene in three dimensions, drawn live."></canvas>
  <canvas id="hv64-3d" aria-hidden="true"></canvas>
  <div class="tap" aria-hidden="true"></div>
  <p class="next" lang="en">M <span>&#9829;&#xFE0E;</span> S</p>
  <p class="nope">هذا المتصفّح لا يستطيع عرض هذه الصفحة.</p>
`;
