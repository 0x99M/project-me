// Static markup for /hearts-v83. The engine draws the beads into the first canvas and three.js draws the chandelier into the second, which lies over it; React never re-renders either.
export const MARKUP = `
  <canvas id="hv83-gl" tabindex="0" role="img" aria-label="A dark without a floor, and in it, on threads that come down from out of sight, crystals: thousands of clear drops, glass moons and glass stars, and no light in any of them. In the middle a rose light waits. A gold light comes through the hanging strands, which stir as he goes by and shine for a moment, straight to her. When he is with her every strand glides to its place, one beside another, and together they are one great chandelier in the shape of a heart; light runs down it from drop to drop, gold on his side and rose on hers, and the moons and the stars are lit. It sways and glitters for ever. Last small white hearts settle before it, an M and an S. With each beat the crystals glow. After a touch the view pulls back: all of it is inside a glass bead, one of many on the outline of a giant heart; seventy beads hold scenes, the others are empty glass. The chandelier is a scene in three dimensions, drawn live."></canvas>
  <canvas id="hv83-3d" aria-hidden="true"></canvas>
  <div class="tap" aria-hidden="true"></div>
  <p class="next" lang="en">M <span>&#9829;&#xFE0E;</span> S</p>
  <p class="nope">هذا المتصفّح لا يستطيع عرض هذه الصفحة.</p>
`;
