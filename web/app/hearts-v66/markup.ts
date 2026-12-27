// Static markup for /hearts-v66. The engine draws the beads into the first canvas and three.js draws the island into the second, which lies over it; React never re-renders either.
export const MARKUP = `
  <canvas id="hv66-gl" tabindex="0" role="img" aria-label="A ring of land in a night sea, asleep, a lagoon inside it and a channel at its point; in the lagoon, on the jetty of a small island, a rose lantern waits. From the open sea a small boat with a gold sail and a gold lantern comes, straight to her: through the channel and over the lagoon, small lamps waking on the buoys beside its way. When it lies at the jetty beside her it goes out from the two: the water clears to turquoise, the coral in it takes colour, gold on the one side and rose on the other, the sun rises, the ring of land turns green and flowers, gold and rose, fish swim, gulls come. The view draws back: seen from above the island is a heart. Last, white flowers with a light in each float on the lagoon, an M and an S. With each beat the lights glow. After a touch the view pulls back: all of it is inside a glass bead, one of many on the outline of a giant heart; fifty-three beads hold scenes, the others are empty glass. The island is a scene in three dimensions, drawn live."></canvas>
  <canvas id="hv66-3d" aria-hidden="true"></canvas>
  <div class="tap" aria-hidden="true"></div>
  <p class="next" lang="en">M <span>&#9829;&#xFE0E;</span> S</p>
  <p class="nope">هذا المتصفّح لا يستطيع عرض هذه الصفحة.</p>
`;
