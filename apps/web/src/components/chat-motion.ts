/**
 * The chat pane's opening and closing. The pane's surface grows out of whatever opened it, the home page ask box or
 * the floating Ask button, like a soft blob. Its height and width follow separate springs, so it stretches one way
 * before the other and wobbles a little as it settles, and its corners swell rounder mid-flight. The surface is an
 * empty layer behind the conversation, so the conversation never reflows while it moves. The conversation fades in
 * once the surface has nearly reached its size, and on closing the surface shrinks back into where it came from.
 */

/** The parts of the pane that move. */
export interface PaneParts {
  /** The dialog, at its resting size and place. */
  pane: HTMLElement;
  /** The background layer that grows and shrinks. */
  surface: HTMLElement;
  /** The conversation. */
  content: HTMLElement;
  /** The dimmed page behind the pane. */
  backdrop: HTMLElement;
}

/** A rectangle relative to the pane's resting place, with its corner radius. */
interface Box {
  left: number;
  top: number;
  width: number;
  height: number;
  radius: number;
}

interface Motion {
  /** Progress of the horizontal edges and the vertical edges, from 0 to 1, over time in seconds. */
  x: (t: number) => number;
  y: (t: number) => number;
  /** Seconds until both have settled. */
  duration: number;
  /** How much rounder the corners swell mid-flight, in pixels. */
  swell: number;
  /** How much thinner it gets across while moving fast along, as a fraction of its size. Like jelly. */
  squash: number;
}

/** The surface's corner radius at rest, matching .chat-surface in globals.css. */
const PANE_RADIUS = 22;
const FRAME_S = 1 / 60;
const EASE_OUT = 'cubic-bezier(0.16, 1, 0.3, 1)';

/** A damped spring from 0 to 1. `frequency` is in hertz. A `damping` below 1 lets it overshoot and settle back. */
function spring(frequency: number, damping: number, delay = 0): (t: number) => number {
  const natural = 2 * Math.PI * frequency;
  const decay = damping * natural;
  const ringing = natural * Math.sqrt(1 - damping * damping);
  return (t) => {
    const s = t - delay;
    return s <= 0 ? 0 : 1 - Math.exp(-decay * s) * (Math.cos(ringing * s) + (decay / ringing) * Math.sin(ringing * s));
  };
}

/** Opening stretches out along its height first, then widens, overshooting a touch on both. */
const OPEN: Motion = { y: spring(2.1, 0.66), x: spring(1.7, 0.6, 0.04), duration: 0.85, swell: 36, squash: 0.14 };
/** Closing draws in its width first, then drops back into place, without a bounce. */
const CLOSE: Motion = { x: spring(3.4, 0.92), y: spring(3, 0.92, 0.03), duration: 0.36, swell: 0, squash: 0 };

/** Milliseconds after opening starts when the conversation begins to fade in: once the surface is 85% grown. */
export const CONTENT_IN_MS = (() => {
  let t = 0;
  while (t < OPEN.duration && (OPEN.x(t) < 0.85 || OPEN.y(t) < 0.85)) t += FRAME_S;
  return Math.round(t * 1000);
})();

const mix = (a: number, b: number, k: number) => a + (b - a) * k;
const px = (n: number) => `${Math.round(n * 10) / 10}px`;

/** How fast a spring is moving at time t, from -1 to 1 of its fastest. Its fastest is found by sampling. */
function speed(progress: (t: number) => number, duration: number): (t: number) => number {
  const at = (t: number) => (progress(t + FRAME_S / 2) - progress(t - FRAME_S / 2)) / FRAME_S;
  let fastest = 0;
  for (let t = 0; t < duration; t += FRAME_S) fastest = Math.max(fastest, Math.abs(at(t)));
  return (t) => (fastest ? Math.max(-1, Math.min(1, at(t) / fastest)) : 0);
}

/** One keyframe per display frame, from the springs, for the surface's position, size and corners. */
function frames(from: Box, to: Box, motion: Motion): Keyframe[] {
  const steps = Math.max(2, Math.round(motion.duration / FRAME_S));
  const vx = speed(motion.x, motion.duration);
  const vy = speed(motion.y, motion.duration);
  const out: Keyframe[] = [];
  for (let i = 0; i <= steps; i++) {
    const t = (i / steps) * motion.duration;
    const last = i === steps;
    const sx = last ? 1 : motion.x(t);
    const sy = last ? 1 : motion.y(t);
    // Moving fast up or down draws it in across, and moving fast sideways draws it in along, about its middle. As
    // a spring swings back the other way the shape bulges out instead.
    const thinX = last ? 1 : 1 - motion.squash * vy(t);
    const thinY = last ? 1 : 1 - motion.squash * vx(t);
    const middleX = mix(from.left + from.width / 2, to.left + to.width / 2, sx);
    const middleY = mix(from.top + from.height / 2, to.top + to.height / 2, sy);
    const width = Math.max(0, mix(from.width, to.width, sx) * thinX);
    const height = Math.max(0, mix(from.height, to.height, sy) * thinY);
    const left = middleX - width / 2;
    const top = middleY - height / 2;
    const swell = motion.swell * Math.sin(Math.PI * Math.min(1, t / (motion.duration * 0.6)));
    const corner = mix(from.radius, to.radius, Math.min(1, Math.max(0, Math.min(sx, sy)))) + swell;
    out.push({
      offset: i / steps,
      left: px(left),
      top: px(top),
      width: px(width),
      height: px(height),
      borderRadius: px(Math.min(corner, width / 2, height / 2)),
    });
  }
  return out;
}

