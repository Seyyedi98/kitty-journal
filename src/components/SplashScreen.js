import React, { useEffect } from 'react';
import { Image, StyleSheet, View } from 'react-native';
import { Text } from '../ui';
import { StatusBar as ExpoStatusBar } from 'expo-status-bar';
import Animated, { useAnimatedStyle, useSharedValue, withDelay, withRepeat, withSequence, withTiming } from 'react-native-reanimated';

// The loading picture's paper colour: the picture fades into it, so it has no visible edge.
export const SPLASH_BG = '#F4E6C8';
const SPLASH_CAT = require('../../assets/images/splash-cat.jpg');

function Dot({ index }) {
  const o = useSharedValue(0.25);
  useEffect(() => {
    o.value = withDelay(index * 180, withRepeat(withSequence(withTiming(1, { duration: 420 }), withTiming(0.25, { duration: 420 })), -1, false));
  }, [o, index]);
  const style = useAnimatedStyle(() => ({ opacity: o.value }));
  return <Animated.View style={[s.dot, style]} />;
}

/**
 * Shown while the app opens (database, settings, lock). Fixed colours: it looks the same in every theme.
 * name / tagline come in the user's language; letter spacing is never used for Persian (it breaks the joined letters).
 */
export default function SplashScreen({ label = '', name = 'Miora', tagline = '', fa = false, showText = true }) {
  return (
    <View style={s.root} accessibilityRole="progressbar" accessibilityLabel={label || 'Loading'}>
      <ExpoStatusBar style="dark" backgroundColor={SPLASH_BG} translucent={false} />
      <Image source={SPLASH_CAT} style={s.cat} resizeMode="contain" accessibilityIgnoresInvertColors />
      <View style={[s.textBox, { opacity: showText ? 1 : 0 }]}>
        <Text style={[s.name, fa ? s.nameFa : s.nameLatin]}>{name}</Text>
        <View style={s.bar} />
        {tagline ? <Text style={[s.tagline, fa ? s.taglineFa : s.taglineLatin]}>{tagline}</Text> : null}
      </View>
      <View style={s.dots}>
        <Dot index={0} />
        <Dot index={1} />
        <Dot index={2} />
      </View>
    </View>
  );
}

const s = StyleSheet.create({
  root: { flex: 1, backgroundColor: SPLASH_BG, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 24 },
  cat: { width: '78%', maxWidth: 360, aspectRatio: 1 },
  textBox: { alignItems: 'center', marginTop: 2, gap: 8 },
  name: { color: '#6B3A1A', fontWeight: '800' },
  nameLatin: { fontSize: 38, letterSpacing: 2 },
  nameFa: { fontSize: 40, lineHeight: 58 },
  bar: { width: 38, height: 3, borderRadius: 2, backgroundColor: '#C98B3C' },
  tagline: { color: '#9A7448', textAlign: 'center', maxWidth: 300 },
  taglineLatin: { fontSize: 14, lineHeight: 21, letterSpacing: 0.3 },
  taglineFa: { fontSize: 14, lineHeight: 24 },
  dots: { flexDirection: 'row', gap: 8, marginTop: 18, height: 10, alignItems: 'center' },
  dot: { width: 8, height: 8, borderRadius: 4, backgroundColor: '#B07A3A' },
});
