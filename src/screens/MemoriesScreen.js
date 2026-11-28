import { Dialog } from '../platform/dialog';
import React, { useEffect, useMemo, useRef, useState } from 'react';
import { FlatList, Image, Linking, Pressable, StyleSheet, View, useWindowDimensions } from 'react-native';
import { ImageOff, Image as ImageIcon, Map as MapIcon, MapPin, Pencil, Sparkles } from 'lucide-react-native';
import { ScrollView, Text } from '../ui';
import { Animated, PressableScale, adv, fadeIn, fadeInDown, stagger, zoomIn, isAdvancedMotion } from '../motion';

// Remembers where the user was when they opened an entry from here, so Back lands on the same photo / place.
let RESUME = null;
import EmptyState from '../components/EmptyState';
import WrappedSection from '../components/WrappedSection';
import { Button, Card } from '../components/common';
import { usePremium } from '../premium';
import { mergeDayMoods } from '../utils/wrapped';
import PhotoViewer from '../components/PhotoViewer';
import PlacesMap from '../components/PlacesMap';
import RenamePlaceModal from '../components/RenamePlaceModal';
import { groupPlaces } from '../utils/mapPlaces';
import { listAllAttachments, listLocations, renameLocations } from '../db/repository';
import { attachmentUri } from '../services/photos';
import { deps } from '../platform/deps';
import { formatDateKey } from '../calendar';
import { geoUrl, numberFormatter, webMapUrl } from '../utils/format';
import { fmt } from '../i18n';

const fs = deps.fs;
const GAP = 4;
const MAP_IMAGE_LIMIT = 40; // markers that get a photo thumbnail
const MAX_THUMB_BYTES = 120 * 1024;
const ENTRIES_FIRST = 10; // entries shown under a place at first
const ENTRIES_STEP = 20; // and how many more each "show more" adds

function Cell({ photo, size, onPress, c, index }) {
  const [broken, setBroken] = useState(false);
  return (
    <PressableScale
      entering={index < 18 ? zoomIn(stagger(index, 30, 12)) : undefined}
      scaleTo={0.94}
      onPress={onPress}
      accessibilityRole="imagebutton"
      accessibilityLabel={photo.entry_title || photo.journal_date}
      style={{ width: size, height: size, borderRadius: 10, overflow: 'hidden', backgroundColor: c.lavender, alignItems: 'center', justifyContent: 'center' }}
    >
      {broken ? (
        <ImageOff size={20} color={c.muted} />
      ) : (
        <Image
          source={{ uri: attachmentUri(fs, photo.thumb_name || photo.file_name) }}
          style={{ width: size, height: size }}
          onError={() => setBroken(true)}
          accessibilityIgnoresInvertColors
        />
      )}
    </PressableScale>
  );
}

