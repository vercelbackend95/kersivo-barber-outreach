/**
 * /barbershop-software — the KERSIVO story on scroll.
 *
 * Opening shot: the letterbox opens, the title rises and the product set (website, dashboard, phone)
 * flies in; on wide screens the hero pins and the camera pushes into the website as you scroll.
 * Then seven acts. On wide screens each act pins and the scroll scrubs its scene like a film; on narrow
 * screens each scene plays once as it enters. A HUD shows the act and a timecode.
 * Everything starts from the composed server HTML: under prefers-reduced-motion nothing is hidden,
 * nothing pins and nothing moves. Client-safe: no server imports.
 */
import { gsap } from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);

type ActId = 'direct' | 'website' | 'booking' | 'reminders' | 'diary' | 'numbers' | 'price';

const q = <T extends Element = HTMLElement>(el: ParentNode, sel: string) => Array.from(el.querySelectorAll<T>(sel));

/** Each scene's timeline, in abstract units; scrubbing maps them onto the pinned scroll. */
function buildScene(id: ActId, act: HTMLElement): gsap.core.Timeline {
  const tl = gsap.timeline({ defaults: { ease: 'power3.out', duration: 1 } });
  const stage = act.querySelector<HTMLElement>('[data-kbs-stage]');
  const ghost = act.querySelector<HTMLElement>('[data-kbs-ghost]');

  // The cut in: the stage opens from a smaller frame while the title rises word by word.
  if (stage) {
    tl.fromTo(stage, { clipPath: 'inset(16% 12% 16% 12% round 28px)', scale: 0.92 }, { clipPath: 'inset(0% 0% 0% 0% round 20px)', scale: 1, duration: 1.2, ease: 'power2.inOut' }, 0);
  }
  if (ghost) tl.fromTo(ghost, { yPercent: -35, autoAlpha: 0 }, { yPercent: -65, autoAlpha: 1, duration: 5, ease: 'none' }, 0);
  tl.fromTo(act.querySelector('[data-kbs-meta]'), { autoAlpha: 0, y: 16 }, { autoAlpha: 1, y: 0, duration: 0.5 }, 0.1)
    .fromTo(q(act, '[data-kbs-word-in]'), { yPercent: 110 }, { yPercent: 0, stagger: 0.07, duration: 0.7, ease: 'expo.out' }, 0.2)
    .fromTo(q(act, '[data-kbs-fade]'), { autoAlpha: 0, y: 20 }, { autoAlpha: 1, y: 0, stagger: 0.1, duration: 0.6 }, 0.6);

  switch (id) {
    case 'direct': {
      const list = act.querySelector('.kbs-dms');
      const dms = q(act, '[data-kbs-dm]');
      tl.set(list, { autoAlpha: 1 }, 0)
        .fromTo(dms, { autoAlpha: 0, y: 20, scale: 0.94 }, { autoAlpha: 1, y: 0, scale: 1, stagger: 0.22, duration: 0.5 }, 0.5)
        .to(dms, { x: (i) => (i % 2 ? 5 : -5), duration: 0.1, repeat: 3, yoyo: true, ease: 'sine.inOut' }, '>-0.1')
        .to(dms, { autoAlpha: 0, y: 40, scale: 0.7, filter: 'blur(6px)', stagger: 0.05, duration: 0.5, ease: 'power2.in' }, '>+0.2')
        .to(list, { autoAlpha: 0, duration: 0.5 }, '>-0.1')
        .fromTo(act.querySelector('[data-kbs-dm-site]'), { scale: 1.15, filter: 'brightness(0.4)' }, { scale: 1, filter: 'brightness(1)', duration: 0.9 }, '<')
        .fromTo(act.querySelector('[data-kbs-booklink]'), { autoAlpha: 0, scale: 0.85, y: 20 }, { autoAlpha: 1, scale: 1, y: 0, duration: 0.7, ease: 'back.out(1.6)' }, '>-0.3');
      break;
    }
    case 'website': {
      tl.fromTo(act.querySelector('[data-kbs-browser]'), { rotateX: 18, y: 50, transformPerspective: 1400 }, { rotateX: 0, y: 0, duration: 1.2 }, 0.2)
        .fromTo(act.querySelector('[data-kbs-type]'), { clipPath: 'inset(0 100% 0 0)' }, { clipPath: 'inset(0 0% 0 0)', duration: 1, ease: 'steps(20)' }, 0.5)
        .fromTo(act.querySelector('[data-kbs-kenburns]'), { scale: 1.25, yPercent: 6, filter: 'brightness(0.2)' }, { scale: 1, yPercent: 0, filter: 'brightness(1)', duration: 2.4, ease: 'power2.out' }, 1.1);
      break;
    }
    case 'booking': {
      const img = act.querySelector<HTMLElement>('[data-kbs-phone-scroll]');
      tl.fromTo(act.querySelector('[data-kbs-phone]'), { y: 90, rotate: -6 }, { y: 0, rotate: 0, duration: 1 }, 0.1);
      // Scroll the real booking screen inside the phone while the steps tick off beside it.
      if (img) tl.fromTo(img, { yPercent: 0 }, { yPercent: -12, duration: 2.6, ease: 'power1.inOut' }, 0.9);
      tl.fromTo(q(act, '[data-kbs-toast]'), { autoAlpha: 0, x: 30 }, { autoAlpha: 1, x: 0, stagger: 0.6, duration: 0.5, ease: 'back.out(1.5)' }, 1);
      break;
    }
    case 'reminders': {
      tl.fromTo(act.querySelector('.kbs-lock'), { y: 70, backgroundPosition: '50% 30%' }, { y: 0, backgroundPosition: '50% 60%', duration: 3, ease: 'none' }, 0.1)
        .fromTo(q(act, '[data-kbs-notif]'), { autoAlpha: 0, y: -24, scale: 0.94 }, { autoAlpha: 1, y: 0, scale: 1, stagger: 0.55, duration: 0.6, ease: 'back.out(1.4)' }, 0.7);
      break;
    }
    case 'diary': {
      tl.fromTo(act.querySelector('[data-kbs-app]'), { y: 60, rotateY: -12, transformPerspective: 1600 }, { y: 0, rotateY: 0, duration: 1.2 }, 0.2)
        .fromTo(act.querySelector('[data-kbs-spot]'), { autoAlpha: 0, scale: 1.08 }, { autoAlpha: 1, scale: 1, duration: 0.6 }, 1.2)
        .fromTo(q(act, '[data-kbs-callout]'), { autoAlpha: 0, y: 14 }, { autoAlpha: 1, y: 0, stagger: 0.4, duration: 0.5 }, 1.4)
        .to(act.querySelector('[data-kbs-spot]'), { top: '22%', height: '62%', duration: 1.2, ease: 'power2.inOut' }, 2.4)
        .fromTo(act.querySelector('[data-kbs-app-back]'), { autoAlpha: 0, x: 60 }, { autoAlpha: 0.55, x: 0, duration: 1 }, 2.6);
      break;
    }
    case 'numbers': {
      tl.fromTo(act.querySelector('[data-kbs-app]'), { y: 60, rotateX: 14, transformPerspective: 1600 }, { y: 0, rotateX: 0, duration: 1.2 }, 0.2)
        .fromTo(act.querySelector('[data-kbs-zoom]'), { scale: 1 }, { scale: 1.35, xPercent: 6, yPercent: 10, duration: 2, ease: 'power2.inOut' }, 1.3)
        .fromTo(q(act, '[data-kbs-callout]'), { autoAlpha: 0, y: 14 }, { autoAlpha: 1, y: 0, stagger: 0.5, duration: 0.5 }, 1.6);
      break;
    }
    case 'price': {
      const chairs = q(act, '[data-kbs-chair]');
      const count = act.querySelector<HTMLElement>('[data-kbs-chair-count]');
      const counter = { n: 1 };
      tl.fromTo(act.querySelector('.kbs-price__tag'), { autoAlpha: 0, scale: 1.3 }, { autoAlpha: 1, scale: 1, duration: 0.9, ease: 'expo.out' }, 0.3)
        .fromTo(chairs, { autoAlpha: 0, y: 30, scale: 0.85 }, { autoAlpha: 1, y: 0, scale: 1, stagger: 0.35, duration: 0.5, ease: 'back.out(1.6)' }, 0.8)
        .fromTo(counter, { n: 1 }, {
          n: chairs.length,
          duration: 0.35 * (chairs.length - 1) + 0.3,
          ease: 'none',
          onUpdate: () => {
            if (count) count.textContent = String(Math.max(1, Math.round(counter.n)));
          },
        }, 0.8)
        // The price never moves: a small pulse on each new chair says so.
        .fromTo(act.querySelector('.kbs-price__tag b'), { textShadow: '0 0 0 rgba(215,38,56,0)' }, { textShadow: '0 0 40px rgba(215,38,56,0.55)', duration: 0.4, repeat: 3, yoyo: true }, 1.2);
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

  const countEl = root.querySelector<HTMLElement>('[data-kbs-chair-count]');
  const countFinal = countEl?.textContent ?? '';
  const mm = gsap.matchMedia();

  const ctx = gsap.context(() => {
    /* Opening shot */
    if (hero) {
      const bars = q(hero, '[data-kbs-letterbox]');
      const rise = q(hero, '[data-kbs-rise]');
      const enter = q(hero, '[data-kbs-enter]');
      const browser = hero.querySelector('[data-kbs-set-browser]');
      const dash = hero.querySelector('[data-kbs-set-dash]');
      const phone = hero.querySelector('[data-kbs-set-phone]');
      // Drop the CSS pre-paint state first, so GSAP does not read its transform in as pixels.
      hero.classList.add('is-in');
      gsap.set(bars, { scaleY: 1 });
      gsap.set(rise, { y: 0, yPercent: 115 });
      gsap.set(enter, { autoAlpha: 0, y: 18 });
      gsap
        .timeline({ defaults: { ease: 'expo.out' } })
        .to(bars, { scaleY: 0.1, duration: 1.4, ease: 'expo.inOut' }, 0.1)
        .fromTo(hero.querySelector('[data-kbs-light]'), { autoAlpha: 0, xPercent: -30 }, { autoAlpha: 1, xPercent: 0, duration: 2.2, ease: 'power2.out' }, 0.4)
        .to(rise, { yPercent: 0, duration: 1.3, stagger: 0.14 }, 0.7)
        .to(enter, { autoAlpha: 1, y: 0, duration: 0.9, stagger: 0.1 }, 1.1)
        .fromTo(browser, { autoAlpha: 0, y: 120, rotateX: 22 }, { autoAlpha: 1, y: 0, rotateX: 0, duration: 1.6 }, 1.0)
        .fromTo(dash, { autoAlpha: 0, x: 120, rotateY: -18 }, { autoAlpha: 0.9, x: 0, rotateY: 0, duration: 1.6 }, 1.25)
        .fromTo(phone, { autoAlpha: 0, x: -80, y: 80, rotate: -8 }, { autoAlpha: 1, x: 0, y: 0, rotate: 0, duration: 1.6 }, 1.4);

      // The camera push-in: pinned on wide screens, a gentle parallax on small ones.
      mm.add({ wide: '(min-width: 900px) and (min-height: 600px)' }, (context) => {
        if (!(context.conditions as { wide: boolean }).wide) return;
        gsap
          .timeline({
            scrollTrigger: { trigger: hero, start: 'top top', end: '+=110%', scrub: 0.6, pin: hero.querySelector<HTMLElement>('[data-kbs-hero-pin]'), anticipatePin: 1 },
          })
          .to(hero.querySelector('[data-kbs-hero-inner]'), { yPercent: -60, autoAlpha: 0, scale: 0.9, ease: 'power1.in' }, 0)
          .to(bars, { scaleY: 0, ease: 'none' }, 0)
          .to(dash, { x: 260, autoAlpha: 0, ease: 'power1.in' }, 0)
          .to(phone, { x: -220, y: 120, autoAlpha: 0, ease: 'power1.in' }, 0)
          .to(hero.querySelector('[data-kbs-set]'), { y: () => -window.innerHeight * 0.42, scale: 1.18, ease: 'power1.inOut' }, 0);
      });
      mm.add({ narrow: '(max-width: 899px), (max-height: 599px)' }, (context) => {
        if (!(context.conditions as { narrow: boolean }).narrow) return;
        gsap.to(hero.querySelector('[data-kbs-set]'), { yPercent: -8, ease: 'none', scrollTrigger: { trigger: hero, start: 'top top', end: 'bottom top', scrub: true } });
      });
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
          if (tc) tc.textContent = timecode(self.progress * 178);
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
          const tl = buildScene(act.dataset.kbsAct as ActId, act);
          if (wide) {
            ScrollTrigger.create({
              trigger: act,
              start: 'top top',
              end: '+=160%',
              pin: act.querySelector<HTMLElement>('[data-kbs-pin]'),
              scrub: 0.6,
              animation: tl,
              anticipatePin: 1,
            });
          } else {
            tl.pause(0);
            ScrollTrigger.create({ trigger: act, start: 'top 72%', once: true, onEnter: () => tl.timeScale(1.5).play() });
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

  // Fonts and lazy images change heights after first layout; measure the pins again once they are in.
  const refresh = () => ScrollTrigger.refresh();
  document.fonts?.ready.then(refresh).catch(() => {});
  window.addEventListener('load', refresh, { once: true });

  return () => {
    window.removeEventListener('load', refresh);
    mm.revert();
    ctx.revert();
    if (countEl) countEl.textContent = countFinal;
  };
}
