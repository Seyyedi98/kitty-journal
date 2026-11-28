import React, { useEffect, useMemo, useState } from 'react';
import MoodFace from '../components/MoodFace';
import MoodYear from '../components/MoodYear';
import { StyleSheet, View } from 'react-native';
import { Check, Crown } from 'lucide-react-native';
import { ScrollView, Text } from '../ui';
import { Animated, fadeInDown, isAdvancedMotion, rise } from '../motion';
import { Button, Card, Note, Segmented } from '../components/common';
import { usePremium } from '../premium';
import { MOODS } from '../theme';
import { EMOTIONS } from '../utils/emotions';
import { RANGE_PRESETS, computeInsights, rangeFor } from '../utils/insights';
import { calendarDateKey, formatDateKey, weekStartFor } from '../calendar';
import { fmt } from '../i18n';
import { mergeDayMoods } from '../utils/wrapped';
import CatImage from '../components/CatImage';
import { CompareCard, FactorsCard, PlacesCard, RhythmCard, ShareStatsCard } from '../components/InsightsPlus';
import { avgMood, comparePeriods, hourSlots, moodFactors, topPlaces, wordFigures, writingRuns } from '../utils/insightsPlus';
import { insightsFixes, insightsPlusText } from '../i18n/insightsPlus';

const INSIGHTS_CAT = require('../../assets/images/analytics-cat.webp');

const CHART_H = 84;

/** Vertical bars. items: [{ label, value }]; value null = nothing recorded (drawn as a faint dot). */
function Bars({ items, max, c, rtl, color, format }) {
  const top = Math.max(1, max);
  return (
    <View style={[s.bars, rtl && s.rowReverse]}>
      {items.map((it, i) => (
        <View key={i} style={s.barCol} accessible accessibilityLabel={`${it.label}: ${it.value == null ? '–' : format(it.value)}`}>
          <Text style={{ color: c.muted, fontSize: 9, minHeight: 12 }}>{it.value ? format(it.value) : ''}</Text>
          <View style={[s.barTrack, { backgroundColor: c.accentSoft }]}>
            {it.value == null || it.value === 0 ? (
              <View style={[s.dot, { backgroundColor: c.line }]} />
            ) : (
              <View style={[s.bar, { height: `${Math.max(6, (it.value / top) * 100)}%`, backgroundColor: color }]} />
            )}
          </View>
          <Text style={{ color: c.muted, fontSize: 10 }} numberOfLines={1}>{it.label}</Text>
        </View>
      ))}
    </View>
  );
}

/** Horizontal share rows (mood distribution, tags, emotions). */
function Rows({ rows, c, rtl, color }) {
  const maxCount = Math.max(1, ...rows.map((r) => r.count));
  return rows.map((r) => (
    <View key={r.key} style={[s.row, rtl && s.rowReverse]} accessible accessibilityLabel={`${r.label}: ${r.countText}`}>
      {r.mood ? <MoodFace mood={r.mood} size={20} style={{ marginHorizontal: 1 }} /> : <Text style={s.face}>{r.face || ''}</Text>}
      <Text style={{ color: c.muted, fontSize: 11, width: 74, textAlign: rtl ? 'right' : 'left' }} numberOfLines={1}>{r.label}</Text>
      <View style={[s.track, { backgroundColor: c.accentSoft }, rtl && { transform: [{ scaleX: -1 }] }]}>
        <View style={{ width: `${(r.count / maxCount) * 100}%`, height: '100%', borderRadius: 6, backgroundColor: color }} />
      </View>
      <Text style={{ color: c.ink, fontSize: 11, minWidth: 30, textAlign: 'center' }}>{r.countText}</Text>
    </View>
  ));
}