/** Memories: a photo grid, a map of places and the Wrapped review, built only from what the user saved. */
export default function MemoriesScreen({ db, t, c, rtl, language, calendar, refreshKey, onOpenEntry, previewOpen = false, onChanged, insets, entries = [], dailyMoods = {}, today, runExternal = (fn) => fn() }) {
  const { width } = useWindowDimensions();
  const { premium, openPremium } = usePremium();
  const dayMoods = useMemo(() => mergeDayMoods(entries, dailyMoods), [entries, dailyMoods]);
  const pending = useRef(RESUME && Date.now() - RESUME.at < 900000 ? RESUME : null);
  const [tab, setTab] = useState(pending.current ? pending.current.tab : 'photos');
  const [group, setGroup] = useState(pending.current ? pending.current.group : 'all'); // all | year | month
  const [photos, setPhotos] = useState(null);
  const [places, setPlaces] = useState(null);
  const [viewer, setViewer] = useState(null);
  const [selectedKey, setSelectedKey] = useState(pending.current ? pending.current.selectedKey : null);
  const [mapImages, setMapImages] = useState({});
  const [mapOffline, setMapOffline] = useState(false);
  const [naming, setNaming] = useState(null); // { ids, name, subtitle }
  const [reload, setReload] = useState(0);
  const [notice, setNotice] = useState('');
  const num = useMemo(() => numberFormatter(language), [language]);

  // Open an entry and remember the spot (tab, filter, place, photo) to come back to.
  const previewOpenRef = useRef(previewOpen);
  previewOpenRef.current = previewOpen;
  const openFrom = (entryId, viewerIndex) => {
    const snap = { tab, group, selectedKey, viewer: viewerIndex, at: Date.now() };
    RESUME = snap;
    pending.current = snap;
    setViewer(null);
    onOpenEntry(entryId);
    // The entry may refuse to open (a locked capsule): then put the photo back.
    setTimeout(() => {
      if (!previewOpenRef.current && pending.current === snap) {
        pending.current = null;
        RESUME = null;
        if (snap.viewer != null && snap.viewer >= 0) setViewer(snap.viewer);
      }
    }, 700);
  };
  // Back from the entry: reopen the photo that was showing.
  useEffect(() => {
    const snap = pending.current;
    if (previewOpen || !snap) return undefined;
    if (!photos) return undefined; // wait for the photos to load
    const timer = setTimeout(() => {
      pending.current = null;
      RESUME = null;
      if (snap.viewer != null && snap.viewer >= 0 && snap.viewer < ordered.length) setViewer(snap.viewer);
    }, 250);
    return () => clearTimeout(timer);
  }, [previewOpen, photos]); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    let cancelled = false;
    Promise.all([listAllAttachments(db), listLocations(db)])
      .then(([p, l]) => {
        if (cancelled) return;
        setPhotos(p);
        setPlaces(l);
      })
      .catch(() => {
        if (!cancelled) {
          setPhotos([]);
          setPlaces([]);
        }
      });
    return () => {
      cancelled = true;
    };
  }, [db, refreshKey, reload]);

  const { groups, withoutCoords } = useMemo(() => groupPlaces(places || []), [places]);
  const firstPhotoByEntry = useMemo(() => {
    const m = new Map();
    for (const p of photos || []) if (!m.has(p.entry_id)) m.set(p.entry_id, p);
    return m;
  }, [photos]);
  const [mapShown, setMapShown] = useState(ENTRIES_FIRST);
  useEffect(() => { setMapShown(ENTRIES_FIRST); }, [selectedKey]);
  const selected = groups.find((g) => g.key === selectedKey) || null;

  // Small photo thumbnails for the map markers (read once, as base64 for the WebView).
  useEffect(() => {
    if (tab !== 'map' || !groups.length || photos === null) return undefined;
    let cancelled = false;
    (async () => {
      const out = {};
      for (const g of groups.slice(0, MAP_IMAGE_LIMIT)) {
        const withPhoto = g.entries.map((e) => firstPhotoByEntry.get(e.entry_id)).find(Boolean);
        if (!withPhoto) continue;
        try {
          const uri = attachmentUri(fs, withPhoto.thumb_name || withPhoto.file_name);
          const size = await fs.size(uri);
          if (!size || size > MAX_THUMB_BYTES) continue;
          out[g.key] = `data:image/jpeg;base64,${await fs.readBase64(uri)}`;
        } catch {
          /* no photo marker for this place; a pin is drawn instead */
        }
      }
      if (!cancelled) setMapImages(out);
    })();
    return () => {
      cancelled = true;
    };
  }, [tab, groups, photos, firstPhotoByEntry]);

  const cols = width >= 900 ? 6 : width >= 600 ? 5 : 3;
  const usable = Math.min(width, 1060) - (width >= 600 ? 88 : 0) - (width >= 600 ? 60 : 38);
  const size = Math.floor((usable - GAP * (cols - 1)) / cols);

  const dateText = (key) => formatDateKey(key, language, calendar, { dateStyle: 'medium' });

  const openMaps = async (place) => {
    if (place.latitude == null || place.longitude == null) return;
    const label = place.name || place.address || '';
    try {
      const primary = geoUrl(place.latitude, place.longitude, label);
      await runExternal(async () => {
        if (await Linking.canOpenURL(primary)) await Linking.openURL(primary);
        else await Linking.openURL(webMapUrl(place.latitude, place.longitude));
      });
    } catch {
      Dialog.alert(t.openInMaps, t.mapsUnavailable);
    }
  };

  const saveName = async (name) => {
    if (!naming) return;
    try {
      await renameLocations(db, naming.ids, name);
      setNaming(null);
      setNotice(t.placeRenamed);
      setReload((n) => n + 1);
      onChanged?.();
    } catch {
      Dialog.alert(t.somethingWrong, t.saveFailedHint);
    }
  };
  const startNaming = (ids, name, subtitle) => setNaming({ ids, name: name || '', subtitle: subtitle || '' });

  /** The one clear control for naming: loud when the place has no name, quiet otherwise. */
  const nameButton = (ids, name, subtitle) => (
    <Pressable
      onPress={() => startNaming(ids, name, subtitle)}
      accessibilityRole="button"
      accessibilityLabel={name ? t.editPlaceName : t.namePlace}
      style={[
        s.pill,
        rtl && s.rowReverse,
        name
          ? { borderColor: c.line, flexDirection: rtl ? 'row-reverse' : 'row', gap: 6, alignItems: 'center' }
          : { borderColor: c.accent, backgroundColor: c.accent, flexDirection: rtl ? 'row-reverse' : 'row', gap: 6, alignItems: 'center' },
      ]}
    >
      <Pencil size={13} color={name ? c.ink : '#FFFFFF'} />
      <Text style={{ color: name ? c.ink : '#FFFFFF', fontSize: 11, fontWeight: '700' }}>{name ? t.editPlaceName : t.namePlace}</Text>
    </Pressable>
  );

  const tabs = [
    ['photos', t.memoriesImages, ImageIcon],
    ['map', t.memoriesMap, MapIcon],
    ['wrapped', t.memoriesWrapped, Sparkles],
  ];

  // Photos in display order: as stored for "All", newest day first when grouped (so each group is one block).
  const ordered = useMemo(() => {
    const list = photos || [];
    if (group === 'all') return list;
    return list.slice().sort((x, y) => (x.journal_date < y.journal_date ? 1 : x.journal_date > y.journal_date ? -1 : 0));
  }, [photos, group]);

  // Rows for the list: photo rows, plus a heading before each year / month. `start` is the index of the row's first photo.
  const items = useMemo(() => {
    const out = [];
    const labelCache = new Map();
    const labelOf = (key) => {
      let v = labelCache.get(key);
      if (v === undefined) {
        try {
          v = formatDateKey(key, language, calendar, group === 'year' ? { year: 'numeric' } : { year: 'numeric', month: 'long' });
        } catch {
          v = String(key).slice(0, group === 'year' ? 4 : 7);
        }
        labelCache.set(key, v);
      }
      return v;
    };
    if (group === 'all') {
      for (let i = 0; i < ordered.length; i += cols) out.push({ type: 'row', photos: ordered.slice(i, i + cols), start: i, key: `r${ordered[i].id}` });
      return out;
    }
    let i = 0;
    while (i < ordered.length) {
      const label = labelOf(ordered[i].journal_date);
      let j = i;
      while (j < ordered.length && labelOf(ordered[j].journal_date) === label) j += 1;
      out.push({ type: 'head', label, count: j - i, first: i === 0, key: `h${i}` });
      for (let k = i; k < j; k += cols) out.push({ type: 'row', photos: ordered.slice(k, Math.min(k + cols, j)), start: k, key: `r${ordered[k].id}` });
      i = j;
    }
    return out;
  }, [ordered, cols, group, language, calendar]); // eslint-disable-line react-hooks/exhaustive-deps
  const viewerPhotos = useMemo(
    () => ordered.map((p) => ({
      id: p.id,
      uri: attachmentUri(fs, p.file_name),
      thumbUri: p.thumb_name ? attachmentUri(fs, p.thumb_name) : undefined,
      title: p.entry_title || '',
      subtitle: dateText(p.journal_date),
      entryId: p.entry_id,
    })),
    [ordered, language, calendar], // eslint-disable-line react-hooks/exhaustive-deps
  );

  const renderPhotoRow = ({ item }) =>
    item.type === 'head' ? (
      <Animated.View entering={adv(fadeInDown(0, 320))} style={[s.groupHead, !item.first && { marginTop: 22 }, rtl && s.rowReverse]}>
        <Text style={{ color: c.ink, fontSize: 17, fontWeight: '700' }}>{item.label}</Text>
        <View style={{ flex: 1, height: 1, backgroundColor: c.line }} />
        <Text style={{ color: c.muted, fontSize: 11 }}>{fmt(t.photoCount, { n: num(item.count) })}</Text>
      </Animated.View>
    ) : (
      <View style={[s.photoRow, { gap: GAP }, rtl && s.rowReverse]}>
        {item.photos.map((p, j) => (
          <Cell key={p.id} photo={p} size={size} c={c} index={item.start + j} onPress={() => setViewer(item.start + j)} />
        ))}
      </View>
    );
  // Only the rows on screen are drawn (a list of rows / place cards), so thousands of photos open fast and use little memory.
  const header = (
    <View style={{ gap: 14 }}>
      <Text style={[s.title, { color: c.ink }]}>{t.memories}</Text>

      <View style={[s.tabs, { backgroundColor: c.card, borderColor: c.line }, rtl && s.rowReverse]}>
        {tabs.map(([key, label, Icon]) => {
          const active = tab === key;
          return (
            <Pressable
              key={key}
              onPress={() => setTab(key)}
              accessibilityRole="tab"
              accessibilityState={{ selected: active }}
              style={[s.tab, active && { backgroundColor: c.sage }, rtl && s.rowReverse]}
            >
              <Icon size={16} color={active ? c.sageDark : c.muted} />
              <Text style={{ color: active ? c.sageDark : c.muted, fontWeight: active ? '700' : '500', fontSize: 12 }}>{label}</Text>
            </Pressable>
          );
        })}
      </View>

      <Animated.View key={tab} entering={adv(fadeIn(0, 260))}>
      {tab === 'photos' ? (
        photos === null ? (
          <Text style={{ color: c.muted, fontSize: 12 }}>{t.loading}</Text>
        ) : photos.length === 0 ? (
          <EmptyState c={c} title={t.noPhotos} hint={t.noPhotosHint} icon={ImageIcon} />
        ) : (
          <View style={{ gap: 10 }}>
            <View
              accessibilityRole="tablist"
              accessibilityLabel={t.memFilterLabel}
              style={[s.filter, { backgroundColor: c.card, borderColor: c.line }, rtl && s.rowReverse]}
            >
              {[['all', t.memFilterAll], ['year', t.memFilterYear], ['month', t.memFilterMonth]].map(([key, label]) => {
                const on = group === key;
                return (
                  <Pressable
                    key={key}
                    onPress={() => setGroup(key)}
                    accessibilityRole="tab"
                    accessibilityState={{ selected: on }}
                    style={[s.filterChip, on && { backgroundColor: c.sage }]}
                  >
                    <Text style={{ color: on ? c.sageDark : c.muted, fontWeight: on ? '700' : '500', fontSize: 12 }}>{label}</Text>
                  </Pressable>
                );
              })}
            </View>
            <Text style={{ color: c.muted, fontSize: 11, textAlign: rtl ? 'right' : 'left' }}>
              {fmt(t.photoCount, { n: num(photos.length) })}
            </Text>
          </View>
        )
      ) : tab === 'map' ? (
        places === null ? (
          <Text style={{ color: c.muted, fontSize: 12 }}>{t.loading}</Text>
        ) : groups.length === 0 ? (
          <EmptyState c={c} title={t.mapEmpty} hint={t.mapEmptyHint} icon={MapPin} />
        ) : (
          <>
            <PlacesMap
              groups={groups}
              images={mapImages}
              background={c.line}
              accent={c.accent}
              offlineText={t.mapOffline}
              onSelect={setSelectedKey}
              onDeselect={() => setSelectedKey(null)}
              onOffline={() => setMapOffline(true)}
            />
            {mapOffline ? <Text style={{ color: c.muted, fontSize: 11, textAlign: rtl ? 'right' : 'left' }}>{t.mapOffline}</Text> : null}
            {withoutCoords ? (
              <Text style={{ color: c.muted, fontSize: 10, textAlign: rtl ? 'right' : 'left' }}>{fmt(t.mapNoCoords, { n: num(withoutCoords) })}</Text>
            ) : null}
            {selected ? (
              <Animated.View key={selected.key} entering={adv(fadeInDown(0, 260))} style={[s.placeCard, { backgroundColor: c.card, borderColor: c.line }]}>
                <View style={[s.placeTop, rtl && s.rowReverse]}>
                  <View style={[s.pin, { backgroundColor: c.sage }]}>
                    <MapPin size={16} color={c.sageDark} />
                  </View>
                  <View style={{ flex: 1 }}>
                    <Text style={{ color: selected.name ? c.ink : c.muted, fontSize: 14, fontWeight: '600', textAlign: rtl ? 'right' : 'left' }}>
                      {selected.name || t.placeUnnamed}
                    </Text>
                    <Text style={{ color: c.muted, fontSize: 10, marginTop: 3, textAlign: rtl ? 'right' : 'left' }}>
                      {fmt(t.mapEntriesHere, { n: num(selected.entries.length) })}
                    </Text>
                  </View>
                </View>
                <View style={[s.placeActions, rtl && s.rowReverse]}>
                  {nameButton(selected.entries.map((e) => e.location_id), selected.name, fmt(t.mapEntriesHere, { n: num(selected.entries.length) }))}
                  <Pressable onPress={() => openMaps({ latitude: selected.latitude, longitude: selected.longitude, name: selected.name })} accessibilityRole="button" style={[s.pill, { borderColor: c.sageDark, backgroundColor: c.accentSoft }]}>
                    <Text style={{ color: c.sageDark, fontSize: 11, fontWeight: '700' }}>{t.openInMaps}</Text>
                  </Pressable>
                </View>
                {selected.entries.slice(0, mapShown).map((e) => {
                  const photo = firstPhotoByEntry.get(e.entry_id);
                  return (
                    <Pressable
                      key={e.entry_id}
                      onPress={() => openFrom(e.entry_id, null)}
                      accessibilityRole="button"
                      style={[s.entryRow, { borderColor: c.line }, rtl && s.rowReverse]}
                    >
                      {photo ? (
                        <Image source={{ uri: attachmentUri(fs, photo.thumb_name || photo.file_name) }} style={s.entryThumb} resizeMethod="resize" accessibilityIgnoresInvertColors />
                      ) : (
                        <View style={[s.entryThumb, { backgroundColor: c.sage, alignItems: 'center', justifyContent: 'center' }]}>
                          <MapPin size={16} color={c.sageDark} />
                        </View>
                      )}
                      <View style={{ flex: 1 }}>
                        <Text numberOfLines={1} style={{ color: c.ink, fontSize: 13, fontWeight: '600', textAlign: rtl ? 'right' : 'left' }}>
                          {e.title || t.noTitle}
                        </Text>
                        <Text style={{ color: c.muted, fontSize: 10, marginTop: 2, textAlign: rtl ? 'right' : 'left' }}>{dateText(e.journal_date)}</Text>
                      </View>
                      <Text style={{ color: c.sageDark, fontSize: 11, fontWeight: '700' }}>{t.viewEntry}</Text>
                    </Pressable>
                  );
                })}
                {selected.entries.length > mapShown ? (
                  <Pressable
                    onPress={() => setMapShown((n) => n + ENTRIES_STEP)}
                    accessibilityRole="button"
                    style={[s.pill, { borderColor: c.line, alignSelf: rtl ? 'flex-end' : 'flex-start' }]}
                  >
                    <Text style={{ color: c.ink, fontSize: 11, fontWeight: '600' }}>
                      {fmt(t.showMoreEntries, { n: num(Math.min(ENTRIES_STEP, selected.entries.length - mapShown)), left: num(selected.entries.length - mapShown) })}
                    </Text>
                  </Pressable>
                ) : null}
              </Animated.View>
            ) : (
              <Animated.View entering={adv(fadeIn(0, 220))}>
                <Text style={{ color: c.muted, fontSize: 11, textAlign: rtl ? 'right' : 'left' }}>{t.mapHint}</Text>
              </Animated.View>
            )}
          </>
        )
      ) : premium ? (
        <WrappedSection t={t} c={c} rtl={rtl} language={language} calendar={calendar} today={today} entries={entries} dayMoods={dayMoods} />
      ) : (
        <Card title={t.wrapped} c={c} rtl={rtl}>
          <Text style={{ color: c.muted, fontSize: 13, lineHeight: 20, textAlign: rtl ? 'right' : 'left' }}>{t.wrappedLocked}</Text>
          <Button label={t.premiumSee} onPress={openPremium} c={c} rtl={rtl} variant="primary" />
        </Card>
      )}
      </Animated.View>
    </View>
  );

  return (
    <>
      <FlatList
        key={isAdvancedMotion() ? `${tab}-${group}` : tab}
        renderScrollComponent={(scrollProps) => <ScrollView {...scrollProps} />}
        contentContainerStyle={s.page}
        data={tab === 'photos' ? items : []}
        keyExtractor={(item) => item.key}
        renderItem={renderPhotoRow}
        ItemSeparatorComponent={Gap4}
        ListHeaderComponent={header}
        ListFooterComponent={notice ? (
        <Text accessibilityLiveRegion="polite" style={{ color: c.sageDark, fontSize: 11, textAlign: rtl ? 'right' : 'left' }}>{notice}</Text>

        ) : null}
        extraData={[c, language, calendar, rtl, size, t, tab, group]}
        initialNumToRender={8}
        maxToRenderPerBatch={6}
        windowSize={7}
      />
      <RenamePlaceModal
        visible={naming !== null}
        initialName={naming ? naming.name : ''}
        subtitle={naming ? naming.subtitle : ''}
        onSave={saveName}
        onCancel={() => setNaming(null)}
        t={t}
        c={c}
        rtl={rtl}
      />
      <PhotoViewer
        visible={viewer !== null}
        photos={viewerPhotos}
        index={viewer ?? 0}
        onClose={() => setViewer(null)}
        onOpenEntry={(p) => {
          openFrom(p.entryId, viewerPhotos.findIndex((x) => x.id === p.id));
        }}
        t={t}
        insets={insets}
        num={num}
      />
    </>
  );
}

