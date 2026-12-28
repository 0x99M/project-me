// Static markup for /hearts-v68. The engine draws the beads into the first canvas and three.js draws the book into the second, which lies over it; React never re-renders either.
export const MARKUP = `
  <canvas id="hv68-gl" tabindex="0" role="img" aria-label="An old book lies shut on a table in a dark room. It opens, its leaves turn, and on the right-hand page a small rose paper bird sits on a branch and waits. From the left a gold paper bird comes flying, straight to her, over the blank page and over the fold, and small paper flowers stand up beside his way. When he is with her it goes out from the two over both pages: sheet after sheet of cut paper stands up out of the book, hills, trees and houses, gold on his page and rose on hers, and in the middle, layer behind layer, a heart with a whole country in it and a sun at its back; paper stars and clouds come down on threads, white birds fly round it. The two rise into the heart and circle each other before its sun. Last small white paper hearts settle on it, an M and an S. With each beat the lights glow. After a touch the view pulls back: all of it is inside a glass bead, one of many on the outline of a giant heart; fifty-five beads hold scenes, the others are empty glass. The book is a scene in three dimensions, drawn live."></canvas>
  <canvas id="hv68-3d" aria-hidden="true"></canvas>
  <div class="tap" aria-hidden="true"></div>
  <p class="next" lang="en">M <span>&#9829;&#xFE0E;</span> S</p>
  <p class="nope">هذا المتصفّح لا يستطيع عرض هذه الصفحة.</p>
`;
