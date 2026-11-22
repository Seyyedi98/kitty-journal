import React, { useEffect, useRef, useState } from "react";
import Animated, {
  Easing,
  useAnimatedStyle,
  useSharedValue,
  withTiming,
} from "react-native-reanimated";
import { isReducedMotion } from "../motion";

const OUT_MS = 140; // the old page fades away first
const IN_MS = 260; // then the new page fades / slides in (its own items animate in as they appear)

/**
 * Advanced page transition, one step after another:
 *   1. the page that is showing fades out,
 *   2. the new page is put in place while nothing is visible (no flash of half-built layout),
 *   3. it fades in with a small slide, and the items on it run their own entrance animations.
 * `children` is always the content of `screenKey`; while the old page fades out the previous content is kept on screen.
 */
export default function ScreenTransition({ screenKey, dir = 1, rtl = false, children }) {
  const [shown, setShown] = useState({ key: screenKey, node: children });
  const latest = useRef({ key: screenKey, node: children });
  latest.current = { key: screenKey, node: children };
  const opacity = useSharedValue(1);
  const shift = useSharedValue(0);
  const timer = useRef(null);
  const doneTimer = useRef(null);
  const [busy, setBusy] = useState(false); // while the page is fading: draw it as one flat picture (stops dark boxes behind shadows on Android)
  const frame = useRef(null);
  const side = (dir > 0) !== rtl ? 1 : -1; // the side a "forward" page comes from

  useEffect(() => {
    clearTimeout(timer.current);
    clearTimeout(doneTimer.current);
    if (frame.current != null) cancelAnimationFrame(frame.current);
    if (isReducedMotion()) {
      opacity.value = 1;
      shift.value = 0;
      setShown(latest.current);
      return undefined;
    }
    if (shown.key === screenKey) {
      // same page (or we came back to it before it finished fading): make sure it is fully visible
      opacity.value = withTiming(1, { duration: 120 });
      shift.value = withTiming(0, { duration: 120 });
      doneTimer.current = setTimeout(() => setBusy(false), 160);
      return undefined;
    }
    setBusy(true);
    opacity.value = withTiming(0, { duration: OUT_MS, easing: Easing.in(Easing.quad) });
    shift.value = withTiming(-side * 10, { duration: OUT_MS, easing: Easing.in(Easing.quad) });
    timer.current = setTimeout(() => {
      shift.value = side * 22;
      setShown(latest.current); // new page appears (still invisible)
      frame.current = requestAnimationFrame(() => {
        frame.current = requestAnimationFrame(() => {
          opacity.value = withTiming(1, { duration: IN_MS, easing: Easing.out(Easing.cubic) });
          shift.value = withTiming(0, { duration: IN_MS + 60, easing: Easing.out(Easing.cubic) });
          doneTimer.current = setTimeout(() => setBusy(false), IN_MS + 140);
        });
      });
    }, OUT_MS + 10);
    return () => {
      clearTimeout(timer.current);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [screenKey]);
  useEffect(
    () => () => {
      clearTimeout(timer.current);
      if (frame.current != null) cancelAnimationFrame(frame.current);
    },
    [],
  );

  const style = useAnimatedStyle(() => ({
    opacity: opacity.value,
    transform: [{ translateX: shift.value }],
  }));
  // Same page: always the newest content. Mid-transition: the old page's last content.
  const node = shown.key === screenKey ? children : shown.node;
  return (
    <Animated.View renderToHardwareTextureAndroid={busy} style={[{ flex: 1 }, style]}>
      {node}
    </Animated.View>
  );
}
