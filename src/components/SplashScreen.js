import React, { useEffect } from 'react';
import { Image, StyleSheet, Text, View } from 'react-native';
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

/** Shown while the app opens (database, settings, lock). Fixed colours: it looks the same in every theme. */
export default function SplashScreen({ label = '' }) {
  return (
    <View style={s.root} accessibilityRole="progressbar" accessibilityLabel={label || 'Loading'}>
      <ExpoStatusBar style="dark" backgroundColor={SPLASH_BG} translucent={false} />
      <Image source={SPLASH_CAT} style={s.cat} resizeMode="contain" accessibilityIgnoresInvertColors />
      <Text style={s.name}>Kitty Journal</Text>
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
  cat: { width: '88%', maxWidth: 420, aspectRatio: 1 },
  name: { color: '#5B4630', fontSize: 24, fontWeight: '700', letterSpacing: 0.5, marginTop: 4 },
  dots: { flexDirection: 'row', gap: 8, marginTop: 18, height: 10, alignItems: 'center' },
  dot: { width: 8, height: 8, borderRadius: 4, backgroundColor: '#B07A3A' },
});
