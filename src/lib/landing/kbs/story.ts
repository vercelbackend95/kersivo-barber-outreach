/**
 * /barbershop-software — the KERSIVO story on scroll.
 *
 * Opening titles (letterbox opens, title lines rise), then six acts. On wide screens each act pins
 * and the scroll scrubs its scene like a film; on narrow screens each scene plays once as it enters.
 * A HUD shows the act and a timecode. Everything starts from the composed server HTML:
 * under prefers-reduced-motion nothing is hidden, nothing pins and nothing moves.
 * Client-safe: no server imports.
 */
import { gsap } from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

type ActId = 'direct' | 'website' | 'booking' | 'reminders' | 'diary' | 'numbers';

const q = <T extends Element = HTMLElement>(el: ParentNode, sel: string) => Array.from(el.querySelectorAll<T>(sel));

/** Each scene's timeline, measured in abstract units; scrubbing maps them onto the pinned scroll. */
function buildScene(id: ActId, act: HTMLElement): gsap.core.Timeline {
  const tl = gsap.timeline({ defaults: { ease: 'power3.out', duration: 1 } });
  const stage = act.querySelector<HTMLElement>('[data-kbs-stage]');
  const copy = act.querySelector<HTMLElement>('[data-kbs-copy]');

  // The cut in: the stage opens from a smaller frame while the copy rises.
  if (stage) {
    tl.fromTo(stage, { clipPath: 'inset(14% 10% 14% 10% round 28px)', scale: 0.94 }, { clipPath: 'inset(0% 0% 0% 0% round 20px)', scale: 1, duration: 1.2, ease: 'power2.inOut' }, 0);
  }
  if (copy) tl.fromTo(copy.children, { autoAlpha: 0, y: 36 }, { autoAlpha: 1, y: 0, stagger: 0.12, duration: 0.8 }, 0.15);

  switch (id) {
    case 'direct': {
      const dms = q(act, '[data-kbs-dm]');
      const link = act.querySelector('[data-kbs-booklink]');
      tl.fromTo(dms, { autoAlpha: 0, y: 26, scale: 0.96 }, { autoAlpha: 1, y: 0, scale: 1, stagger: 0.22, duration: 0.6 }, 0.4)
        .to(dms, { x: (i) => (i % 2 ? 6 : -6), duration: 0.12, repeat: 3, yoyo: true, ease: 'sine.inOut' }, '>-0.1')
        .to(dms, { autoAlpha: 0, y: 70, scale: 0.6, filter: 'blur(6px)', stagger: 0.06, duration: 0.6, ease: 'power2.in' }, '>+0.2')
        .fromTo(link, { autoAlpha: 0, scale: 0.8, y: 20 }, { autoAlpha: 1, scale: 1, y: 0, duration: 0.8, ease: 'back.out(1.6)' }, '>-0.15');
      break;
    }
    case 'website': {
      const browser = act.querySelector('[data-kbs-browser]');
      const type = act.querySelector('[data-kbs-type]');
      tl.fromTo(browser, { rotateX: 16, y: 40, transformPerspective: 1200 }, { rotateX: 0, y: 0, duration: 1.2 }, 0.2)
        .fromTo(type, { clipPath: 'inset(0 100% 0 0)' }, { clipPath: 'inset(0 0% 0 0)', duration: 1.1, ease: 'steps(20)' }, 0.6)
        .fromTo(q(act, '[data-kbs-site]'), { autoAlpha: 0, y: 24 }, { autoAlpha: 1, y: 0, stagger: 0.12, duration: 0.6 }, '>-0.1');
      break;
    }
    case 'booking': {
      const phone = act.querySelector('[data-kbs-phone]');
      const screens = q(act, '[data-kbs-screen]');
      const dots = q(act, '[data-kbs-step-dot]');
      gsap.set(screens, { autoAlpha: 0, xPercent: 100 });
      gsap.set(screens[0], { autoAlpha: 1, xPercent: 0 });
      gsap.set(dots, { opacity: 0.22 });
      tl.fromTo(phone, { y: 80, rotate: -5 }, { y: 0, rotate: 0, duration: 1 }, 0.1).to(dots[0], { opacity: 1, duration: 0.2 }, 0.6);
      screens.slice(1).forEach((screen, i) => {
        const at = 1.1 + i * 0.9;
        tl.to(screens[i], { xPercent: -100, autoAlpha: 0, duration: 0.5, ease: 'power2.inOut' }, at)
          .to(screen, { xPercent: 0, autoAlpha: 1, duration: 0.5, ease: 'power2.inOut' }, at)
          .to(dots[i + 1], { opacity: 1, duration: 0.2 }, at + 0.3);
      });
      const done = screens[screens.length - 1];
      tl.fromTo(q(done, '.kbs-check circle, .kbs-check path'), { strokeDashoffset: 1 }, { strokeDashoffset: 0, stagger: 0.2, duration: 0.6 }, '>-0.1');
      break;
    }
    case 'reminders': {
      tl.fromTo(act.querySelector('.kbs-lock'), { y: 60 }, { y: 0, duration: 1 }, 0.1)
        .fromTo(q(act, '[data-kbs-notif]'), { autoAlpha: 0, y: -24, scale: 0.94 }, { autoAlpha: 1, y: 0, scale: 1, stagger: 0.55, duration: 0.6, ease: 'back.out(1.4)' }, 0.6);
      break;
    }
    case 'diary': {
      tl.fromTo(q(act, '[data-kbs-slot]'), { scaleY: 0, autoAlpha: 0, transformOrigin: '50% 0%' }, { scaleY: 1, autoAlpha: 1, stagger: 0.12, duration: 0.5 }, 0.5)
        .fromTo(act.querySelector('[data-kbs-now]'), { top: '0%' }, { top: '62%', duration: 2, ease: 'none' }, 0.5);
      break;
    }
    case 'numbers': {
      tl.fromTo(q(act, '[data-kbs-kpi]'), { autoAlpha: 0, y: 30 }, { autoAlpha: 1, y: 0, stagger: 0.15, duration: 0.6 }, 0.4);
      q(act, '[data-kbs-count]').forEach((el) => {
        const target = Number(el.dataset.kbsCount);
        const suffix = el.dataset.kbsSuffix ?? '';
        const counter = { v: 0 };
        tl.to(counter, { v: target, duration: 1.2, ease: 'power2.out', onUpdate: () => { el.textContent = `${Math.round(counter.v)}${suffix}`; } }, 0.6);
      });
      tl.fromTo(act.querySelector('[data-kbs-spark]'), { strokeDashoffset: 1 }, { strokeDashoffset: 0, duration: 1.2, ease: 'power1.inOut' }, 0.9);
      break;
    }
  }
  // Hold the finished frame for a beat before the next act.
  tl.to({}, { duration: 0.6 });
  return tl;
}

