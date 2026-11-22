import React, { useState } from "react";
import {
  Image,
  Pressable,
  StyleSheet,
  View,
  useWindowDimensions,
} from "react-native";
import { Animated, adv, fadeIn } from "../motion";
import {
  Crown,
  Image as ImageIcon,
  Map as MapIcon,
  Sparkles,
} from "lucide-react-native";
import { ScrollView, Text } from "../ui";
import { Button } from "./common";
import MoodFace from "./MoodFace";
import { TEASER_CATS } from "../../assets/images/teaserImages";
import { usePremium } from "../premium";

const TINTS = [
  "#F6DCD3",
  "#F5E6C9",
  "#DCE9D8",
  "#D9E4F2",
  "#E6DCF0",
  "#F4D9E3",
];

const cat = (i) => ({ uri: TEASER_CATS[i % TEASER_CATS.length] });

/** Photo wall made of little cat "photos", sized like the real Memories grid so nothing is left over. */
function WallPreview() {
  const { width } = useWindowDimensions();
  const cols = width >= 900 ? 6 : width >= 600 ? 5 : 3;
  const usable =
    Math.min(width, 1060) - (width >= 600 ? 88 : 0) - (width >= 600 ? 60 : 38);
  const size = Math.floor((usable - 6 * (cols - 1)) / cols);
  return (
    <View style={s.wall}>
      {Array.from({ length: cols * 3 }).map((_, i) => (
        <View
          key={i}
          style={[
            s.tile,
            {
              width: size,
              height: size,
              backgroundColor: TINTS[i % TINTS.length],
            },
          ]}
        >
          <Image
            source={cat(i)}
            style={{ width: size, height: size }}
            resizeMode="cover"
          />
        </View>
      ))}
    </View>
  );
}

const MAP_IMAGE = require("../../assets/images/teaser-map.jpg");

/** A painted map with cat pins (a picture, so it looks the same everywhere). */
function MapPreview() {
  return (
    <View style={s.map}>
      <Image source={MAP_IMAGE} style={{ width: "100%", height: "100%" }} resizeMode="cover" />
    </View>
  );
}

/** A mock "Wrapped" poster: big year, mood faces, a mini year-in-pixels and three stat tiles. Numbers only, so it needs no translation. */
const PIX = ["#7A8FB8", "#E2A06C", "#E9D27B", "#9CCB8F", "#4DA36A"];
const PIX_ROWS = Array.from({ length: 7 }, (_, r) =>
  Array.from({ length: 20 }, (_, k) => PIX[(r * 2 + k * 3 + (k % 4) * (r % 3)) % 5]),
);
function WrappedPreview({ c, rtl }) {
  const ink = c.onAccent || "#FFFFFF";
  const year = new Date().getFullYear();
  return (
    <View style={[s.poster, { backgroundColor: c.accent }]}>
      <View style={[s.faces, rtl && s.rowReverse]}>
        {["veryLow", "low", "okay", "good", "great"].map((m) => (
          <View key={m} style={s.face}>
            <MoodFace mood={m} size={26} />
          </View>
        ))}
      </View>
      <Text style={{ color: ink, fontSize: 56, fontWeight: "800", letterSpacing: 2, lineHeight: 64 }}>{year}</Text>
      <View style={{ gap: 2, alignItems: "center" }}>
        {PIX_ROWS.map((row, r) => (
          <View key={r} style={{ flexDirection: "row", gap: 2 }}>
            {row.map((col, k) => (
              <View key={k} style={{ width: 11, height: 11, borderRadius: 2.5, backgroundColor: col }} />
            ))}
          </View>
        ))}
      </View>
      <View style={[s.statRow, rtl && s.rowReverse]}>
        {["128", "21", "9"].map((n, i) => (
          <View key={n} style={[s.stat, { backgroundColor: "rgba(255,255,255,0.18)" }]}>
            <Text style={{ color: ink, fontSize: 24, fontWeight: "800" }}>{n}</Text>
            <View style={{ width: "55%", height: 6, borderRadius: 3, backgroundColor: "rgba(255,255,255,0.45)" }} />
          </View>
        ))}
      </View>
    </View>
  );
}