/** Where an element sits relative to the pane's resting place, or null when it is gone or off screen. */
function boxOf(el: Element | null, rest: DOMRect): Box | null {
  if (!el?.isConnected) return null;
  const r = el.getBoundingClientRect();
  if (r.width === 0 || r.bottom < 0 || r.top > window.innerHeight || r.right < 0 || r.left > window.innerWidth) return null;
  const radius = Number.parseFloat(getComputedStyle(el).borderTopLeftRadius) || 14;
  return { left: r.left - rest.left, top: r.top - rest.top, width: r.width, height: r.height, radius: Math.min(radius, r.height / 2) };
}

const restBox = (rest: DOMRect): Box => ({ left: 0, top: 0, width: rest.width, height: rest.height, radius: PANE_RADIUS });

/** A small rounded shape in the middle of the pane, for when nothing on screen opened it. */
const centreBox = (rest: DOMRect): Box => ({
  left: rest.width * 0.3,
  top: rest.height * 0.38,
  width: rest.width * 0.4,
  height: rest.height * 0.24,
  radius: 40,
});

const reducedMotion = () => window.matchMedia('(prefers-reduced-motion: reduce)').matches;

/**
 * Plays the opening. `origin` is what opened the pane. When `seamless`, it looks like the surface already, as the Ask
 * button does, so it is swapped for the surface at once. Anything else fades over in the first few frames.
 */
export function openPane({ pane, surface, content, backdrop }: PaneParts, origin: Element | null, seamless: boolean): Animation[] {
  if (reducedMotion()) {
    return [backdrop, surface, content].map((el) => el.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 160, easing: 'ease-out', fill: 'backwards' }));
  }
  const rest = pane.getBoundingClientRect();
  const from = boxOf(origin, rest);
  const animations = [
    surface.animate(frames(from ?? centreBox(rest), restBox(rest), OPEN), { duration: OPEN.duration * 1000, easing: 'linear' }),
    content.animate([{ opacity: 0, transform: 'translateY(10px)' }, { opacity: 1, transform: 'none' }], {
      duration: 450,
      delay: CONTENT_IN_MS,
      easing: EASE_OUT,
      fill: 'backwards',
    }),
    backdrop.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 320, easing: 'ease-out', fill: 'backwards' }),
  ];
  if (!seamless || !from) animations.push(surface.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 90, easing: 'linear', fill: 'backwards' }));
  return animations;
}

/**
 * Plays the closing, from wherever the surface is now, even partway through opening. With an `origin` on screen the
 * surface shrinks back into it. When `seamless`, it ends looking like the origin, which then takes its place. Without
 * one it fades where it is.
 */
export async function closePane({ pane, surface, content, backdrop }: PaneParts, origin: Element | null, seamless: boolean): Promise<void> {
  const rest = pane.getBoundingClientRect();
  const now = surface.getBoundingClientRect();
  const corner = Number.parseFloat(getComputedStyle(surface).borderTopLeftRadius) || PANE_RADIUS;
  const opacity = (el: HTMLElement) => Number(getComputedStyle(el).opacity);
  const start = { content: opacity(content), backdrop: opacity(backdrop), surface: opacity(surface) };
  for (const el of [surface, content, backdrop]) el.getAnimations().forEach((a) => a.cancel());

  const target = reducedMotion() ? null : boxOf(origin, rest);
  const duration = reducedMotion() ? 140 : target ? CLOSE.duration * 1000 : 220;
  const animations = [
    content.animate([{ opacity: start.content }, { opacity: 0 }], { duration: Math.min(90, duration), easing: 'ease-out', fill: 'forwards' }),
    backdrop.animate([{ opacity: start.backdrop }, { opacity: 0 }], { duration, easing: 'ease-out', fill: 'forwards' }),
  ];
  if (target) {
    const from = { left: now.left - rest.left, top: now.top - rest.top, width: now.width, height: now.height, radius: corner };
    animations.push(surface.animate(frames(from, target, CLOSE), { duration, easing: 'linear', fill: 'forwards' }));
    if (!seamless) {
      animations.push(
        surface.animate([{ opacity: start.surface }, { opacity: 0 }], { duration: duration * 0.45, delay: duration * 0.55, easing: 'linear', fill: 'forwards' }),
      );
    }
  } else {
    // Held at its current shape, which is smaller than at rest when it closes partway through opening.
    const shape = { left: px(now.left - rest.left), top: px(now.top - rest.top), width: px(now.width), height: px(now.height), borderRadius: px(corner) };
    animations.push(
      surface.animate([{ ...shape, opacity: start.surface, transform: 'none' }, { ...shape, opacity: 0, transform: 'scale(0.97)' }], {
        duration,
        easing: 'ease-in',
        fill: 'forwards',
      }),
    );
  }
  await Promise.all(animations.map((a) => a.finished));
}