const Gap4 = () => <View style={{ height: GAP }} />;

const s = StyleSheet.create({
  page: { paddingTop: 25, paddingBottom: 110, gap: 14 },
  rowReverse: { flexDirection: 'row-reverse' },
  eyebrow: { fontSize: 10, letterSpacing: 1.6, fontWeight: '700', marginBottom: 9 },
  title: { fontSize: 29, fontWeight: '500', marginTop: -4, marginBottom: 6 },
  tabs: { flexDirection: 'row', alignItems: 'center', gap: 5, borderWidth: 1, borderRadius: 13, padding: 5 },
  tab: { flex: 1, minHeight: 40, borderRadius: 9, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 7 },
  photoRow: { flexDirection: 'row' },
  groupHead: { flexDirection: 'row', alignItems: 'center', gap: 10, paddingBottom: 6 },
  filter: { flexDirection: 'row', alignItems: 'center', gap: 4, borderWidth: 1, borderRadius: 12, padding: 4 },
  filterChip: { flex: 1, minHeight: 36, borderRadius: 9, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 6 },
  placeCard: { borderWidth: 1, borderRadius: 14, padding: 13, gap: 12 },
  placeTop: { flexDirection: 'row', gap: 12, alignItems: 'flex-start' },
  pin: { width: 34, height: 34, borderRadius: 11, alignItems: 'center', justifyContent: 'center' },
  placeActions: { flexDirection: 'row', gap: 8, flexWrap: 'wrap' },
  entryRow: { flexDirection: 'row', alignItems: 'center', gap: 10, borderTopWidth: 1, paddingTop: 10 },
  entryThumb: { width: 44, height: 44, borderRadius: 10 },
  pill: { borderWidth: 1, borderRadius: 10, paddingVertical: 9, paddingHorizontal: 13, minHeight: 38, justifyContent: 'center' },
});