export default function InsightsScreen({ t: tBase, c, rtl, language, calendar, today, entries, dailyMoods, premium = true }) {
  const { openPremium } = usePremium();
  // The page is built card by card so it opens at once: the title and the numbers first, then one more card every moment.
  // Each card fades in on its own (rising, when advanced animations are on).
  const [stage, setStage] = useState(0);
  useEffect(() => {
    // (InteractionManager no longer exists in React Native 0.88, so plain timers are used)
    let n = 0;
    const id = setInterval(() => {
      n += 1;
      setStage(n);
      if (n >= 24) clearInterval(id);
    }, 90);
    return () => clearInterval(id);
  }, []);
  // the extra statistics bring their own texts (keys start with "ip")
  const t = useMemo(() => ({ ...(insightsPlusText[language] || insightsPlusText.en), ...tBase, ...(insightsFixes[language] || {}) }), [tBase, language]);
  const [preset, setPreset] = useState('30d');
  const localeTag = language === 'fa' ? 'fa-IR' : language === 'tr' ? 'tr-TR' : 'en-US';
  const num = useMemo(() => {
    const f = new Intl.NumberFormat(localeTag);
    return (v) => f.format(v);
  }, [localeTag]);
  const align = rtl ? 'right' : 'left';

  // One mood per day: the Home "How are you feeling today?" choice wins; otherwise the mood picked in that
  // day's most recently edited entry is used. A day with no mood is missing data, never "neutral".
  const dayMoods = useMemo(() => mergeDayMoods(entries, dailyMoods), [entries, dailyMoods]);

  // Free: always the last 30 days, simple numbers and the mood summary.
  const shownPreset = premium ? preset : '30d';
  const range = useMemo(() => rangeFor(shownPreset, today), [shownPreset, today]);
  const data = useMemo(
    () => computeInsights({ entries, dailyMoods: dayMoods, range, today, calendar, weekStart: weekStartFor(language) }),
    [entries, dayMoods, range, today, calendar, language],
  );
  const { totals } = data;

  const weekdayName = (day) =>
    new Intl.DateTimeFormat(localeTag, { weekday: 'short', timeZone: 'UTC' }).format(new Date(Date.UTC(2023, 0, 1 + day)));
  const monthName = (m) =>
    formatDateKey(calendarDateKey(m.year, m.month, 1, calendar), language, calendar, { month: 'short' });

  const moodRows = data.mood.counts.map((m) => ({
    key: m.key,
    mood: m.key,
    label: t[m.key],
    count: m.count,
    countText: num(m.count),
  }));
  const weekMax = Math.max(1, ...data.weekdays.map((w) => w.count));
  const monthMax = Math.max(1, ...data.monthly.map((m) => m.count));
  const weeklyHasData = data.weeklyMood.some((w) => w.avg != null);
  const weekdayLong = (day) =>
    new Intl.DateTimeFormat(localeTag, { weekday: 'long', timeZone: 'UTC' }).format(new Date(Date.UTC(2023, 0, 1 + day)));

  // Extra figures. The runs and the average mood are free; the rest is Premium.
  const plus = useMemo(() => {
    const runs = writingRuns(entries, range, today);
    const mood = avgMood(dayMoods, range.from, range.to);
    if (!premium || stage < 1) return { runs, mood };
    return {
      runs,
      mood,
      cmp: comparePeriods({ entries, dayMoods, range, rangeDays: data.totals.rangeDays }),
      factors: moodFactors({ entries, dayMoods, range }),
      hours: hourSlots(entries, range),
      words: wordFigures(entries, range),
      places: topPlaces({ entries, dayMoods, range }),
    };
  }, [entries, dayMoods, range, today, premium, data.totals.rangeDays, stage >= 1]);
  const avgText = plus.mood.avg == null ? '–' : num(Math.round(plus.mood.avg * 10) / 10);
  const extraTiles = [
    [avgText, t.ipTileAvgMood],
    [num(plus.runs.longest), t.ipTileLongestRun],
    [num(plus.runs.current), t.ipTileCurrentRun],
  ];
  const rangeLabel = t[shownPreset === 'all' ? 'rangeAll' : `range${shownPreset}`];

  const summary = [
    [num(totals.entries), t.entries],
    [fmt(t.writingDaysOf, { a: num(totals.writingDays), b: num(totals.rangeDays) }), t.writingDays],
    [num(entries.length), t.ipTileAll],
  ];

  const emotionRows = data.topEmotions.map((x) => ({
    key: x.key,
    face: EMOTIONS.find((e) => e.key === x.key)?.face,
    label: t[`emotion_${x.key}`] || x.key,
    count: x.count,
    countText: fmt(t.timesCount, { n: num(x.count) }),
  }));

  // The cards under the numbers, in order. Each one is shown as its turn comes (see `stage`).
  const cards = [];
  const add = (key, node) => { if (node) cards.push([key, node]); };
  add('cmp', premium && plus.cmp ? <CompareCard t={t} c={c} rtl={rtl} num={num} language={language} calendar={calendar} cmp={plus.cmp} /> : null);
  add('moodYear', premium ? <MoodYear t={t} c={c} rtl={rtl} language={language} calendar={calendar} today={today} dayMoods={dayMoods} /> : null);
  add('moodDist', (
    <Card title={t.moodDistribution} c={c} rtl={rtl}>
      {data.mood.recordedDays === 0 ? (
        <Text style={{ color: c.muted, fontSize: 12, textAlign: align }}>{t.noMoodData}</Text>
      ) : (
        <>
          <Rows rows={moodRows} c={c} rtl={rtl} color={c.accent} />
          <Text style={{ color: c.muted, fontSize: 11, textAlign: align }}>
            {fmt(t.daysRecorded, { a: num(data.mood.recordedDays), b: num(data.mood.rangeDays) })}
          </Text>
        </>
      )}
    </Card>
  ));
  add('weekly', premium && weeklyHasData ? (
    <Card title={t.weeklyMood} c={c} rtl={rtl}>
      <Bars
        items={data.weeklyMood.map((w, i) => ({ label: i === 0 || i === data.weeklyMood.length - 1 ? formatDateKey(w.start, language, calendar, { month: 'short', day: 'numeric' }) : '', value: w.avg }))}
        max={5}
        c={c}
        rtl={rtl}
        color={c.sageDark}
        format={(v) => num(Math.round(v * 10) / 10)}
      />
      <Text style={{ color: c.muted, fontSize: 11, textAlign: align }}>{t.moodScaleHint}</Text>
    </Card>
  ) : null);
  add('factors', premium && plus.factors ? <FactorsCard t={t} c={c} rtl={rtl} num={num} factors={plus.factors} weekdayLong={weekdayLong} /> : null);
  add('monthly', premium ? (
    <Card title={t.monthlyActivity} c={c} rtl={rtl}>
      <Bars items={data.monthly.map((m) => ({ label: monthName(m), value: m.count }))} max={monthMax} c={c} rtl={rtl} color={c.accent} format={num} />
    </Card>
  ) : null);
  add('weekdays', premium ? (
    <Card title={t.activeWeekdays} c={c} rtl={rtl}>
      {totals.entries === 0 ? (
        <Text style={{ color: c.muted, fontSize: 12, textAlign: align }}>{t.noData}</Text>
      ) : (
        <Bars items={data.weekdays.map((w) => ({ label: weekdayName(w.day), value: w.count }))} max={weekMax} c={c} rtl={rtl} color={c.accent} format={num} />
      )}
    </Card>
  ) : null);
  add('rhythm', premium && plus.hours ? <RhythmCard t={t} c={c} rtl={rtl} num={num} hours={plus.hours} runs={plus.runs} words={plus.words} /> : null);
  add('tags', premium && data.topTags.length ? (
    <Card title={t.topTags} c={c} rtl={rtl}>
      <Rows rows={data.topTags.map((x) => ({ key: x.name, label: `#${x.name}`, count: x.count, countText: fmt(t.timesCount, { n: num(x.count) }) }))} c={c} rtl={rtl} color={c.accent} />
    </Card>
  ) : null);
  add('emotions', premium && data.topEmotions.length ? (
    <Card title={t.topEmotions} c={c} rtl={rtl}>
      <Rows rows={emotionRows} c={c} rtl={rtl} color={c.accent} />
      {data.topEmotions.some((x) => x.avgIntensity != null) ? (
        <Text style={{ color: c.muted, fontSize: 11, textAlign: align }}>
          {data.topEmotions.filter((x) => x.avgIntensity != null).map((x) => `${t[`emotion_${x.key}`] || x.key}: ${fmt(t.averageStrength, { n: num(x.avgIntensity) })}`).join(' · ')}
        </Text>
      ) : null}
    </Card>
  ) : null);
  add('places', premium && plus.places ? <PlacesCard t={t} c={c} rtl={rtl} num={num} places={plus.places} /> : null);
  add('share', premium ? (
    <ShareStatsCard
      t={t}
      c={c}
      rtl={rtl}
      num={num}
      today={today}
      rangeLabel={rangeLabel}
      totals={totals}
      moodCounts={data.mood.counts}
      avg={plus.mood.avg}
      longestRun={plus.runs.longest}
      topTag={data.topTags[0] ? data.topTags[0].name : null}
      topPlace={plus.places && plus.places[0] ? plus.places[0].name : null}
    />
  ) : null);
  add('lock', !premium ? (
    <View style={[s.plus, { backgroundColor: c.accentSoft, borderColor: c.line }]}>
      <View style={[s.plusBadge, { backgroundColor: c.accent }]}>
        <Crown size={22} color="#FFFFFF" />
      </View>
      <Text style={{ color: c.ink, fontSize: 18, fontWeight: '800', textAlign: 'center' }}>{t.insightsLockedTitle}</Text>
      <Text style={{ color: c.muted, fontSize: 13, lineHeight: 20, textAlign: 'center' }}>{t.insightsLockedBody}</Text>
      <View style={{ alignSelf: 'stretch', gap: 9 }}>
        {[t.moodYear, t.ipPtCompare, t.ipPtFactors, t.ipPtRhythm, t.ipPtPlaces, t.ipPtShare].map((p, i) => (
          <View key={i} style={[s.plusRow, rtl && s.rowReverse]}>
            <Check size={16} color={c.sageDark} />
            <Text style={{ color: c.ink, fontSize: 13, flex: 1, textAlign: align }}>{p}</Text>
          </View>
        ))}
      </View>
      <Button label={t.premiumSee} onPress={openPremium} c={c} rtl={rtl} variant="primary" style={{ alignSelf: 'stretch' }} />
    </View>
  ) : null);
  add('note', <Note c={c} rtl={rtl}>{t.insightsNote}</Note>);

  return (
    <ScrollView contentContainerStyle={s.page}>
      <View style={[s.titleRow, rtl && s.rowReverse]}>
        <Text style={[s.title, { color: c.ink, textAlign: align, flex: 1 }]}>{t.insights}</Text>
        <CatImage source={INSIGHTS_CAT} width={130} />
      </View>

      {premium ? <Segmented
        c={c}
        rtl={rtl}
        value={preset}
        onChange={setPreset}
        options={RANGE_PRESETS.map((p) => ({ value: p, label: t[p === 'all' ? 'rangeAll' : `range${p}`] }))}
      /> : <Text style={{ color: c.muted, fontSize: 12, textAlign: align }}>{t.insightsFreeNote}</Text>}

      {totals.entries === 0 && entries.length === 0 ? <Note c={c} rtl={rtl}>{t.insightsEmpty}</Note> : null}

      {/* 1. The numbers: six tiles in two tidy rows */}
      {[[...summary, ...extraTiles].slice(0, 3), [...summary, ...extraTiles].slice(3)].map((row, r) => (
        <View key={r} style={[s.grid, rtl && s.rowReverse]}>
          {row.map(([value, label], i) => (
            <View key={i} style={[s.stat, { backgroundColor: c.card, borderColor: c.line }]}>
              <Text numberOfLines={1} adjustsFontSizeToFit style={[s.statNumber, { color: c.sageDark }]}>{value}</Text>
              <Text numberOfLines={2} style={[s.statLabel, { color: c.muted }]}>{label}</Text>
            </View>
          ))}
        </View>
      ))}

      {cards.slice(0, Math.max(0, stage)).map(([key, node], i) => (
        <Animated.View key={key} entering={isAdvancedMotion() ? rise(0) : fadeInDown(0, 320)}>
          {node}
        </Animated.View>
      ))}
    </ScrollView>
  );
}

