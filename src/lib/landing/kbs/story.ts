/**
 * /barbershop-software — the KERSIVO story on scroll.
 *
 * Opening: a black screen with the title alone, then two angled curtain panels part like a stage and reveal
 * the set: a laptop on a cut stump with the KERSIVO dashboard playing on its screen, and a phone beside it.
 * The laptop screen is a small film: real demo screens, a cursor, a focus ring and a slow camera, with a
 * pause button (WCAG 2.2.2). On wide screens the hero pins and the camera pushes into the laptop.
 * Then seven acts. Each act has an approach (scrubbed while it scrolls into view, so nothing pops in at the
 * pin) and a pinned scene on wide screens; on narrow screens each scene plays once as it enters.
 * Lenis smooths the scroll and drives ScrollTrigger from the GSAP ticker.
 * Everything starts from the composed server HTML: under prefers-reduced-motion nothing is hidden,
 * nothing pins, nothing loops and the scroll is native. Client-safe: no server imports.
 */
import { gsap } from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import Lenis from 'lenis';

gsap.registerPlugin(ScrollTrigger);

type ActId = 'direct' | 'website' | 'booking' | 'reminders' | 'diary' | 'numbers' | 'price';

type Screen = { tag: string; cursor: { x: number; y: number }; focus: { x: number; y: number; w: number; h: number } };

const q = <T extends Element = HTMLElement>(el: ParentNode, sel: string) => Array.from(el.querySelectorAll<T>(sel));

const WIDE = '(min-width: 900px) and (min-height: 600px)';
const NARROW = '(max-width: 899px), (max-height: 599px)';

/** The approach: the act comes up into view and composes itself before the pin catches it. */
function buildApproach(act: HTMLElement): gsap.core.Timeline {
  const tl = gsap.timeline({ defaults: { ease: 'power2.out', duration: 1 } });
  const stage = act.querySelector<HTMLElement>('[data-kbs-stage]');
  const ghost = act.querySelector<HTMLElement>('[data-kbs-ghost]');
  if (stage) {
    tl.fromTo(
      stage,
      { clipPath: 'inset(14% 10% 14% 10% round 32px)', scale: 0.9, y: 60 },
      { clipPath: 'inset(0% 0% 0% 0% round 20px)', scale: 1, y: 0, ease: 'power3.out' },
      0,
    );
  }
  if (ghost) tl.fromTo(ghost, { yPercent: 0, autoAlpha: 0 }, { yPercent: -35, autoAlpha: 1, ease: 'none' }, 0);
  tl.fromTo(act.querySelector('[data-kbs-meta]'), { autoAlpha: 0, y: 24 }, { autoAlpha: 1, y: 0, duration: 0.5 }, 0.3)
    .fromTo(q(act, '[data-kbs-word-in]'), { yPercent: 110 }, { yPercent: 0, stagger: 0.06, duration: 0.55, ease: 'expo.out' }, 0.4)
    .fromTo(q(act, '[data-kbs-fade]'), { autoAlpha: 0, y: 24 }, { autoAlpha: 1, y: 0, stagger: 0.08, duration: 0.45 }, 0.6);
  return tl;
}

