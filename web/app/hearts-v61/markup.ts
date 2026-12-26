// Static markup for /hearts-v61. The engine draws the beads into the first canvas and three.js draws the candles into the second, which lies over it; React never re-renders either.
export const MARKUP = `
  <canvas id="hv61-gl" tabindex="0" role="img" aria-label="A dark hall with a floor of polished stone, and on it many candles, none of them burning; only one in the middle, a rose candle with a rose flame. From far off a gold candle comes over the floor, its flame leaning back as it goes, straight to the rose one, and stands beside it. Then the flame goes from the two to the candles round them, from one to the next: a small ring, a line down, and from its foot up both sides, gold flames on the one side and rose on the other, until they close at the top: a heart of candles, its light lying on the stone. Last the candles inside it take flame, white, an M and an S. With each beat the flames rise. After a touch the view pulls back: all of it is inside a glass bead, one of many on the outline of a giant heart; forty-eight beads hold scenes, the others are empty glass. The candles are a scene in three dimensions, drawn live."></canvas>
  <canvas id="hv61-3d" aria-hidden="true"></canvas>
  <div class="tap" aria-hidden="true"></div>
  <p class="next" lang="en">M <span>&#9829;&#xFE0E;</span> S</p>
  <p class="nope">هذا المتصفّح لا يستطيع عرض هذه الصفحة.</p>
`;
