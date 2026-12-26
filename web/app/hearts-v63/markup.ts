// Static markup for /hearts-v63. The engine draws the beads into the first canvas and three.js draws the field into the second, which lies over it; React never re-renders either.
export const MARKUP = `
  <canvas id="hv63-gl" tabindex="0" role="img" aria-label="A field of sunflowers before dawn, grey, every head hanging and shut. In its middle a rose light waits. From the field's edge a gold light comes over the flowers, straight to her; the flowers near him lift their heads and turn to follow him as he goes by. When the two are together it goes out from them over the whole field: the flowers stand, open and turn their faces up, gold on the one side and rose on the other, the sun rises, butterflies come. The view draws back: the flowers that opened are a heart in the green field. Last some of them turn white, an M and an S. With each beat the flowers glow. After a touch the view pulls back: all of it is inside a glass bead, one of many on the outline of a giant heart; fifty beads hold scenes, the others are empty glass. The field is a scene in three dimensions, drawn live."></canvas>
  <canvas id="hv63-3d" aria-hidden="true"></canvas>
  <div class="tap" aria-hidden="true"></div>
  <p class="next" lang="en">M <span>&#9829;&#xFE0E;</span> S</p>
  <p class="nope">هذا المتصفّح لا يستطيع عرض هذه الصفحة.</p>
`;
