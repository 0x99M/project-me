// Static markup for /hearts-v87. The engine draws the beads into the first canvas and three.js draws the place into the second, which lies over it; React never re-renders either.
export const MARKUP = `
  <canvas id="hv87-gl" tabindex="0" role="img" aria-label="Hundreds of broken pieces hang in the dark, near and very far, and nothing in them goes together. A gold light goes in among them, from the farthest to the nearest, straight to a rose light that waits in their midst. When he is with her the eye comes slowly round, and not one piece moves; but there is one place from which they all belong to each other, and when the eye comes there, they close up into one great cut heart, gold on his side and rose on hers, with its light going out on every side. Nothing was ever broken; it only had to be seen from the one place. Last small white hearts settle in it, an M and an S. With each beat the jewel shines. After a touch the view pulls back: all of it is inside a glass bead, one of many on the outline of a giant heart; seventy-four beads hold scenes, the others are empty glass. The place is a scene in three dimensions, drawn live."></canvas>
  <canvas id="hv87-3d" aria-hidden="true"></canvas>
  <div class="tap" aria-hidden="true"></div>
  <p class="next" lang="en">M <span>&#9829;&#xFE0E;</span> S</p>
  <p class="nope">هذا المتصفّح لا يستطيع عرض هذه الصفحة.</p>
`;
