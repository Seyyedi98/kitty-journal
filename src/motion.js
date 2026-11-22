// One place for every animation in the app, built on react-native-reanimated.
// - Honors the system "reduce motion" setting (animations become instant).
// - Every reanimated feature is looked up defensively, so an older/newer
//   reanimated that lacks one simply skips that animation instead of crashing.
import React, { useEffect } from 'react';
import { AccessibilityInfo, Pressable, StyleSheet } from 'react-native';
import * as R from 'react-native-reanimated';

const Animated = R.default;
export { Animated };

let reduced = false;
try {
  AccessibilityInfo.isReduceMotionEnabled?.().then((v) => {
    reduced = Boolean(v);
  });
  AccessibilityInfo.addEventListener?.('reduceMotionChanged', (v) => {
    reduced = Boolean(v);
  });
} catch {
  /* keep animations on */
}

// "Advanced animations" (Settings -> Appearance). Off by default. App.js sets it while rendering, like the UI language.
let advanced = false;
export const setAdvancedMotion = (v) => { advanced = Boolean(v); };
export const isAdvancedMotion = () => advanced;

export const isReducedMotion = () => reduced;

const build = (name, ...steps) => {
  if (reduced) return undefined;
  try {
    let b = R[name];
    if (!b) return undefined;
    for (const [method, arg] of steps) {
      if (typeof b[method] !== 'function') return b;
      b = b[method](arg);
    }
    return b;
  } catch {
    return undefined;
  }
};

/** Entering animations. `delay` staggers siblings. */
export const fadeInDown = (delay = 0, duration = 380) => build('FadeInDown', ['delay', delay], ['duration', duration]);
export const fadeIn = (delay = 0, duration = 260) => build('FadeIn', ['delay', delay], ['duration', duration]);
export const zoomIn = (delay = 0, duration = 260) => build('ZoomIn', ['delay', delay], ['duration', duration]);
export const slideInUp = () => build('SlideInDown', ['duration', 260]);
export const slideOutDown = () => build('SlideOutDown', ['duration', 200]);
/** Keeps an animation for Advanced mode only (undefined = no animation). */
export const adv = (anim) => (advanced ? anim : undefined);
export const fadeOut = () => build('FadeOut', ['duration', 160]);
/** A calendar month sliding in from the side it lies on (dir 1 = a later month; flips in RTL). */
export const monthIn = (dir = 1, rtl = false) => build((dir > 0) !== rtl ? 'FadeInRight' : 'FadeInLeft', ['duration', 260]);
/** Smooth re-layout when list items appear / disappear / move (a plain timed move in advanced mode, no spring). */
export const listLayout = () => {
  if (reduced) return undefined;
  const base = R.LinearTransition || R.Layout;
  if (!base) return undefined;
  if (advanced) {
    try {
      return base.duration(280);
    } catch {
      return base;
    }
  }
  return base;
};

// ---- Advanced animations only (each returns undefined when they are off, so callers can pass it straight through) ----
const easeOut = () => (R.Easing && R.Easing.out && R.Easing.cubic ? R.Easing.out(R.Easing.cubic) : undefined);
const softTiming = (to, duration) => {
  const e = easeOut();
  return R.withTiming(to, e ? { duration, easing: e } : { duration });
};
const withEase = (name, duration, delay = 0) => {
  const e = easeOut();
  return e ? build(name, ['delay', delay], ['duration', duration], ['easing', e]) : build(name, ['delay', delay], ['duration', duration]);
};
/** A screen coming in AFTER the old one has faded out: slides a little from the side it is "ahead" (dir 1 = forward, -1 = back; flips in RTL) while fading in. */
export const screenIn = (dir = 1, rtl = false) => (advanced ? withEase((dir > 0) !== rtl ? 'FadeInRight' : 'FadeInLeft', 340, 170) : undefined);
/** The screen going away: a quick fade (it overlaps with the new one). */
export const screenOut = () => (advanced ? build('FadeOut', ['duration', 150]) : undefined);
/** A popup card rising into place. */
export const popIn = () => (advanced ? withEase('FadeInDown', 320) : undefined);
/** Content of a page / sheet rising in, one piece after another. */
export const rise = (delay = 0) => (advanced ? withEase('FadeInDown', 420, delay) : undefined);
/** Layout animation for lists, advanced mode only. */
export const advancedLayout = () => (advanced ? listLayout() : undefined);
/** Stagger helper: later items wait a little longer, capped so long lists stay snappy. */
export const stagger = (index, step = 45, max = 8) => Math.min(index, max) * step;