const timecode = (seconds: number) => {
  const s = Math.max(0, Math.round(seconds));
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${pad(Math.floor(s / 3600))}:${pad(Math.floor((s % 3600) / 60))}:${pad(s % 60)}`;
};

export function initBarbershopSoftwareStory(root: HTMLElement): () => void {
  const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const hero = root.querySelector<HTMLElement>('[data-kbs-hero]');
  if (reduced) {
    hero?.classList.add('is-in');
    return () => {};
  }

  const counters = q(root, '[data-kbs-count]');
  const mm = gsap.matchMedia();

  const ctx = gsap.context(() => {
    /* Opening titles */
    if (hero) {
      const bars = q(hero, '[data-kbs-letterbox]');
      const rise = q(hero, '[data-kbs-rise]');
      const enter = q(hero, '[data-kbs-enter]');
      // Drop the CSS pre-paint state first, so GSAP does not read its transform in as pixels.
      hero.classList.add('is-in');
      gsap.set(bars, { scaleY: 1 });
      gsap.set(rise, { y: 0, yPercent: 115 });
      gsap.set(enter, { autoAlpha: 0, y: 18 });
      gsap
        .timeline({ defaults: { ease: 'expo.out' } })
        .to(bars, { scaleY: 0.16, duration: 1.4, ease: 'expo.inOut' }, 0.1)
        .fromTo(hero.querySelector('[data-kbs-light]'), { autoAlpha: 0, xPercent: -30 }, { autoAlpha: 1, xPercent: 0, duration: 2.2, ease: 'power2.out' }, 0.4)
        .to(rise, { yPercent: 0, duration: 1.3, stagger: 0.14 }, 0.7)
        .to(enter, { autoAlpha: 1, y: 0, duration: 0.9, stagger: 0.1 }, 1.1);

      // Scrolling away: the titles recede and the letterbox closes.
      gsap
        .timeline({ scrollTrigger: { trigger: hero, start: 'top top', end: 'bottom top', scrub: 0.5 } })
        .to(hero.querySelector('[data-kbs-hero-inner]'), { yPercent: -18, scale: 0.94, autoAlpha: 0.15, ease: 'none' }, 0)
        .to(bars, { scaleY: 0, ease: 'none' }, 0);
    }

    /* HUD: act label, timecode and progress across the story */
    const hud = root.querySelector<HTMLElement>('[data-kbs-hud]');
    const story = root.querySelector<HTMLElement>('[data-kbs-story]');
    if (hud && story) {
      const tc = hud.querySelector<HTMLElement>('[data-kbs-hud-tc]');
      const bar = hud.querySelector<HTMLElement>('[data-kbs-hud-bar]');
      const label = hud.querySelector<HTMLElement>('[data-kbs-hud-act]');
      ScrollTrigger.create({
        trigger: story,
        start: 'top 60%',
        end: 'bottom 40%',
        onToggle: (self) => hud.classList.toggle('is-on', self.isActive),
        onUpdate: (self) => {
          if (tc) tc.textContent = timecode(self.progress * 154);
          if (bar) gsap.set(bar, { scaleX: self.progress });
        },
      });
      q(root, '[data-kbs-act]').forEach((act) => {
        ScrollTrigger.create({
          trigger: act,
          start: 'top 50%',
          end: 'bottom 50%',
          onToggle: (self) => {
            if (self.isActive && label) label.textContent = act.dataset.kbsActLabel ?? '';
          },
        });
      });
    }

    /* The acts: pinned and scrubbed on wide screens, played once on small ones */
    mm.add(
      { wide: '(min-width: 900px) and (min-height: 600px)', narrow: '(max-width: 899px), (max-height: 599px)' },
      (context) => {
        const { wide } = context.conditions as { wide: boolean; narrow: boolean };
        q(root, '[data-kbs-act]').forEach((act) => {
          const id = act.dataset.kbsAct as ActId;
          const tl = buildScene(id, act);
          if (wide) {
            ScrollTrigger.create({
              trigger: act,
              start: 'top top',
              end: '+=150%',
              pin: act.querySelector<HTMLElement>('[data-kbs-pin]'),
              scrub: 0.6,
              animation: tl,
              anticipatePin: 1,
            });
          } else {
            tl.pause(0);
            ScrollTrigger.create({ trigger: act, start: 'top 72%', once: true, onEnter: () => tl.timeScale(1.6).play() });
          }
        });
      },
    );

    /* Statement: each word lights up with the scroll */
    const words = q(root, '[data-kbs-word]');
    if (words.length) {
      gsap.fromTo(
        words,
        { opacity: 0.14 },
        {
          opacity: 1,
          stagger: 0.1,
          ease: 'none',
          scrollTrigger: { trigger: root.querySelector('[data-kbs-statement]'), start: 'top 75%', end: 'bottom 55%', scrub: 0.4 },
        },
      );
    }

    /* The cast enters in rows */
    const castItems = q(root, '[data-kbs-cast-item]');
    gsap.set(castItems, { autoAlpha: 0, y: 28 });
    ScrollTrigger.batch(castItems, {
      start: 'top 88%',
      once: true,
      onEnter: (batch) => gsap.to(batch, { autoAlpha: 1, y: 0, stagger: 0.08, duration: 0.7, ease: 'power3.out' }),
    });

    /* Final scene: the title settles in as the credits roll up */
    const closeTitle = root.querySelector('[data-kbs-close-title]');
    if (closeTitle) {
      gsap.fromTo(
        closeTitle,
        { scale: 1.18, autoAlpha: 0, letterSpacing: '0.12em' },
        {
          scale: 1,
          autoAlpha: 1,
          letterSpacing: '0.01em',
          ease: 'none',
          scrollTrigger: { trigger: root.querySelector('[data-kbs-close]'), start: 'top 85%', end: 'top 30%', scrub: 0.5 },
        },
      );
    }
  }, root);

  // Fonts change line heights after first layout; measure the pins again once they are in.
  const refresh = () => ScrollTrigger.refresh();
  document.fonts?.ready.then(refresh).catch(() => {});

  return () => {
    mm.revert();
    ctx.revert();
    counters.forEach((el) => {
      el.textContent = `${el.dataset.kbsCount ?? ''}${el.dataset.kbsSuffix ?? ''}`;
    });
  };
}