/** Memories for free users: all three tabs are visible, each showing a preview and a way to Premium. */
export default function MemoriesTeaser({ t, c, rtl }) {
  const { openPremium } = usePremium();
  const [tab, setTab] = useState("photos");
  const tabs = [
    ["photos", t.memoriesImages, ImageIcon, t.memoriesTeasePhotos],
    ["map", t.memoriesMap, MapIcon, t.memoriesTeaseMap],
    ["wrapped", t.memoriesWrapped, Sparkles, t.memoriesTeaseWrapped],
  ];
  const body = tabs.find((x) => x[0] === tab)[3];
  return (
    <ScrollView contentContainerStyle={s.page}>
      <Text
        style={[s.title, { color: c.ink, textAlign: rtl ? "right" : "left" }]}
      >
        {t.memories}
      </Text>

      <View
        style={[
          s.tabs,
          { backgroundColor: c.card, borderColor: c.line },
          rtl && s.rowReverse,
        ]}
      >
        {tabs.map(([key, label, Icon]) => {
          const active = tab === key;
          return (
            <Pressable
              key={key}
              onPress={() => setTab(key)}
              accessibilityRole="tab"
              accessibilityState={{ selected: active }}
              style={[
                s.tab,
                active && { backgroundColor: c.sage },
                rtl && s.rowReverse,
              ]}
            >
              <Icon size={16} color={active ? c.sageDark : c.muted} />
              <Text
                style={{
                  color: active ? c.sageDark : c.muted,
                  fontWeight: active ? "700" : "500",
                  fontSize: 12,
                }}
              >
                {label}
              </Text>
            </Pressable>
          );
        })}
      </View>

      <View testID="premium-locked" style={{ gap: 16 }}>
        <View style={{ position: "relative" }}>
          <Animated.View key={tab} entering={adv(fadeIn(0, 260))}>
            {tab === "photos" ? (
              <WallPreview />
            ) : tab === "map" ? (
              <MapPreview />
            ) : (
              <WrappedPreview c={c} rtl={rtl} />
            )}
          </Animated.View>
          <View
            style={[
              s.badge,
              { backgroundColor: c.accent },
              rtl ? { left: 10 } : { right: 10 },
            ]}
          >
            <Crown size={12} color="#FFFFFF" />
            <Text style={{ color: "#FFFFFF", fontSize: 11, fontWeight: "800" }}>
              {t.premiumTag}
            </Text>
          </View>
        </View>
        <View style={[s.box, { backgroundColor: c.card, borderColor: c.line }]}>
          <Text
            style={{
              color: c.ink,
              fontSize: 17,
              fontWeight: "700",
              textAlign: "center",
            }}
          >
            {t.premiumFeature}
          </Text>
          <Text
            style={{
              color: c.muted,
              fontSize: 14,
              lineHeight: 22,
              textAlign: "center",
            }}
          >
            {body}
          </Text>
          <Text style={{ color: c.muted, fontSize: 12, textAlign: "center" }}>
            {t.memoriesLockedHint}
          </Text>
          <Button
            label={t.premiumSee}
            onPress={openPremium}
            c={c}
            rtl={rtl}
            variant="primary"
            style={{ alignSelf: "stretch" }}
          />
        </View>
      </View>
    </ScrollView>
  );
}

const s = StyleSheet.create({
  page: { paddingTop: 25, paddingBottom: 22, gap: 16 },
  eyebrow: {
    fontSize: 12,
    fontWeight: "700",
    letterSpacing: 1,
    textTransform: "uppercase",
  },
  title: { fontSize: 28, fontWeight: "600" },
  rowReverse: { flexDirection: "row-reverse" },
  tabs: {
    flexDirection: "row",
    alignItems: "center",
    gap: 5,
    borderWidth: 1,
    borderRadius: 13,
    padding: 5,
  },
  tab: {
    flex: 1,
    minHeight: 40,
    borderRadius: 9,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 7,
  },
  wall: { flexDirection: "row", flexWrap: "wrap", gap: 6 },
  tile: { borderRadius: 14, alignItems: "center", justifyContent: "center", overflow: "hidden" },
  map: {
    position: "relative",
    width: "100%",
    aspectRatio: 1,
    maxHeight: 460,
    borderRadius: 20,
    overflow: "hidden",
  },
  road: {
    position: "absolute",
    height: 10,
    backgroundColor: "rgba(255,255,255,0.7)",
    borderRadius: 5,
  },
  pin: {
    position: "absolute",
    width: 44,
    height: 44,
    borderRadius: 22,
    borderWidth: 2,
    alignItems: "center",
    justifyContent: "center",
  },
  poster: { borderRadius: 24, paddingVertical: 20, paddingHorizontal: 14, gap: 14, alignItems: "center", overflow: "hidden" },
  faces: { flexDirection: "row", gap: 8 },
  face: { width: 40, height: 40, borderRadius: 20, backgroundColor: "rgba(255,255,255,0.9)", alignItems: "center", justifyContent: "center" },
  statRow: { flexDirection: "row", gap: 8, alignSelf: "stretch" },
  stat: { flex: 1, borderRadius: 14, paddingVertical: 12, gap: 6, alignItems: "center" },
  bar: { height: 10, borderRadius: 5 },
  badge: {
    position: "absolute",
    top: 10,
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
    borderRadius: 12,
    paddingHorizontal: 9,
    paddingVertical: 4,
  },
  box: {
    borderWidth: 1,
    borderRadius: 22,
    padding: 22,
    gap: 12,
    alignItems: "center",
  },
});
