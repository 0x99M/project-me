// Static markup for /hearts-v56. The engine draws the beads into the first canvas and three.js draws the bed and its strawberries into the second, which lies over it; React never re-renders either.
export const MARKUP = `
  <canvas id="hv56-gl" tabindex="0" role="img" aria-label="A garden bed in daylight, seen from straight above: dark earth with straw laid on it. A strawberry plant comes up on the one side, alone: its leaves unfold and one blossom opens, white with a gold heart. Then a plant on the other side, alone: its blossom is rose. Each sends out runners toward the other, down and up. The lower two meet first; the upper two go over and round and meet at the top: the way they have grown is a heart. Leaves come out along it, then blossoms, gold-hearted on the one side and rose on the other; where blossoms fall, berries swell, green, then pale, then red. Last the two plants' own blossoms become the two largest berries, and small white blossoms open inside the heart, an M and an S. With each beat the berries swell a little. After a touch the view pulls back: all of it is inside a glass bead, one of many on the outline of a giant heart; forty-three beads hold scenes, the others are empty glass. The bed and the strawberries are a scene in three dimensions, drawn live."></canvas>
  <canvas id="hv56-3d" aria-hidden="true"></canvas>
  <div class="tap" aria-hidden="true"></div>
  <p class="next" lang="en">M <span>&#9829;&#xFE0E;</span> S</p>
  <p class="nope">هذا المتصفّح لا يستطيع عرض هذه الصفحة.</p>
`;
