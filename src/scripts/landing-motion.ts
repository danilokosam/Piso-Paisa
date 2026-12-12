// Observe stationary containers. Animate their children so a reveal cannot
// trigger itself again or move the hit areas of carousel and accordion controls.
export function initLandingMotion() {
  const preference = matchMedia('(prefers-reduced-motion: no-preference)');
  const active = new Set<Animation>();
  const entries = new Map<Element, () => void>();
  const observer = new IntersectionObserver(
    (records) => {
      for (const entry of records) {
        if (!entry.isIntersecting || !preference.matches) continue;
        observer.unobserve(entry.target);
        entries.get(entry.target)?.();
      }
    },
    { rootMargin: '0px 0px -32px' },
  );

  function play(target: Element, frames: Keyframe[], delay = 0, duration = 850) {
    const animation = target.animate(frames, {
      duration,
      delay,
      fill: 'backwards',
      easing: 'cubic-bezier(.16,1,.3,1)',
    });
    active.add(animation);
    animation.onfinish = () => active.delete(animation);
  }

  function enter(selector: string, show: (el: Element, index: number) => void) {
    document.querySelectorAll(selector).forEach((el, index) => {
      entries.set(el, () => show(el, index));
    });
  }

  // A short sequence of offset masks, like opening a strip of contact prints.
  enter('main .reveal:not(li)', (el) => {
    for (const [index, child] of Array.from(el.children).entries()) {
      if (child.matches('a,div')) continue;
      play(
        child,
        [
          { clipPath: 'inset(-10% -5% 95% -5%)', transform: 'translateY(22px) skewY(2deg)' },
          { clipPath: 'inset(-10% -5% -12% -5%)', transform: 'none' },
        ],
        index * 90,
      );
    }
  });
  enter('.site-header > div', (el) => {
    Array.from(el.children).forEach((child, i) =>
      play(child, [{ translate: '0 -1.5rem' }, { translate: '0 0' }], i * 70),
    );
  });
  enter('[data-carousel]', (el) => {
    el.querySelectorAll('li a').forEach((link, i) =>
      play(
        link,
        [
          { clipPath: 'inset(0 49% 0 49% round 2rem)', rotate: '-6deg' },
          { clipPath: 'inset(0 0 0 0 round 1.5rem)', rotate: '0deg' },
        ],
        i * 85,
        1150,
      ),
    );
  });
  // The photo sits below the copy on phones. Wait until it enters the viewport.
  enter('.why-card img', (image, i) => {
    play(
      image,
      [
        {
          clipPath: 'circle(6% at ' + (i % 2 ? '75%' : '25%') + ' 50%)',
          transform: 'scale(1.3)',
        },
        { clipPath: 'circle(90% at 50% 50%)', transform: 'none' },
      ],
      0,
      1100,
    );
  });
  enter('.why-card > div', (el) => {
    el.querySelectorAll('h3, p, div[aria-hidden] > span').forEach((child, n) => {
      play(
        child,
        [
          { translate: '0 2rem', scale: '.9' },
          { translate: '0 0', scale: '1' },
        ],
        100 + n * 105,
      );
    });
  });
  enter('[aria-labelledby="photos-heading"] .marquee', (el) => {
    el.querySelectorAll('ul').forEach((group) => {
      Array.from(group.children).forEach((card, i) =>
        play(
          card,
          [
            { transform: 'perspective(700px) rotateY(-78deg) translateY(28%)' },
            { transform: 'perspective(700px) rotateY(0deg) translateY(0)' },
          ],
          (i % 6) * 75,
          1050,
        ),
      );
    });
  });
  enter('[data-gallery-item]', (el) => {
    const photo = el.querySelector('img');
    if (photo) play(photo, [{ transform: 'scale(1.28)' }, { transform: 'none' }], 0, 1250);
  });
  enter('.steps-track > li', (el, i) => {
    play(
      el,
      [
        {
          transform:
            'perspective(900px) rotateX(38deg) rotateZ(' + (i % 2 ? 7 : -7) + 'deg) scale(.8)',
        },
        { transform: 'none' },
      ],
      0,
      950,
    );
    const icon = el.querySelector('svg');
    if (icon)
      play(
        icon,
        [
          { rotate: '-140deg', scale: '.2' },
          { rotate: '0deg', scale: '1' },
        ],
        210,
      );
  });
  enter('[aria-labelledby="reviews-heading"] .marquee', (el, i) => {
    play(
      el,
      [{ transform: 'translateX(' + (i ? '-' : '') + '18%) scale(.94)' }, { transform: 'none' }],
      0,
      1150,
    );
  });
  enter('.faq > li', (el, i) => {
    const text = el.querySelector('summary span:nth-child(2)');
    if (text)
      play(
        text,
        [{ transform: 'perspective(400px) rotateX(-80deg)' }, { transform: 'none' }],
        (i % 4) * 40,
        650,
      );
    const icon = el.querySelector('.faq-icon');
    if (icon) play(icon, [{ rotate: '-135deg' }, { rotate: '0deg' }], 80);
  });
  enter('.finale-fan', (el) => {
    el.querySelectorAll('img').forEach((photo, i) => {
      const distance = Math.abs(i - 3);
      play(
        photo,
        [
          { rotate: '0deg', translate: '0 25%' },
          { rotate: (i - 3) * 13 + 'deg', translate: '0 0', offset: 0.75 },
          { rotate: (i - 3) * 12 + 'deg', translate: '0 0' },
        ],
        distance * 65,
        1300,
      );
    });
  });
  enter('.finale-copy', (el) => {
    Array.from(el.children).forEach((child, i) => {
      play(
        child,
        [
          { translate: '0 2rem', rotate: i === 0 ? '-180deg' : '0deg' },
          { translate: '0 0', rotate: '0deg' },
        ],
        i * 85,
      );
    });
  });
  enter('.finale-signature', (el) => {
    Array.from(el.children).forEach((letter, i) => {
      play(
        letter,
        [{ transform: 'translateY(95%) rotate(16deg)' }, { transform: 'none' }],
        i * 48,
        1000,
      );
    });
  });
  enter('body > footer', (el) => {
    el.querySelectorAll('p').forEach((line, i) =>
      play(line, [{ translate: '0 50%' }, { translate: '0 0' }], i * 100),
    );
  });

  function configure() {
    observer.disconnect();
    for (const animation of active) animation.cancel();
    active.clear();
    if (preference.matches) for (const el of entries.keys()) observer.observe(el);
  }
  preference.addEventListener('change', configure);
  configure();
}