/** A Pressable that gently shrinks while pressed. Drop-in replacement. */
const AnimatedPressable = Animated.createAnimatedComponent ? Animated.createAnimatedComponent(Pressable) : Pressable;

// Style keys that position/size the component inside its parent. When an
// entering/layout animation is requested these go on a wrapper view: reanimated
// must not share a component with the press-scale `transform`.
const OUTER_KEYS = new Set([
  'position', 'top', 'bottom', 'left', 'right', 'start', 'end', 'zIndex',
  'margin', 'marginTop', 'marginBottom', 'marginLeft', 'marginRight', 'marginHorizontal', 'marginVertical',
  'flex', 'flexGrow', 'flexShrink', 'flexBasis', 'alignSelf',
  'width', 'height', 'minWidth', 'maxWidth', 'minHeight', 'maxHeight',
]);

export function PressableScale({ style, onPressIn, onPressOut, scaleTo = 0.965, entering, exiting, layout, ...props }) {
  const scale = R.useSharedValue(1);
  const animated = R.useAnimatedStyle(() => ({ transform: [{ scale: scale.value }] }));
  const pressable = (innerStyle) => (
    <AnimatedPressable
      {...props}
      onPressIn={(e) => {
        if (!reduced) {
          scale.value = softTiming(scaleTo, 110); // plain timing: no spring, no bounce
        }
        onPressIn?.(e);
      }}
      onPressOut={(e) => {
        if (!reduced) {
          scale.value = softTiming(1, 170);
        }
        onPressOut?.(e);
      }}
      style={[innerStyle, animated]}
    />
  );
  if (!entering && !exiting && !layout) return pressable(style);

  const flat = StyleSheet.flatten(style) || {};
  const outer = {};
  const inner = {};
  for (const [k, v] of Object.entries(flat)) (OUTER_KEYS.has(k) ? outer : inner)[k] = v;
  // The pressable fills the wrapper along any axis the wrapper sizes explicitly.
  if (outer.width !== undefined) inner.width = '100%';
  if (outer.height !== undefined) inner.height = '100%';
  if (outer.flex !== undefined) inner.flex = 1;
  return (
    <Animated.View entering={entering} exiting={exiting} layout={layout} style={outer}>
      {pressable(inner)}
    </Animated.View>
  );
}

/** Wrapper that "pops" when `active` becomes true (e.g. a selected mood face). */
export function Pop({ active, children, style }) {
  const scale = R.useSharedValue(1);
  useEffect(() => {
    if (reduced) return;
    if (active) scale.value = R.withSequence(softTiming(1.1, 130), softTiming(1, 190));
    else scale.value = softTiming(1, 120);
  }, [active, scale]);
  const animated = R.useAnimatedStyle(() => ({ transform: [{ scale: scale.value }] }));
  return <Animated.View style={[style, animated]}>{children}</Animated.View>;
}

/** A horizontal bar whose fill grows from 0 to `fraction` (0..1) of the track. */
export function GrowBar({ fraction, trackWidth, height = 8, color, rtl, delay = 0 }) {
  const progress = R.useSharedValue(reduced ? 1 : 0);
  useEffect(() => {
    progress.value = reduced ? 1 : R.withDelay ? R.withDelay(delay, R.withTiming(1, { duration: 700 })) : R.withTiming(1, { duration: 700 });
  }, [fraction, delay, progress]);
  const animated = R.useAnimatedStyle(() => ({ width: Math.max(0, trackWidth * fraction * progress.value) }));
  return (
    <Animated.View
      style={[{ height, borderRadius: height / 2, backgroundColor: color, alignSelf: rtl ? 'flex-end' : 'flex-start' }, animated]}
    />
  );
}
