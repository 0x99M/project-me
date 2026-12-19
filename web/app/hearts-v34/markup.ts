// Static markup for /hearts-v34. The engine draws the beads into the first canvas and three.js draws the balloons, the sea of cloud and the sky into the second, which lies over it; React never re-renders either.
export const MARKUP = `
  <canvas id="hv34-gl" tabindex="0" role="img" aria-label="Before sunrise, over a sea of cloud with far hills standing out of it; the sky is deep violet above and orange along the skyline. On the left a hot-air balloon striped in gold and cream comes up out of the cloud alone, an M on it, its burner lighting it from inside. Some way off on the right a rose and cream one comes up alone, an S on it. The wind brings them side by side, and as they meet the sun comes up between them. They rise together. All round them smaller balloons come up out of the cloud, one after another, gold ones on the left and rose ones on the right, and take their places: together they are a heart, with the two in the middle of it. When they are all there the sun sits at the heart's tip, and every burner flares together with each beat. After a touch the view pulls back: all of it is inside a glass bead, one of many on the outline of a giant heart; twenty-one of the beads hold scenes and the rest are empty glass. The balloons, the cloud and the sky are a scene in three dimensions, drawn live."></canvas>
  <canvas id="hv34-3d" aria-hidden="true"></canvas>
  <div class="tap" aria-hidden="true"></div>
  <p class="next" lang="en">M <span>&#9829;&#xFE0E;</span> S</p>
  <p class="nope">هذا المتصفّح لا يستطيع عرض هذه الصفحة.</p>
`;