/** The pinned scene, in abstract units; scrubbing maps them onto the pinned scroll. */
function buildScene(id: ActId, act: HTMLElement): gsap.core.Timeline {
  const tl = gsap.timeline({ defaults: { ease: 'power3.out', duration: 1 } });
  const ghost = act.querySelector<HTMLElement>('[data-kbs-ghost]');
  if (ghost) tl.fromTo(ghost, { yPercent: -35 }, { yPercent: -75, duration: 4, ease: 'none', immediateRender: false }, 0);

  switch (id) {
    case 'direct': {
      const list = act.querySelector('.kbs-dms');
      const dms = q(act, '[data-kbs-dm]');
      tl.set(list, { autoAlpha: 1 }, 0)
        .fromTo(dms, { autoAlpha: 0, y: 20, scale: 0.94 }, { autoAlpha: 1, y: 0, scale: 1, stagger: 0.2, duration: 0.5 }, 0)
        .to(dms, { x: (i) => (i % 2 ? 5 : -5), duration: 0.08, repeat: 3, yoyo: true, ease: 'sine.inOut' }, '>-0.1')
        .to(dms, { autoAlpha: 0, y: 40, scale: 0.7, filter: 'blur(6px)', stagger: 0.05, duration: 0.5, ease: 'power2.in' }, '>+0.2')
        .to(list, { autoAlpha: 0, duration: 0.4 }, '>-0.1')
        .fromTo(act.querySelector('[data-kbs-dm-site]'), { scale: 1.15, filter: 'brightness(0.4)' }, { scale: 1, filter: 'brightness(1)', duration: 0.9 }, '<')
        .fromTo(act.querySelector('[data-kbs-booklink]'), { autoAlpha: 0, scale: 0.85, y: 20 }, { autoAlpha: 1, scale: 1, y: 0, duration: 0.7, ease: 'back.out(1.6)' }, '>-0.3');
      break;
    }
    case 'website': {
      tl.fromTo(act.querySelector('[data-kbs-browser]'), { rotateX: 16, y: 40, transformPerspective: 1400 }, { rotateX: 0, y: 0, duration: 1 }, 0)
        .fromTo(act.querySelector('[data-kbs-type]'), { clipPath: 'inset(0 100% 0 0)' }, { clipPath: 'inset(0 0% 0 0)', duration: 1, ease: 'steps(20)' }, 0.2)
        .fromTo(act.querySelector('[data-kbs-kenburns]'), { scale: 1.25, yPercent: 6, filter: 'brightness(0.25)' }, { scale: 1, yPercent: 0, filter: 'brightness(1)', duration: 2.2, ease: 'power2.out' }, 0.8);
      break;
    }
    case 'booking': {
      const img = act.querySelector<HTMLElement>('[data-kbs-phone-scroll]');
      tl.fromTo(act.querySelector('[data-kbs-phone]'), { y: 70, rotate: -5 }, { y: 0, rotate: 0, duration: 0.9 }, 0);
      if (img) tl.fromTo(img, { yPercent: 0 }, { yPercent: -12, duration: 2.6, ease: 'power1.inOut' }, 0.6);
      tl.fromTo(q(act, '[data-kbs-toast]'), { autoAlpha: 0, x: 30 }, { autoAlpha: 1, x: 0, stagger: 0.55, duration: 0.5, ease: 'back.out(1.5)' }, 0.7);
      break;
    }
    case 'reminders': {
      const phones = q(act, '[data-kbs-float]');
      const notifs = q(act, '[data-kbs-notif]');
      const rot = [-7, 0, 6];
      tl.fromTo(
        phones,
        { y: (i) => 160 + i * 40, rotate: (i) => rot[i] * 2.4, autoAlpha: 0 },
        { y: 0, rotate: (i) => rot[i], autoAlpha: 1, stagger: 0.18, duration: 1.1, ease: 'expo.out' },
        0,
      ).fromTo(q(act, '.kbs-iphone__screen--lock'), { backgroundPosition: '50% 20%' }, { backgroundPosition: '50% 70%', duration: 3.2, ease: 'none' }, 0);
      // Each notification lands with a spring and its phone buzzes once.
      notifs.forEach((n, i) => {
        const at = 0.9 + i * 0.6;
        tl.fromTo(n, { autoAlpha: 0, y: -46, scale: 0.86 }, { autoAlpha: 1, y: 0, scale: 1, duration: 0.6, ease: 'back.out(1.7)' }, at).to(
          phones[i],
          { x: '+=4', duration: 0.05, repeat: 5, yoyo: true, ease: 'sine.inOut' },
          at + 0.1,
        );
      });
      break;
    }
    case 'diary': {
      tl.fromTo(act.querySelector('[data-kbs-app]'), { y: 40, rotateY: -10, transformPerspective: 1600 }, { y: 0, rotateY: 0, duration: 1 }, 0)
        .fromTo(act.querySelector('[data-kbs-spot]'), { autoAlpha: 0, scale: 1.08 }, { autoAlpha: 1, scale: 1, duration: 0.6 }, 0.7)
        .fromTo(q(act, '[data-kbs-callout]'), { autoAlpha: 0, y: 14 }, { autoAlpha: 1, y: 0, stagger: 0.4, duration: 0.5 }, 0.9)
        .to(act.querySelector('[data-kbs-spot]'), { top: '22%', height: '62%', duration: 1.2, ease: 'power2.inOut' }, 1.9)
        .fromTo(act.querySelector('[data-kbs-app-back]'), { autoAlpha: 0, x: 60 }, { autoAlpha: 0.55, x: 0, duration: 1 }, 2.1);
      break;
    }
    case 'numbers': {
      tl.fromTo(act.querySelector('[data-kbs-app]'), { y: 40, rotateX: 12, transformPerspective: 1600 }, { y: 0, rotateX: 0, duration: 1 }, 0)
        .fromTo(act.querySelector('[data-kbs-zoom]'), { scale: 1 }, { scale: 1.35, xPercent: 6, yPercent: 10, duration: 2, ease: 'power2.inOut' }, 0.9)
        .fromTo(q(act, '[data-kbs-callout]'), { autoAlpha: 0, y: 14 }, { autoAlpha: 1, y: 0, stagger: 0.5, duration: 0.5 }, 1.1);
      break;
    }
    case 'price': {
      const dots = q(act, '[data-kbs-chair]');
      const count = act.querySelector<HTMLElement>('[data-kbs-chair-count]');
      const counter = { n: 1 };
      const step = 0.32;
      tl.fromTo(act.querySelector('[data-kbs-gold-wrap]'), { y: 90, rotateX: 38, scale: 0.88, autoAlpha: 0, transformPerspective: 1400 }, { y: 0, rotateX: 0, scale: 1, autoAlpha: 1, duration: 1.1, ease: 'expo.out' }, 0)
        .fromTo(act.querySelector('[data-kbs-gold-shine]'), { xPercent: 0 }, { xPercent: 420, duration: 1.3, ease: 'power2.inOut' }, 0.5)
        .fromTo(dots, { opacity: 0.18, scaleY: 0.5 }, { opacity: 1, scaleY: 1, stagger: step, duration: 0.3, ease: 'back.out(2)' }, 1)
        .fromTo(counter, { n: 1 }, {
          n: dots.length,
          duration: step * (dots.length - 1) + 0.2,
          ease: 'none',
          onUpdate: () => {
            if (count) count.textContent = String(Math.max(1, Math.round(counter.n)));
          },
        }, 1)
        // The price never moves while the barbers add up: a second shine says so.
        .fromTo(act.querySelector('[data-kbs-gold-shine]'), { xPercent: 0 }, { xPercent: 420, duration: 1.1, ease: 'power2.inOut' }, '>')
        .fromTo(act.querySelector('.kbs-gold__promise'), { autoAlpha: 0.2, y: 10 }, { autoAlpha: 1, y: 0, duration: 0.5 }, '<');
      break;
    }
  }
  return tl;
}