const s = StyleSheet.create({
  region: { gap: 14 },
  plus: { borderWidth: 1, borderRadius: 22, padding: 22, gap: 14, alignItems: 'center' },
  plusBadge: { width: 48, height: 48, borderRadius: 24, alignItems: 'center', justifyContent: 'center' },
  plusRow: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  page: { paddingTop: 25, paddingBottom: 22, gap: 14 },
  eyebrow: { fontSize: 11, fontWeight: '700', letterSpacing: 1.4, textTransform: 'uppercase' },
  title: { fontSize: 28, fontWeight: '600' },
  titleRow: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  grid: { flexDirection: 'row', gap: 10 },
  rowReverse: { flexDirection: 'row-reverse' },
  stat: { flex: 1, minHeight: 74, borderWidth: 1, borderRadius: 18, paddingVertical: 12, paddingHorizontal: 8, alignItems: 'center', justifyContent: 'center', gap: 4 },
  statNumber: { fontSize: 18, fontWeight: '700', textAlign: 'center', maxWidth: '100%' },
  statLabel: { fontSize: 10, textAlign: 'center' },
  bars: { flexDirection: 'row', gap: 6, alignItems: 'flex-end' },
  barCol: { flex: 1, alignItems: 'center', gap: 4 },
  barTrack: { width: '100%', height: CHART_H, borderRadius: 8, justifyContent: 'flex-end', alignItems: 'center', overflow: 'hidden' },
  bar: { width: '100%', borderRadius: 8 },
  dot: { width: 6, height: 6, borderRadius: 3, marginBottom: 4 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 8, minHeight: 26 },
  face: { fontSize: 15, width: 22, textAlign: 'center' },
  track: { flex: 1, height: 12, borderRadius: 6, overflow: 'hidden' },
});
