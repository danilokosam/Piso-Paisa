// Distances are percentages of each card, so a resize never invalidates the frames.
function cardFrames(index: number): Keyframe[] {
  const angle = (index * Math.PI) / 6;
  function pose(
    offset: number,
    x: number,
    y: number,
    depth: number,
    yaw: number,
    roll: number,
    scale: number,
  ) {
    return {
      offset,
      transform: `translate3d(${x}%,${y}%,${depth}px) rotateY(${yaw}deg) rotateZ(${roll}deg) scale(${scale})`,
    };
  }
  const scattered = pose(
    0,
    Math.sin(angle) * (index % 2 ? 175 : 110),
    Math.cos(angle) * (index % 2 ? 135 : 83),
    index,
    0,
    ((index % 5) - 2) * 17,
    0.7,
  );
  // Sample the ellipse along its arc so the cards turn edge-on at the sides.
  const carousel = Array.from({ length: 13 }, (_, step) => {
    const theta = angle + (step * Math.PI) / 12;
    const depth = Math.cos(theta);
    return pose(
      0.11 + step * 0.025,
      Math.sin(theta) * 170,
      depth * 50,
      depth * 100,
      Math.sin(theta) * 79,
      0,
      0.94 + depth * 0.18,
    );
  });
  const ring = Array.from({ length: 7 }, (_, step) => {
    const theta = angle + Math.PI + (step * Math.PI) / 18;
    return pose(
      0.55 + step * 0.03,
      Math.sin(theta) * 156,
      Math.cos(theta) * 120,
      index,
      0,
      (index > 9 ? 17 - index : 5 - index) * 30 - step * 10,
      0.72,
    );
  });
  // Gather the ring into a loose stack, then deal the cards into a four-column grid.
  const stack = pose(0.83, (index - 5.5) * 2, 0, index, 0, (index - 5.5) * 3, 1.42);
  const grid = pose(
    0.97,
    ((index % 4) - 1.5) * 109,
    (Math.floor(index / 4) - 1) * 107,
    index,
    0,
    0,
    1,
  );
  return [scattered, ...carousel, ...ring, stack, grid, { ...grid, offset: 1 }];
}

export function initPhotoStory(root: HTMLElement) {
  const motion = matchMedia('(prefers-reduced-motion: no-preference) and (scripting: enabled)');
  const animations: Animation[] = [];
  const pin = root.querySelector<HTMLElement>('.story-pin');
  if (!pin) return;
  function add(target: Element, frames: Keyframe[]) {
    const animation = target.animate(frames, { duration: 1000, fill: 'both' });
    animation.pause();
    animations.push(animation);
  }
  let previous = -1;
  function update() {
    const bounds = root.getBoundingClientRect();
    const progress = Math.min(
      1,
      Math.max(0, -bounds.top / (bounds.height - (pin?.offsetHeight ?? 0))),
    );
    if (progress === previous) return;
    previous = progress;
    for (const animation of animations) animation.currentTime = progress * 1000;
  }
  function configure() {
    for (const animation of animations) animation.cancel();
    animations.length = 0;
    previous = -1;
    window.removeEventListener('scroll', update);
    window.removeEventListener('resize', update);
    if (!motion.matches) return;
    root.querySelectorAll('img').forEach((photo, i) => add(photo, cardFrames(i)));
    root.querySelectorAll('h2 span').forEach((word, index) => {
      const arrow = word.querySelector('svg');
      const phases = [0, 0.41, 0.55, 0.73, 0.92, 1].map((offset, i) => ({
        offset,
        active: Math.floor(i / 2) === index,
      }));
      add(
        word,
        phases.map(({ offset, active }) => ({
          offset,
          opacity: active ? 1 : 0.64,
          transform: active ? 'translateX(0)' : 'translateX(-1em)',
        })),
      );
      if (arrow)
        add(
          arrow,
          phases.map(({ offset, active }) => ({ offset, opacity: active ? 1 : 0 })),
        );
    });
    window.addEventListener('scroll', update, { passive: true });
    window.addEventListener('resize', update);
    update();
  }
  motion.addEventListener('change', configure);
  configure();
}