/** The exit: the scene steps back so the next act can come up over it. */
function buildExit(act: HTMLElement, tl: gsap.core.Timeline) {
  tl.to({}, { duration: 0.5 })
    .to(act.querySelector('[data-kbs-stage]'), { scale: 0.96, filter: 'brightness(0.7)', duration: 0.8, ease: 'power1.in' })
    .to(act.querySelector('[data-kbs-copy]'), { y: -24, autoAlpha: 0.5, duration: 0.8, ease: 'power1.in' }, '<');
}

/** The laptop film: walk through the real screens with a cursor, a focus ring and a slow camera. */
function buildFilm(hero: HTMLElement): gsap.core.Timeline | null {
  const film = hero.querySelector<HTMLElement>('[data-kbs-film]');
  if (!film) return null;
  let screens: Screen[] = [];
  try {
    screens = JSON.parse(film.dataset.kbsScreens ?? '[]') as Screen[];
  } catch {
    return null;
  }
  if (!screens.length) return null;
  const cam = film.querySelector<HTMLElement>('[data-kbs-film-cam]');
  const shots = q(film, '[data-kbs-shot]');
  const cursor = film.querySelector<HTMLElement>('[data-kbs-film-cursor]');
  const focus = film.querySelector<HTMLElement>('[data-kbs-film-focus]');
  const tag = film.querySelector<HTMLElement>('[data-kbs-film-tag]');
  const tagText = film.querySelector<HTMLElement>('[data-kbs-film-tag-text]');
  if (!cam || !cursor || !focus || !tag) return null;

  // Lazy shots: start loading the rest now the film is about to run.
  shots.forEach((img) => img.setAttribute('loading', 'eager'));
  shots.forEach((s) => s.classList.remove('is-on'));
  gsap.set(shots, { autoAlpha: (i) => (i === 0 ? 1 : 0) });
  gsap.set(cursor, { left: '50%', top: '62%', autoAlpha: 0 });

  const tl = gsap.timeline({ repeat: -1, paused: true, defaults: { ease: 'power2.inOut' } });
  screens.forEach((s, i) => {
    const prev = (i + shots.length - 1) % shots.length;
    const cx = s.focus.x + s.focus.w / 2;
    const cy = s.focus.y + s.focus.h / 2;
    // Cursor travels to the menu item and clicks.
    tl.to(cursor, { autoAlpha: 1, duration: 0.25 })
      .to(cursor, { left: `${s.cursor.x}%`, top: `${s.cursor.y}%`, duration: 0.9 }, '<')
      .to(cursor, { scale: 0.78, duration: 0.1, yoyo: true, repeat: 1, ease: 'power1.inOut' })
      // Cut to the new screen.
      .to(focus, { autoAlpha: 0, duration: 0.2 }, '<')
      .to(tag, { autoAlpha: 0, y: 6, duration: 0.2 }, '<')
      .to(cam, { scale: 1, duration: 0.5 }, '<')
      .to(shots[prev], { autoAlpha: prev === i ? 1 : 0, duration: 0.45 }, '>-0.05')
      .to(shots[i], { autoAlpha: 1, duration: 0.45 }, '<')
      .call(() => {
        if (tagText) tagText.textContent = s.tag;
      })
      .to(tag, { autoAlpha: 1, y: 0, duration: 0.35, ease: 'power2.out' })
      // The ring frames what matters, then the camera leans in on it.
      .set(focus, { left: `${s.focus.x}%`, top: `${s.focus.y}%`, width: `${s.focus.w}%`, height: `${s.focus.h}%` }, '<')
      .fromTo(focus, { autoAlpha: 0, scale: 1.06 }, { autoAlpha: 1, scale: 1, duration: 0.5, ease: 'power3.out' }, '<')
      .to(cursor, { left: `${Math.min(cx + 6, 92)}%`, top: `${Math.min(cy + 4, 90)}%`, duration: 1.1 }, '<0.1')
      .set(cam, { transformOrigin: `${cx}% ${cy}%` }, '<')
      .to(cam, { scale: 1.12, duration: 2.4, ease: 'sine.inOut' }, '<')
      .to(focus, { autoAlpha: 0, duration: 0.6 }, '>-1.2')
      .to({}, { duration: 0.5 });
  });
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
  const pauseBtn = root.querySelector<HTMLButtonElement>('[data-kbs-film-pause]');
  if (reduced) {
    hero?.classList.add('is-in');
    // Nothing on the screen moves, so there is nothing to pause.
    if (pauseBtn) pauseBtn.hidden = true;
    return () => {};
  }

  const countEl = root.querySelector<HTMLElement>('[data-kbs-chair-count]');
  const countFinal = countEl?.textContent ?? '';
  const mm = gsap.matchMedia();
  const cleanups: Array<() => void> = [];

  /* Smooth scroll, driven from the GSAP ticker so pins and scrubs stay in step */
  const lenis = new Lenis({ autoRaf: false, anchors: true, lerp: 0.1, wheelMultiplier: 0.9 });
  lenis.on('scroll', ScrollTrigger.update);
  const raf = (time: number) => lenis.raf(time * 1000);
  gsap.ticker.add(raf);
  gsap.ticker.lagSmoothing(0);
  cleanups.push(() => {
    gsap.ticker.remove(raf);
    gsap.ticker.lagSmoothing(500, 33);
    lenis.destroy();
  });

  const ctx = gsap.context(() => {
    /* Opening: black screen, the title alone, the curtain parts, the set rises */
    if (hero) {
      const title = hero.querySelector<HTMLElement>('[data-kbs-hero-title]');
      const rise = q(hero, '[data-kbs-rise]');
      const enter = q(hero, '[data-kbs-enter]');
      const scene = hero.querySelector<HTMLElement>('[data-kbs-scene]');
      const lid = hero.querySelector<HTMLElement>('.kbs-laptop__lid');
      const screen = hero.querySelector<HTMLElement>('[data-kbs-film]');
      const phone = hero.querySelector<HTMLElement>('[data-kbs-hero-phone]');
      const stump = hero.querySelector<HTMLElement>('[data-kbs-stump]');
      const curtainA = hero.querySelector<HTMLElement>('[data-kbs-curtain-a]');
      const curtainB = hero.querySelector<HTMLElement>('[data-kbs-curtain-b]');
      const atTop = window.scrollY < window.innerHeight * 0.5;

      // Drop the CSS pre-paint state first, so GSAP does not read its transform in as pixels.
      hero.classList.add('is-in');
      if (atTop) hero.classList.add('is-playing');
      gsap.set(rise, { y: 0, yPercent: atTop ? 115 : 0 });
      gsap.set(enter, { autoAlpha: 0, y: 18 });
      gsap.set(scene, { autoAlpha: 0 });

      // Centre the title on the black screen; it travels to its place as the curtain opens.
      let dy = 0;
      if (title && atTop) {
        const r = title.getBoundingClientRect();
        dy = window.innerHeight / 2 - (r.top + r.height / 2);
        gsap.set(title, { y: dy, scale: 1.12 });
      }

      const film = buildFilm(hero);
      let paused = false;
      let inView = true;
      const syncFilm = () => {
        if (!film) return;
        if (paused || !inView) film.pause();
        else film.play();
      };

      const intro = gsap.timeline({ defaults: { ease: 'expo.out' }, onComplete: () => hero.classList.remove('is-playing') });
      if (atTop) {
        intro
          .to(rise, { yPercent: 0, duration: 1.3, stagger: 0.16 }, 0.25)
          .fromTo(hero.querySelector('[data-kbs-light]'), { autoAlpha: 0 }, { autoAlpha: 1, duration: 2.4, ease: 'power2.out' }, 1.4)
          // The curtain: two angled panels slide apart along the diagonal.
          .to(curtainA, { xPercent: -78, yPercent: -6, duration: 1.8, ease: 'expo.inOut' }, 1.6)
          .to(curtainB, { xPercent: 78, yPercent: 6, duration: 1.8, ease: 'expo.inOut' }, 1.6)
          .to(title, { y: 0, scale: 1, duration: 1.6, ease: 'expo.inOut' }, 1.75);
      }
      // The set rises while the curtain is still opening, so the parting reveals it.
      const t0 = atTop ? 1.75 : 0;
      intro
        .to(enter, { autoAlpha: 1, y: 0, duration: 0.9, stagger: 0.1 }, t0 + 0.9)
        .set(scene, { autoAlpha: 1 }, t0)
        .fromTo(stump, { y: 80, autoAlpha: 0 }, { y: 0, autoAlpha: 1, duration: 1.6, ease: 'power3.out' }, t0)
        .fromTo(hero.querySelector('[data-kbs-laptop]'), { y: 120, autoAlpha: 0 }, { y: 0, autoAlpha: 1, duration: 1.5, ease: 'power3.out' }, t0 + 0.15)
        // The lid opens and the screen powers on.
        .fromTo(lid, { rotateX: -82, transformPerspective: 1600 }, { rotateX: 0, duration: 1.5, ease: 'power3.inOut' }, t0 + 0.55)
        .fromTo(screen, { filter: 'brightness(0)' }, { filter: 'brightness(1)', duration: 0.9, ease: 'power2.out' }, t0 + 1.6)
        .fromTo(phone, { x: 90, y: 40, rotate: 9, autoAlpha: 0 }, { x: 0, y: 0, rotate: -3, autoAlpha: 1, duration: 1.4, ease: 'expo.out' }, t0 + 1.4)
        .fromTo(pauseBtn, { autoAlpha: 0 }, { autoAlpha: 1, duration: 0.5 }, t0 + 2)
        .set([curtainA, curtainB], { autoAlpha: 0 })
        .call(syncFilm, [], t0 + 2.2);

      // The film runs only while the laptop is on screen, and the button stops it for good.
      if (film) {
        ScrollTrigger.create({
          trigger: hero,
          start: 'top bottom',
          end: 'bottom top',
          onToggle: (self) => {
            inView = self.isActive;
            if (intro.progress() === 1) syncFilm();
          },
        });
      }
      if (pauseBtn) {
        const label = pauseBtn.querySelector<HTMLElement>('[data-kbs-film-pause-label]');
        const onPause = () => {
          paused = !paused;
          pauseBtn.setAttribute('aria-pressed', String(paused));
          if (label) label.textContent = paused ? 'Play the screen' : 'Pause the screen';
          if (intro.progress() === 1) syncFilm();
        };
        pauseBtn.addEventListener('click', onPause);
        cleanups.push(() => pauseBtn.removeEventListener('click', onPause));
      }

      // Idle life on the set: the phone breathes a little.
      gsap.to(phone, { yPercent: -2.5, duration: 3.2, ease: 'sine.inOut', yoyo: true, repeat: -1, delay: t0 + 3 });

      // The camera push-in: pinned on wide screens, a gentle parallax on small ones.
      mm.add(WIDE, () => {
        gsap
          .timeline({
            scrollTrigger: { trigger: hero, start: 'top top', end: '+=100%', scrub: 1, pin: hero.querySelector<HTMLElement>('[data-kbs-hero-pin]'), anticipatePin: 1 },
          })
          .to(hero.querySelector('[data-kbs-hero-inner]'), { yPercent: -40, autoAlpha: 0, ease: 'power1.in' }, 0)
          .to(pauseBtn, { autoAlpha: 0, ease: 'none', duration: 0.3 }, 0)
          .to(stump, { y: 160, autoAlpha: 0.4, ease: 'power1.in' }, 0)
          .to(phone, { x: 240, autoAlpha: 0, ease: 'power1.in' }, 0)
          .to(hero.querySelector('[data-kbs-set]'), { y: () => -window.innerHeight * 0.38, scale: 1.3, ease: 'power1.inOut' }, 0);
      });
      mm.add(NARROW, () => {
        gsap.to(hero.querySelector('[data-kbs-set]'), { yPercent: -6, ease: 'none', scrollTrigger: { trigger: hero, start: 'top top', end: 'bottom top', scrub: true } });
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

    /* The acts: approach while scrolling in, then a pinned and scrubbed scene on wide screens */
    mm.add(WIDE, () => {
      q(root, '[data-kbs-act]').forEach((act) => {
        const pin = act.querySelector<HTMLElement>('[data-kbs-pin]');
        gsap.timeline({ scrollTrigger: { trigger: act, start: 'top 95%', end: 'top top', scrub: 1 } }).add(buildApproach(act));
        const scene = buildScene(act.dataset.kbsAct as ActId, act);
        buildExit(act, scene);
        ScrollTrigger.create({ trigger: act, start: 'top top', end: '+=150%', pin, scrub: 1, animation: scene, anticipatePin: 1 });
      });
    });
    mm.add(NARROW, () => {
      q(root, '[data-kbs-act]').forEach((act) => {
        const tl = gsap.timeline({ paused: true });
        tl.add(buildApproach(act)).add(buildScene(act.dataset.kbsAct as ActId, act), '-=0.4');
        tl.progress(0);
        ScrollTrigger.create({ trigger: act, start: 'top 75%', once: true, onEnter: () => tl.timeScale(1.4).play() });
      });
    });

    /* The gold card leans towards the pointer */
    const gold = root.querySelector<HTMLElement>('[data-kbs-gold]');
    if (gold && window.matchMedia('(hover: hover) and (pointer: fine)').matches) {
      const rx = gsap.quickTo(gold, 'rotationX', { duration: 0.6, ease: 'power3.out' });
      const ry = gsap.quickTo(gold, 'rotationY', { duration: 0.6, ease: 'power3.out' });
      const onMove = (e: PointerEvent) => {
        const r = gold.getBoundingClientRect();
        ry(((e.clientX - r.left) / r.width - 0.5) * 14);
        rx(-((e.clientY - r.top) / r.height - 0.5) * 10);
      };
      const onLeave = () => {
        rx(0);
        ry(0);
      };
      gold.addEventListener('pointermove', onMove);
      gold.addEventListener('pointerleave', onLeave);
      cleanups.push(() => {
        gold.removeEventListener('pointermove', onMove);
        gold.removeEventListener('pointerleave', onLeave);
      });
    }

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
          scrollTrigger: { trigger: root.querySelector('[data-kbs-statement]'), start: 'top 75%', end: 'bottom 55%', scrub: 0.6 },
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
          scrollTrigger: { trigger: root.querySelector('[data-kbs-close]'), start: 'top 85%', end: 'top 30%', scrub: 0.6 },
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
    cleanups.forEach((fn) => fn());
    mm.revert();
    ctx.revert();
    hero?.classList.remove('is-playing');
    if (countEl) countEl.textContent = countFinal;
  };
}
