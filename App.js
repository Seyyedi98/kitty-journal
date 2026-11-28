import DialogHost from "./src/components/DialogHost";
import MoodFace from "./src/components/MoodFace";
import { Dialog } from "./src/platform/dialog";
import React, {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import {
  AppState,
  BackHandler,
  Image,
  Platform,
  Pressable,
  StyleSheet,
  View,
  useColorScheme,
  useWindowDimensions,
} from "react-native";
import { SQLiteProvider, useSQLiteContext } from "expo-sqlite";
import { useFonts } from "expo-font";
import { LATIN_FONT_KEYS, PERSIAN_FONT_KEYS, loadFont } from "./src/fonts";
import {
  DMSans_400Regular,
  DMSans_500Medium,
  DMSans_600SemiBold,
  DMSans_700Bold,
} from "@expo-google-fonts/dm-sans";
import {
  Vazirmatn_400Regular,
  Vazirmatn_500Medium,
  Vazirmatn_600SemiBold,
  Vazirmatn_700Bold,
} from "@expo-google-fonts/vazirmatn";
import { StatusBar as ExpoStatusBar } from "expo-status-bar";
import {
  SafeAreaProvider,
  useSafeAreaInsets,
} from "react-native-safe-area-context";
import {
  Animated,
  Pop,
  PressableScale,
  fadeIn,
  fadeInDown,
  fadeOut,
  monthIn,
  adv,
  setAdvancedMotion as applyAdvancedMotion,
  listLayout,
  slideInUp,
  slideOutDown,
  stagger,
  zoomIn,
} from "./src/motion";
import {
  Heart,
  Plus,
  Search,
  Star,
  Pin,
  ArrowLeft,
  ArrowRight,
  ChevronLeft,
  ChevronRight,
  Sparkles,
  PenLine,
  BookOpen,
  MapPin,
  Settings2,
  Lock,
  Image as ImageIcon,
} from "lucide-react-native";
import { translations } from "./src/i18n";
import { capsuleText } from "./src/i18n/capsule";
import { motionText } from "./src/i18n/motionText";
import { aboutText } from "./src/i18n/about";
import AboutScreen from "./src/screens/AboutScreen";
import SplashScreen from "./src/components/SplashScreen";
import { maskLockedList, nextUnlockDelay } from "./src/utils/capsule";
import { fmt } from "./src/i18n";
import {
  dateKey,
  parseDateKey,
  calendarDateKey,
  calendarMonthLength,
  calendarWeekdayLabels,
  weekStartFor,
  formatCalendarMonth,
  formatDateKey,
  getCalendarParts,
  shiftCalendarMonth,
} from "./src/calendar";
import Dock from "./src/components/Dock";
import ScreenTransition from "./src/components/ScreenTransition";
import EditorModal from "./src/components/EditorModal";
import EntryPreview from "./src/components/EntryPreview";
import NotebookBar from "./src/components/NotebookBar";
import NotebooksModal from "./src/components/NotebooksModal";
import FilterBar, {
  EMPTY_FILTERS,
  applyFilters,
  hasActiveFilters,
} from "./src/components/FilterBar";
import {
  BottomInsetContext,
  ScrollView,
  Text,
  TextInput,
  setUiFontsLoaded,
  setUiLanguage,
  setUiLatinFont,
  setUiPersianFont,
} from "./src/ui";
import {
  DEFAULT_THEME,
  MOODS,
  THEME_KEYS,
  buildPalette,
  isLightPalette,
} from "./src/theme";
import { runMigrations } from "./src/db/migrations";
import {
  listEntries,
  listSealedCapsules,
  listTags,
  listNotebooks,
  listDailyMoods,
  countDeletedEntries,
  setDailyMood as saveDailyMood,
  setFavorite,
  restoreEntry,
  loadSettings,
  saveSetting,
} from "./src/db/repository";
import { matchesSearch } from "./src/utils/filters";
import EmptyState from "./src/components/EmptyState";
import MemoriesScreen from "./src/screens/MemoriesScreen";
import TrashScreen from "./src/screens/TrashScreen";
import TagsScreen from "./src/screens/TagsScreen";
import SettingsScreen from "./src/screens/SettingsScreen";
import BackupScreen from "./src/screens/BackupScreen";
import SupportScreen from "./src/screens/SupportScreen";
import AppearanceScreen from "./src/screens/AppearanceScreen";
import PremiumScreen from "./src/screens/PremiumScreen";
import PremiumPrompt from "./src/components/PremiumPrompt";
import PremiumLocked from "./src/components/PremiumLocked";
import MemoriesTeaser from "./src/components/MemoriesTeaser";
import { PremiumContext, effectiveTheme } from "./src/premium";
import { refreshWidgets } from "./src/platform/widgets";
import StoriesRow from "./src/components/StoriesRow";
import AccountScreen from "./src/screens/AccountScreen";
import { AccountProvider, useAccount } from "./src/account/AccountContext";
import { useRemoteConfig } from "./src/hooks/useRemoteConfig";
import { flagOn } from "./src/account/remoteConfig";
import { serverReady } from "./src/account/config";
import AnnouncementCard from "./src/components/AnnouncementCard";
import StoryViewer from "./src/components/StoryViewer";
import PremiumCongrats from "./src/components/PremiumCongrats";
import CapsuleArrived from "./src/components/CapsuleArrived";
import CatImage from "./src/components/CatImage";
import { buildStories } from "./src/utils/stories";
import StorageScreen from "./src/screens/StorageScreen";
import ReminderScreen from "./src/screens/ReminderScreen";
import LockScreen from "./src/screens/LockScreen";
import OnboardingScreen from "./src/screens/OnboardingScreen";
import InsightsScreen from "./src/screens/InsightsScreen";
import AppLockScreen from "./src/screens/AppLockScreen";
import { useAppLock } from "./src/hooks/useAppLock";
import {
  initNotifications,
  onReminderTapped,
  applyCapsuleNotifications,
  onCapsuleTapped,
} from "./src/platform/notifications";
import { syncReminders } from "./src/services/reminderSync";
import { numberFormatter } from "./src/utils/format";
import { EMOTIONS } from "./src/utils/emotions";
import { TurboModuleRegistry } from "react-native";

const HOME_CAT = require("./assets/images/home-cat.png"); // 900 x 594 (transparent)
const APP_LOGO = require("./assets/icon.png"); // the app icon itself (same file the launcher uses), shown in the top bar

// Lock screen rotate
// useEffect(() => {
//   ScreenOrientation.lockAsync(
//     ScreenOrientation.OrientationLock.PORTRAIT_UP,
//   ).catch(console.error);
// }, []);

const LANGUAGES = ["en", "fa", "tr"];
const CALENDAR_TYPES = ["default", "solarHijri", "gregorian"];
const APPEARANCES = ["light", "dark", "system"];
const UNDO_MS = 7000;

// Keeps "today" correct when the app stays open past midnight.
function useToday() {
  const [today, setToday] = useState(() => dateKey());
  useEffect(() => {
    const check = () =>
      setToday((prev) => (dateKey() === prev ? prev : dateKey()));
    const sub = AppState.addEventListener("change", (state) => {
      if (state === "active") check();
    });
    const id = setInterval(check, 60000);
    return () => {
      sub.remove();
      clearInterval(id);
    };
  }, []);
  return today;
}

function AppShell() {
  const [fontsLoaded] = useFonts({
    DMSans_400Regular,
    DMSans_500Medium,
    DMSans_600SemiBold,
    DMSans_700Bold,
    Vazirmatn_400Regular,
    Vazirmatn_500Medium,
    Vazirmatn_600SemiBold,
    Vazirmatn_700Bold,
  });
  setUiFontsLoaded(fontsLoaded);
  const [faFont, setFaFont] = useState("vazirmatn"); // chosen Persian font (Settings → Appearance)
  const [latinFont, setLatinFont] = useState("dmsans"); // chosen English / Turkish font
  useEffect(() => {
    let off = false;
    loadFont(faFont).then((ok) => {
      if (ok && !off) setUiPersianFont(faFont);
    });
    return () => {
      off = true;
    };
  }, [faFont]);
  useEffect(() => {
    let off = false;
    loadFont(latinFont).then((ok) => {
      if (ok && !off) setUiLatinFont(latinFont);
    });
    return () => {
      off = true;
    };
  }, [latinFont]);
  const db = useSQLiteContext();
  const lock = useAppLock(db);
  const insets = useSafeAreaInsets();
  const { width, height } = useWindowDimensions();
  const systemScheme = useColorScheme();
  const today = useToday();
  const [entries, setEntries] = useState([]);
  const [allTags, setAllTags] = useState([]);
  const [dailyMoods, setDailyMoods] = useState({});
  const [tab, setTab] = useState("home");
  const [language, setLanguage] = useState("en");
  const remote = useRemoteConfig(db, language); // announcements (and later flags / minimum version) from the server
  const [calendarType, setCalendarType] = useState("default");
  const [appearance, setAppearance] = useState("system");
  // Smooth animations are ON by default; Settings -> Appearance has a "reduce animations" switch (saved as calmMotion).
  const [calmMotion, setCalmMotion] = useState(false);
  const advancedMotion = !calmMotion;
  applyAdvancedMotion(advancedMotion);
  const [search, setSearch] = useState("");
  const [filters, setFilters] = useState(EMPTY_FILTERS);
  const [notebooks, setNotebooks] = useState([]);
  const [notebooksOpen, setNotebooksOpen] = useState(false);
  const [editorVisible, setEditorVisible] = useState(false);
  const [editing, setEditing] = useState(null);
  const [previewId, setPreviewId] = useState(null);
  const [editorDate, setEditorDate] = useState(() => dateKey());
  const [selectedDate, setSelectedDate] = useState(() => dateKey());
  const [calendarMonth, setCalendarMonth] = useState(() =>
    getCalendarParts(dateKey(), "gregorian"),
  );
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [subScreen, setSubScreen] = useState(null); // null | "premium" | "appearance" | "trash" | "tags" | "backup" | "storage" | "reminders" | "lock" | "account" | "support" | "about"
  const [trashCount, setTrashCount] = useState(0);
  const [ready, setReady] = useState(false);
  // The saved language is read first thing, so the loading screen is already in the user's language (not always English).
  const [languageKnown, setLanguageKnown] = useState(false);
  useEffect(() => {
    let off = false;
    loadSettings(db)
      .then((saved) => { if (!off && LANGUAGES.includes(saved.language)) setLanguage(saved.language); })
      .catch(() => {})
      .finally(() => { if (!off) setLanguageKnown(true); });
    return () => { off = true; };
  }, [db]);
  // The splash stays up for at least 2 seconds, even when everything is ready sooner.
  const [splashDone, setSplashDone] = useState(false);
  useEffect(() => {
    const id = setTimeout(() => setSplashDone(true), 2000);
    return () => clearTimeout(id);
  }, []);
  const [showOnboarding, setShowOnboarding] = useState(false);
  const account = useAccount();
  const exitAsked = useRef(0);
  const [theme, setTheme] = useState(DEFAULT_THEME);
  // Premium comes only from the server (entitlement), and only for a signed-in user. The last known answer is kept for offline use.
  const premium = Boolean(account.user) && account.premium === true;
  const [premiumAfterLogin, setPremiumAfterLogin] = useState(false); // opened Plus while logged out: log in first, then go on to Plus
  const [premiumAsk, setPremiumAsk] = useState(null); // feature key of the open "needs Premium" popup
  // Only capsules that open AFTER this moment (the first run of the feature on this phone) can raise the popup,
  // so a restored backup full of old, already-open capsules never shows a pile of "new letters".
  const [capsuleBaseline, setCapsuleBaseline] = useState(null);
  const [capsuleSeen, setCapsuleSeen] = useState(null); // ids of opened time capsules the user was already told about (null = not loaded yet)
  const [loadError, setLoadError] = useState(false);
  const [undo, setUndo] = useState(null);
  const undoTimer = useRef(null);
  const shortestSide = Math.min(width, height);

  setUiLanguage(language);
  const t = useMemo(
    () => ({ ...(translations[language] || translations.en), ...(capsuleText[language] || capsuleText.en), ...(motionText[language] || motionText.en), ...(aboutText[language] || aboutText.en) }),
    [language],
  );
  const rtl = language === "fa";
  const effectiveCalendar =
    calendarType === "default"
      ? language === "fa"
        ? "solarHijri"
        : "gregorian"
      : calendarType;
  const dark =
    appearance === "dark" ||
    (appearance === "system" && systemScheme === "dark");
  const c = useMemo(
    () => buildPalette(effectiveTheme(theme, premium), dark),
    [theme, premium, dark],
  );

  // Home-screen widgets follow language, calendar and theme.
  useEffect(() => {
    if (!ready) return;
    persistSetting("widgetPremium", premium); // the widgets draw themselves without the app, so they read this
    refreshWidgets({
      language,
      calendar: calendarType,
      theme,
      appearance,
      premium,
      systemDark: systemScheme === "dark",
    });
  }, [ready, language, calendarType, theme, appearance, premium, systemScheme]);
  const isTablet = shortestSide >= 600;
  const isLandscapeTablet = isTablet && width > height;
  const contentWidth = Math.min(width - (isTablet ? 88 : 0), 1060);

  const loadJournal = useCallback(async () => {
    const [rows, tagRows, moods, trashed, nbRows] = await Promise.all([
      listEntries(db),
      listTags(db),
      listDailyMoods(db),
      countDeletedEntries(db),
      listNotebooks(db),
    ]);
    setEntries(maskLockedList(rows)); // sealed time capsules never reach a screen with their content
    setAllTags(tagRows);
    setNotebooks(nbRows);
    // A notebook that was deleted can no longer be a filter.
    setFilters((f) => (f.notebookId > 0 && !nbRows.some((n) => n.id === f.notebookId) ? { ...f, notebookId: null } : f));
    setDailyMoods(moods);
    setTrashCount(trashed);
    setReady(true);
  }, [db]);

  // Several refresh() calls at nearly the same time (delete + notebook change, undo, …) share one run:
  // while a load is running, further calls just ask for one more load afterwards and wait for the same result.
  const refreshing = useRef(null);
  const refreshAgain = useRef(false);
  const refresh = useCallback(() => {
    if (refreshing.current) {
      refreshAgain.current = true;
      return refreshing.current;
    }
    const run = (async () => {
      try {
        do {
          refreshAgain.current = false;
          await loadJournal();
        } while (refreshAgain.current);
      } finally {
        refreshing.current = null;
      }
    })();
    refreshing.current = run;
    return run;
  }, [loadJournal]);

  // First load: migrations already ran in SQLiteProvider.onInit.
  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const saved = await loadSettings(db);
        if (cancelled) return;
        // First run only: a journal that already has content or settings never sees the intro.
        if (saved.onboardingDone !== true) {
          const hasData =
            Boolean(saved.language) ||
            Boolean(
              await db.getFirstAsync("SELECT 1 AS x FROM entries LIMIT 1"),
            );
          if (cancelled) return;
          if (hasData) saveSetting(db, "onboardingDone", true).catch(() => {});
          else setShowOnboarding(true);
        }
        const lang = LANGUAGES.includes(saved.language) ? saved.language : "en";
        const cal = CALENDAR_TYPES.includes(saved.calendarType)
          ? saved.calendarType
          : "default";
        const look = APPEARANCES.includes(saved.appearance)
          ? saved.appearance
          : "system";
        setLanguage(lang);
        setCalendarType(cal);
        setAppearance(look);
        setCalmMotion(saved.calmMotion === true);
        if (THEME_KEYS.includes(saved.theme)) setTheme(saved.theme);
        if (PERSIAN_FONT_KEYS.includes(saved.faFont)) setFaFont(saved.faFont);
        setCapsuleSeen(Array.isArray(saved.capsuleSeen) ? saved.capsuleSeen : []);
        let base = typeof saved.capsuleBaseline === "string" && Number.isFinite(Date.parse(saved.capsuleBaseline)) ? saved.capsuleBaseline : null;
        if (!base) {
          base = new Date().toISOString();
          saveSetting(db, "capsuleBaseline", base).catch(() => {});
        }
        setCapsuleBaseline(base);
        if (LATIN_FONT_KEYS.includes(saved.latinFont))
          setLatinFont(saved.latinFont);
        const effective =
          cal === "default"
            ? lang === "fa"
              ? "solarHijri"
              : "gregorian"
            : cal;
        setCalendarMonth(getCalendarParts(dateKey(), effective));
        await refresh();
      } catch (error) {
        console.error("Database load failed", error);
        if (!cancelled) {
          setLoadError(true);
          setReady(true);
        }
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [db, refresh]);

  const persistSetting = (key, value) =>
    saveSetting(db, key, value).catch((error) =>
      console.error("Could not save setting", key, error),
    );

  const hasCapsules = useMemo(() => entries.some((e) => e.unlock_at), [entries]);
  const visibleEntries = useMemo(() => {
    const filtered = applyFilters(entries, filters);
    if (!search.trim()) return filtered;
    return filtered.filter((entry) => matchesSearch(entry, search));
  }, [entries, filters, search]);
  const calendarEntries = useMemo(
    () => entries.filter((entry) => entry.journal_date === selectedDate),
    [entries, selectedDate],
  );

  const setDailyMood = async (mood) => {
    const nextMood = dailyMoods[today] === mood ? null : mood;
    try {
      await saveDailyMood(db, today, nextMood);
      setDailyMoods((previous) => {
        const next = { ...previous };
        if (nextMood) next[today] = nextMood;
        else delete next[today];
        return next;
      });
    } catch (error) {
      Dialog.alert(t.saveFailed, t.moodSaveFailed);
      console.error(error);
    }
  };

  const openNew = (date = today) => {
    setEditing(null);
    setEditorDate(date);
    setEditorVisible(true);
  };
  const capsuleLockedAlert = (entry) => {
    const when = formatDateKey(dateKey(new Date(entry.unlock_at)), language, effectiveCalendar, { dateStyle: "full" });
    Dialog.alert(t.capsuleLockedTitle, fmt(t.capsuleLockedMsg, { date: when }));
  };
  const openEdit = (entry) => {
    if (entry.locked) return capsuleLockedAlert(entry);
    setEditing(entry);
    setEditorDate(entry.journal_date);
    setEditorVisible(true);
  };
  // Tapping an entry anywhere opens a read-only preview first; Edit goes on to the editor
  // (and Back from the editor returns to the preview).
  const openPreview = (entry) => {
    if (entry.locked) return capsuleLockedAlert(entry);
    setPreviewId(entry.id);
  };
  const previewEntry =
    previewId == null ? null : entries.find((e) => e.id === previewId) || null;
  useEffect(() => {
    if (previewId != null && ready && !previewEntry && !editorVisible)
      setPreviewId(null);
  }, [previewId, previewEntry, ready, editorVisible]);
  // Reminders: keep the schedule in the app language, and open a new entry when one is tapped.
  const openNewRef = useRef(openNew);
  openNewRef.current = openNew;
  useEffect(() => {
    initNotifications();
    return onReminderTapped(() => openNewRef.current());
  }, []);
  // Time capsules: open them on time (re-read when the next one is due and whenever the app comes to the front),
  // schedule one notification per sealed capsule, and open the capsule when its notification is tapped.
  // "A letter from your past self": a popup when a time capsule has opened and the user was not told yet.
  const openedCapsules = useMemo(() => entries.filter((e) => e.unlock_at && !e.locked), [entries]);
  const markCapsulesSeen = (ids) => {
    const next = Array.from(new Set([...(capsuleSeen || []), ...ids]));
    setCapsuleSeen(next);
    persistSetting("capsuleSeen", next);
  };
  const pendingCapsules = useMemo(() => {
    if (capsuleSeen == null || capsuleBaseline == null) return [];
    const since = Date.parse(capsuleBaseline);
    return openedCapsules.filter((e) => !capsuleSeen.includes(e.id) && Date.parse(e.unlock_at) > since);
  }, [capsuleSeen, capsuleBaseline, openedCapsules]);
  // An opened capsule that is opened some other way (its notification, the list) needs no popup afterwards.
  useEffect(() => {
    if (previewId != null && pendingCapsules.some((e) => e.id === previewId)) markCapsulesSeen([previewId]);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [previewId, pendingCapsules]);
  const congratsOpen = Boolean(account.payment && account.payment.status === "paid");
  // Plus is opened while logged out: show the login page first; once the account is complete, go on to Plus.
  useEffect(() => {
    if (!premiumAfterLogin) return;
    if (subScreen !== "account") {
      setPremiumAfterLogin(false);
      return;
    }
    if (account.user && account.user.name) {
      setPremiumAfterLogin(false);
      setSubScreen("premium");
    }
  }, [premiumAfterLogin, subScreen, account.user]);
  // A purchase went through: leave the Plus page, land on Home and show the congratulations there.
  useEffect(() => {
    if (!congratsOpen) return;
    setPremiumAfterLogin(false);
    setPremiumAsk(null);
    setNotebooksOpen(false);
    setSubScreen(null);
    setSettingsOpen(false);
    setTab("home");
  }, [congratsOpen]);
  // read by openPremium, which lives in a memoised context and would otherwise see an old login state
  const loginFirstRef = useRef(false);
  loginFirstRef.current = Boolean(account.ready && !account.user && serverReady() && flagOn(remote.config, "journal_payment"));
  const openSub = (key) => {
    if (key === "premium" && loginFirstRef.current) {
      setPremiumAfterLogin(true);
      setSubScreen("account");
    } else setSubScreen(key);
  };
  const capsulePopupItems =
    ready && !loadError && !showOnboarding && !congratsOpen && !editorVisible && previewId == null && !notebooksOpen && !premiumAsk
      ? pendingCapsules
      : [];
  const viewArrived = () => {
    const list = capsulePopupItems;
    markCapsulesSeen(list.map((e) => e.id));
    if (list.length === 1) {
      const id = list[0].id;
      setTimeout(() => setPreviewId(id), 250); // let the popup close first
    } else {
      setSubScreen(null);
      setSettingsOpen(false);
      setTab("home");
      setFilters((f) => ({ ...f, capsule: true }));
    }
  };
  const entriesRef = useRef(entries);
  entriesRef.current = entries;
  useEffect(() => {
    const delay = nextUnlockDelay(entries);
    if (delay == null) return undefined;
    const timer = setTimeout(() => refresh(), Math.min(delay + 1000, 6 * 3600 * 1000));
    return () => clearTimeout(timer);
  }, [entries, refresh]);
  useEffect(() => {
    const sub = AppState.addEventListener("change", (state) => {
      if (state === "active") refresh();
    });
    return () => sub.remove();
  }, [refresh]);
  useEffect(() => {
    if (!ready) return;
    listSealedCapsules(db)
      .then((rows) =>
        applyCapsuleNotifications(rows, {
          title: t.capsuleNotifTitle,
          body: (title) => (title ? fmt(t.capsuleNotifBody, { title }) : t.capsuleNotifNoTitle),
          channelName: t.capsuleChannel,
        }),
      )
      .catch((e) => console.warn("[kitty-journal] capsule notifications:", e && e.message));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [ready, entries, language, db]);
  useEffect(
    () =>
      onCapsuleTapped((id) => {
        const e = entriesRef.current.find((x) => x.id === id);
        if (e && !e.locked) setPreviewId(e.id);
      }),
    [],
  );
  useEffect(() => {
    if (ready) syncReminders(db, t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [ready, language, db]);

  const closeEditor = () => {
    setEditorVisible(false);
    refresh().catch(console.error);
  };
  const toggleFavorite = async (entry) => {
    try {
      await setFavorite(db, entry.id, !entry.favorite);
      await refresh();
    } catch (error) {
      Dialog.alert(t.saveFailed, t.saveFailedHint);
      console.error(error);
    }
  };

  const onEntryDeleted = (deleted) => {
    clearTimeout(undoTimer.current);
    setUndo(deleted);
    undoTimer.current = setTimeout(() => setUndo(null), UNDO_MS);
  };
  const undoDelete = async () => {
    if (!undo) return;
    clearTimeout(undoTimer.current);
    const { id } = undo;
    setUndo(null);
    try {
      await restoreEntry(db, id);
      await refresh();
    } catch (error) {
      Dialog.alert(t.saveFailed, t.saveFailedHint);
      console.error(error);
    }
  };
  useEffect(() => () => clearTimeout(undoTimer.current), []);
  // The undo bar would cover the buttons of Trash / Tags; the Trash screen has its own Restore.
  useEffect(() => {
    if (subScreen || settingsOpen) {
      clearTimeout(undoTimer.current);
      setUndo(null);
    }
  }, [subScreen, settingsOpen]);

  const changeLanguage = (value) => {
    setLanguage(value);
    persistSetting("language", value);
    if (calendarType === "default")
      setCalendarMonth(
        getCalendarParts(
          selectedDate,
          value === "fa" ? "solarHijri" : "gregorian",
        ),
      );
  };
  const changeCalendar = (value) => {
    setCalendarType(value);
    persistSetting("calendarType", value);
    const nextCalendar =
      value === "default"
        ? language === "fa"
          ? "solarHijri"
          : "gregorian"
        : value;
    setCalendarMonth(getCalendarParts(selectedDate, nextCalendar));
  };
  const changeTheme = (value) => {
    if (!THEME_KEYS.includes(value)) return;
    setTheme(value);
    persistSetting("theme", value);
  };
  const changeFaFont = (value) => {
    if (!PERSIAN_FONT_KEYS.includes(value)) return;
    setFaFont(value);
    persistSetting("faFont", value);
  };
  const changeLatinFont = (value) => {
    if (!LATIN_FONT_KEYS.includes(value)) return;
    setLatinFont(value);
    persistSetting("latinFont", value);
  };
  const changeReduceMotion = (value) => {
    setCalmMotion(Boolean(value));
    persistSetting("calmMotion", Boolean(value));
  };
  const changeAppearance = (value) => {
    setAppearance(value);
    persistSetting("appearance", value);
  };
  const openTab = (value) => {
    setSubScreen(null);
    if (value === "settings") {
      setSettingsOpen(true);
      return;
    }
    setTab(value);
    setSettingsOpen(false);
  };
  const toggleSettings = () => {
    setSubScreen(null);
    setSettingsOpen((v) => !v);
  };
  // The top-bar button while Settings is open: one step back (sub-screen -> Settings -> the page we came from).
  const goBackFromSettings = () => {
    if (subScreen) setSubScreen(null);
    else setSettingsOpen(false);
  };
  // Open an entry by id (from Memories). The list is already in memory.
  const openEntryById = (id) => {
    const entry = entries.find((e) => e.id === id);
    if (entry) openPreview(entry);
  };

  // Android hardware/gesture Back: sub-screen -> settings -> Home -> exit.
  // (The editor and photo viewer are Modals and handle Back themselves.)
  useEffect(() => {
    const sub = BackHandler.addEventListener("hardwareBackPress", () => {
      if (editorVisible || previewId != null) return false;
      if (subScreen) {
        setSubScreen(null);
        return true;
      }
      if (settingsOpen) {
        setSettingsOpen(false);
        return true;
      }
      if (tab !== "home") {
        setTab("home");
        return true;
      }
      // Home: ask before leaving the app (a stray swipe should not close it).
      // (A short time guard instead of a flag, so a dismissed dialog can never leave Back dead.)
      if (Date.now() - exitAsked.current > 1000) {
        exitAsked.current = Date.now();
        Dialog.alert(t.exitAppTitle, t.exitAppMessage, [
          { text: t.cancel, style: "cancel" },
          {
            text: t.exitAppButton,
            style: "destructive",
            onPress: () => {
              if (TurboModuleRegistry.get("RNExitApp")) {
                try {
                  require("react-native-exit-app").default.exitApp();
                  return;
                } catch {}
              }
              BackHandler.exitApp();
            },
          },
          ,
        ]);
      }
      return true;
    });
    return () => sub.remove();
  }, [editorVisible, previewId, subScreen, settingsOpen, tab, t]);

  const calendarData = useMemo(() => {
    const monthLength = calendarMonthLength(
      calendarMonth.year,
      calendarMonth.month,
      effectiveCalendar,
    );
    const firstKey = calendarDateKey(
      calendarMonth.year,
      calendarMonth.month,
      1,
      effectiveCalendar,
    );
    const first = parseDateKey(firstKey);
    const weekStart = weekStartFor(language);
    const offset = (first.getDay() - weekStart + 7) % 7;
    const cells = [
      ...Array(offset).fill(null),
      ...Array.from({ length: monthLength }, (_, index) => index + 1),
    ];
    while (cells.length % 7) cells.push(null);
    return {
      cells,
      weekdays: calendarWeekdayLabels(language),
      monthLabel: formatCalendarMonth(
        calendarMonth.year,
        calendarMonth.month,
        language,
        effectiveCalendar,
      ),
    };
  }, [calendarMonth, effectiveCalendar, language]);

  const pagePadding = isTablet ? 30 : 19;
  // Which screen is showing, and whether we moved "forward" or "back" to get here (for the page transition).
  const screenKey = subScreen || (settingsOpen ? "settings" : tab);
  const SCREEN_ORDER = { home: 0, calendar: 1, memories: 2, insights: 3, settings: 10 };
  const screenOrder = SCREEN_ORDER[screenKey] ?? 11;
  const navRef = useRef({ key: screenKey, order: screenOrder, dir: 1 });
  if (navRef.current.key !== screenKey) {
    navRef.current = { key: screenKey, order: screenOrder, dir: screenOrder >= navRef.current.order ? 1 : -1 };
  }
  const nav = navRef.current;
  const appStyles = [
    styles.mainPanel,
    {
      backgroundColor: c.paper,
      borderColor: c.line,
      width: isTablet ? Math.min(width - 64, 1240) : "100%",
      minHeight: "100%",
    },
    isTablet && styles.tabletPanel,
  ];
  const topBar = (
    <View
      style={[
        styles.topBar,
        { borderBottomColor: c.line },
        rtl && styles.rowReverse,
      ]}
    >
      <Image
        source={APP_LOGO}
        style={styles.brandLogo}
        resizeMode="contain"
        resizeMethod="resize"
        accessibilityIgnoresInvertColors
      />
      <Text style={[styles.brand, { color: c.ink }, language === "fa" && { letterSpacing: 0 }]}>{t.appName}</Text>
      <View style={{ flex: 1 }} />
      <Text
        style={[
          styles.datePill,
          { color: c.muted, backgroundColor: dark ? "#36382F" : "#F1ECDF" },
        ]}
      >
        {formatDateKey(today, language, effectiveCalendar, {
          month: "short",
          day: "numeric",
        })}
      </Text>
      {!isLandscapeTablet && (
        <Pressable
          onPress={settingsOpen ? goBackFromSettings : toggleSettings}
          style={styles.topIcon}
          accessibilityRole="button"
          accessibilityLabel={settingsOpen ? t.back : t.settings}
        >
          {settingsOpen ? (
            rtl ? <ArrowLeft size={21} color={c.ink} /> : <ArrowRight size={21} color={c.ink} />
          ) : (
            <Settings2 size={21} color={c.muted} />
          )}
        </Pressable>
      )}
    </View>
  );

  let content;
  if (!ready)
    content = (
      <View style={styles.loading}>
        <Text style={{ color: c.muted }}>{t.preparing}</Text>
      </View>
    );
  else if (loadError)
    content = (
      <View style={styles.loading}>
        <EmptyState c={c} title={t.loadFailed} hint={t.loadFailedHint} />
      </View>
    );
  else if (settingsOpen && subScreen === "trash")
    content = (
      <TrashScreen
        db={db}
        t={t}
        c={c}
        rtl={rtl}
        language={language}
        calendar={effectiveCalendar}
        onBack={() => setSubScreen(null)}
        onChanged={refresh}
      />
    );
  else if (settingsOpen && subScreen === "backup")
    content = (
      <BackupScreen
        runExternal={lock.runExternal}
        db={db}
        t={t}
        c={c}
        rtl={rtl}
        language={language}
        calendar={effectiveCalendar}
        onBack={() => setSubScreen(null)}
        onChanged={refresh}
        onOpenAccount={() => setSubScreen("account")}
      />
    );
  else if (settingsOpen && subScreen === "storage")
    content = (
      <StorageScreen
        db={db}
        t={t}
        c={c}
        rtl={rtl}
        language={language}
        onBack={() => setSubScreen(null)}
        onChanged={refresh}
      />
    );
  else if (settingsOpen && subScreen === "lock")
    content = (
      <AppLockScreen
        lock={lock}
        t={t}
        c={c}
        rtl={rtl}
        onBack={() => setSubScreen(null)}
      />
    );
  else if (settingsOpen && subScreen === "account")
    content = (
      <AccountScreen
        db={db}
        t={t}
        c={c}
        rtl={rtl}
        language={language}
        premium={premium}
        num={numberFormatter(language)}
        onBack={() => setSubScreen(null)}
        onOpenBackup={() => setSubScreen("backup")}
      />
    );
  else if (settingsOpen && subScreen === "about")
    content = (
      <AboutScreen
        t={t}
        c={c}
        rtl={rtl}
        onBack={() => setSubScreen(null)}
        runExternal={lock.runExternal}
      />
    );
  else if (settingsOpen && subScreen === "support")
    content = (
      <SupportScreen
        t={t}
        c={c}
        rtl={rtl}
        language={language}
        num={numberFormatter(language)}
        onBack={() => setSubScreen(null)}
        onOpenAccount={() => setSubScreen("account")}
      />
    );
  else if (settingsOpen && subScreen === "premium")
    content = (
      <PremiumScreen
        t={t}
        c={c}
        rtl={rtl}
        language={language}
        premium={premium}
        paymentEnabled={flagOn(remote.config, "journal_payment")}
        num={numberFormatter(language)}
        onBack={() => setSubScreen(null)}
        onOpenAccount={() => setSubScreen("account")}
      />
    );
  else if (settingsOpen && subScreen === "appearance")
    content = (
      <AppearanceScreen
        t={t}
        c={c}
        rtl={rtl}
        appearance={appearance}
        setAppearance={changeAppearance}
        theme={theme}
        setTheme={changeTheme}
        dark={dark}
        language={language}
        faFont={faFont}
        setFaFont={changeFaFont}
        latinFont={latinFont}
        setLatinFont={changeLatinFont}
        reduceMotion={calmMotion}
        onReduceMotion={changeReduceMotion}
        onBack={() => setSubScreen(null)}
      />
    );
  else if (settingsOpen && subScreen === "reminders")
    content = (
      <ReminderScreen
        runExternal={lock.runExternal}
        db={db}
        t={t}
        c={c}
        rtl={rtl}
        language={language}
        onBack={() => setSubScreen(null)}
      />
    );
  else if (settingsOpen && subScreen === "tags")
    content = (
      <TagsScreen
        db={db}
        t={t}
        c={c}
        rtl={rtl}
        language={language}
        onBack={() => setSubScreen(null)}
        onChanged={refresh}
      />
    );
  else if (settingsOpen)
    content = (
      <SettingsScreen
        t={t}
        c={c}
        rtl={rtl}
        language={language}
        changeLanguage={changeLanguage}
        calendarType={calendarType}
        changeCalendar={changeCalendar}
        appearance={appearance}
        setAppearance={changeAppearance}
        theme={theme}
        setTheme={changeTheme}
        dark={dark}
        onOpen={openSub}
        premium={premium}
        trashCount={trashCount}
        lockEnabled={lock.config.enabled}
        num={numberFormatter(language)}
      />
    );
  else if (tab === "home")
    content = (
      <HomeScreen
        t={t}
        c={c}
        rtl={rtl}
        language={language}
        calendar={effectiveCalendar}
        today={today}
        dailyMood={dailyMoods[today]}
        onMood={setDailyMood}
        onNew={() => openNew()}
        search={search}
        setSearch={setSearch}
        filters={filters}
        setFilters={setFilters}
        tags={allTags}
        hasCapsules={hasCapsules}
        notebooks={notebooks}
        onManageNotebooks={() => setNotebooksOpen(true)}
        announcement={remote.announcement}
        onCloseAnnouncement={remote.closeAnnouncement}
        entries={visibleEntries}
        isSearching={Boolean(search.trim()) || hasActiveFilters(filters)}
        onEdit={openPreview}
        onFavorite={toggleFavorite}
        isTablet={isTablet}
      />
    );
  else if (tab === "calendar")
    content = (
      <CalendarScreen
        t={t}
        c={c}
        rtl={rtl}
        language={language}
        calendar={effectiveCalendar}
        calendarData={calendarData}
        calendarMonth={calendarMonth}
        setCalendarMonth={setCalendarMonth}
        selectedDate={selectedDate}
        setSelectedDate={setSelectedDate}
        today={today}
        entries={entries}
        dailyMoods={dailyMoods}
        selectedEntries={calendarEntries}
        onNew={() => openNew(selectedDate)}
        onEdit={openPreview}
        onFavorite={toggleFavorite}
      />
    );
  else if (tab === "memories" && !premium)
    content = <MemoriesTeaser t={t} c={c} rtl={rtl} />;
  else if (tab === "memories")
    content = (
      <MemoriesScreen
        runExternal={lock.runExternal}
        db={db}
        t={t}
        c={c}
        rtl={rtl}
        language={language}
        calendar={effectiveCalendar}
        refreshKey={entries}
        entries={entries}
        dailyMoods={dailyMoods}
        today={today}
        onOpenEntry={openEntryById}
        previewOpen={previewId != null}
        onChanged={refresh}
        insets={insets}
      />
    );
  else
    content = (
      <InsightsScreen
        t={t}
        c={c}
        rtl={rtl}
        language={language}
        calendar={effectiveCalendar}
        today={today}
        entries={entries}
        dailyMoods={dailyMoods}
        premium={premium}
      />
    );

  const dockLabels = {
    home: t.home,
    calendar: t.calendar,
    memories: t.memories,
    insights: t.insights,
    settings: t.settings,
  };

  // While locked nothing of the journal is rendered (this also closes any open editor/popup).
  // (hooks must come before the early returns below)
  const openPremium = () => {
    setPremiumAsk(null);
    setEditorVisible(false);
    setNotebooksOpen(false); // a full-screen modal would otherwise stay on top of the Plus page
    setPreviewId(null);
    setTab("home");
    if (loginFirstRef.current) {
      setPremiumAfterLogin(true);
      setSubScreen("account");
    } else setSubScreen("premium");
    setSettingsOpen(true);
  };
  const premiumCtx = useMemo(
    () => ({ premium, request: setPremiumAsk, openPremium }),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [premium],
  );
  const promptNode = (
    <PremiumPrompt
      feature={premiumAsk}
      onClose={() => setPremiumAsk(null)}
      onSee={openPremium}
      canOpen={!showOnboarding}
      t={t}
      c={c}
      rtl={rtl}
    />
  );

  if (!lock.ready || !splashDone) return <SplashScreen label={t.preparing} name={t.appName} tagline={t.appTagline} fa={language === "fa"} showText={languageKnown} />;
  if (lock.locked)
    return (
      <View style={[styles.safeRoot, { backgroundColor: c.bg }]}>
        <ExpoStatusBar
          style={dark ? "light" : "dark"}
          backgroundColor={c.bg}
          translucent={false}
        />
        <LockScreen lock={lock} t={t} c={c} rtl={rtl} insets={insets} />
      </View>
    );

  if (!ready) return <SplashScreen label={t.preparing} name={t.appName} tagline={t.appTagline} fa={language === "fa"} showText={languageKnown} />;

  if (showOnboarding && ready)
    return (
      <PremiumContext.Provider value={premiumCtx}>
        <View style={[styles.safeRoot, { backgroundColor: c.bg }]}>
          <ExpoStatusBar
            style={dark ? "light" : "dark"}
            backgroundColor={c.bg}
            translucent={false}
          />
          <OnboardingScreen
            db={db}
            t={t}
            c={c}
            rtl={rtl}
            insets={insets}
            runExternal={lock.runExternal}
            lock={lock}
            language={language}
            changeLanguage={changeLanguage}
            calendarType={calendarType}
            changeCalendar={changeCalendar}
            appearance={appearance}
            setAppearance={changeAppearance}
            theme={theme}
            setTheme={changeTheme}
            dark={dark}
            onFinish={() => {
              persistSetting("onboardingDone", true);
              setShowOnboarding(false);
            }}
          />
          {promptNode}
        </View>
      </PremiumContext.Provider>
    );

  return (
    <PremiumContext.Provider value={premiumCtx}>
      <View
        style={[
          styles.safeRoot,
          { backgroundColor: c.bg, paddingTop: insets.top },
        ]}
      >
        <ExpoStatusBar
          style={dark ? "light" : "dark"}
          backgroundColor={c.bg}
          translucent={false}
        />
        <View
          style={[
            styles.appFrame,
            isTablet && styles.tabletFrame,
            { backgroundColor: c.bg, paddingBottom: isTablet ? 24 : 0 },
          ]}
        >
          <View style={appStyles}>
            {topBar}
            <View
              style={[
                styles.bodyRow,
                isLandscapeTablet && styles.landscapeBody,
                rtl && isLandscapeTablet && styles.rowReverse,
              ]}
            >
              {isLandscapeTablet && (
                <View style={{ width: 88, flexShrink: 0 }} />
              )}
              {isLandscapeTablet && (
                <Dock
                  activeTab={settingsOpen ? "settings" : tab}
                  onTabPress={openTab}
                  colors={c}
                  vertical
                  safeBottom={insets.bottom}
                  rtl={rtl}
                  labels={dockLabels}
                />
              )}
              <View
                style={[
                  styles.contentArea,
                  {
                    paddingHorizontal: pagePadding,
                    maxWidth: contentWidth,
                    // Portrait: content runs to the bottom edge and the dock floats over it
                    // (each page's ScrollView adds the dock clearance itself).
                    paddingBottom: isLandscapeTablet ? 24 + insets.bottom : 0,
                  },
                ]}
              >
                {advancedMotion ? (
                  // advanced: old page fades out, then the new page is placed, then it animates in
                  <ScreenTransition screenKey={screenKey} dir={nav.dir} rtl={rtl}>
                    <BottomInsetContext.Provider
                      value={isLandscapeTablet ? 0 : 96 + insets.bottom}
                    >
                      {content}
                    </BottomInsetContext.Provider>
                  </ScreenTransition>
                ) : (
                  <Animated.View
                    key={screenKey}
                    entering={fadeIn(0, 240)}
                    style={{ flex: 1 }}
                  >
                    <BottomInsetContext.Provider
                      value={isLandscapeTablet ? 0 : 96 + insets.bottom}
                    >
                      {content}
                    </BottomInsetContext.Provider>
                  </Animated.View>
                )}
              </View>
            </View>
            {!editorVisible && !isLandscapeTablet && (
              <Dock
                activeTab={settingsOpen ? "" : tab}
                onTabPress={openTab}
                colors={c}
                rtl={rtl}
                safeBottom={insets.bottom}
                labels={dockLabels}
              />
            )}
            {undo && (
              <Animated.View
                entering={slideInUp()}
                exiting={slideOutDown()}
                accessibilityLiveRegion="polite"
                style={[
                  styles.undoBar,
                  {
                    backgroundColor: c.ink,
                    bottom: (isLandscapeTablet ? 90 : 160) + insets.bottom,
                  },
                  rtl && styles.rowReverse,
                ]}
              >
                <Text style={{ color: c.paper, fontSize: 12, flex: 1 }}>
                  {t.entryDeleted}
                </Text>
                <Pressable
                  onPress={undoDelete}
                  accessibilityRole="button"
                  style={styles.undoButton}
                >
                  <Text
                    style={{ color: c.sage, fontWeight: "700", fontSize: 12 }}
                  >
                    {t.undo}
                  </Text>
                </Pressable>
              </Animated.View>
            )}
            {!settingsOpen &&
              ready &&
              !loadError &&
              tab !== "memories" &&
              tab !== "insights" && (
                <PressableScale
                  entering={zoomIn(250)}
                  scaleTo={0.9}
                  onPress={() =>
                    openNew(tab === "calendar" ? selectedDate : today)
                  }
                  style={[
                    styles.floatingAdd,
                    {
                      backgroundColor: c.accent,
                      bottom: (isLandscapeTablet ? 25 : 92) + insets.bottom,
                      right: rtl ? undefined : isTablet ? 34 : 20,
                      left: rtl ? (isTablet ? 34 : 20) : undefined,
                    },
                  ]}
                  accessibilityLabel={t.newEntry}
                >
                  <Plus size={23} color={c.onAccent} />
                </PressableScale>
              )}
          </View>
        </View>
        <EntryPreview
          visible={Boolean(previewEntry) && !editorVisible}
          entry={previewEntry}
          db={db}
          onClose={() => setPreviewId(null)}
          onEdit={openEdit}
          t={t}
          c={c}
          rtl={rtl}
          language={language}
          calendar={effectiveCalendar}
          insets={insets}
          num={numberFormatter(language)}
        />
        <EditorModal
          runExternal={lock.runExternal}
          visible={editorVisible}
          entry={editing}
          initialDate={editorDate}
          onClose={closeEditor}
          onChanged={refresh}
          onDeleted={onEntryDeleted}
          allTags={allTags}
          notebooks={notebooks}
          defaultNotebookId={filters.notebookId > 0 ? filters.notebookId : 0}
          t={t}
          c={c}
          rtl={rtl}
          language={language}
          calendar={effectiveCalendar}
          dark={dark}
          insets={insets}
        />
        <NotebooksModal
          visible={notebooksOpen}
          onClose={() => setNotebooksOpen(false)}
          db={db}
          notebooks={notebooks}
          defaultCount={entries.filter((e) => !e.notebook_id).length}
          onChanged={refresh}
          t={t}
          c={c}
          rtl={rtl}
        />
        <CapsuleArrived
          items={capsulePopupItems}
          onView={viewArrived}
          onLater={() => markCapsulesSeen(capsulePopupItems.map((e) => e.id))}
          t={t}
          c={c}
          rtl={rtl}
          num={numberFormatter(language)}
        />
        <PremiumCongrats visible={congratsOpen} onClose={account.dismissPayment} t={t} c={c} rtl={rtl} />
        <DialogHost t={t} c={c} rtl={rtl} />
        {promptNode}
      </View>
    </PremiumContext.Provider>
  );
}

function HomeScreen({
  t,
  c,
  rtl,
  language,
  calendar,
  today,
  dailyMood,
  onMood,
  onNew,
  search,
  setSearch,
  filters,
  setFilters,
  tags,
  hasCapsules,
  notebooks,
  onManageNotebooks,
  announcement,
  onCloseAnnouncement,
  entries,
  isSearching,
  onEdit,
  onFavorite,
  isTablet,
}) {
  const stories = useMemo(
    () => buildStories(entries, today, calendar),
    [entries, today, calendar],
  );
  const [storyGroup, setStoryGroup] = useState(null);
  const db = useSQLiteContext();
  const insets = useSafeAreaInsets();
  const todayLabel = formatDateKey(today, language, calendar, {
    weekday: "long",
    month: "long",
    day: "numeric",
  });
  const moodOptions = (
    <View style={[styles.moodOptions, rtl && styles.rowReverse]}>
      {MOODS.map((mood) => (
        <PressableScale
          key={mood.key}
          onPress={() => onMood(mood.key)}
          accessibilityRole="button"
          accessibilityState={{ selected: dailyMood === mood.key }}
          style={[
            styles.moodOption,
            {
              backgroundColor:
                dailyMood === mood.key
                  ? c.card
                  : isLightPalette(c)
                    ? "#FFFFFF80"
                    : c.card,
              borderColor: dailyMood === mood.key ? c.sageDark : "transparent",
            },
          ]}
        >
          <Pop active={dailyMood === mood.key}>
            <MoodFace mood={mood.key} size={30} />
          </Pop>
          <Text
            numberOfLines={1}
            style={[
              styles.moodLabel,
              { color: dailyMood === mood.key ? c.sageDark : c.muted },
            ]}
          >
            {t[mood.key]}
          </Text>
        </PressableScale>
      ))}
    </View>
  );
  return (
    <ScrollView
      keyboardShouldPersistTaps="always"
      keyboardDismissMode="none"
      contentContainerStyle={styles.pageContent}
    >
      <View
        style={[
          styles.homeGrid,
          isTablet && styles.tabletHomeGrid,
          rtl && isTablet && styles.rowReverse,
        ]}
      >
        <View style={styles.homeColumn}>
          {announcement ? <AnnouncementCard text={announcement.text} onClose={onCloseAnnouncement} t={t} c={c} rtl={rtl} /> : null}
          {!isSearching && (
            <StoriesRow
              groups={stories}
              db={db}
              onOpen={setStoryGroup}
              t={t}
              c={c}
              rtl={rtl}
            />
          )}
          <StoryViewer
            group={storyGroup}
            db={db}
            onClose={() => setStoryGroup(null)}
            onOpenEntry={onEdit}
            t={t}
            c={c}
            rtl={rtl}
            language={language}
            calendar={calendar}
            insets={insets}
          />
          <Animated.View
            entering={fadeInDown(0)}
            style={[styles.welcomeRow, rtl && styles.rowReverse]}
          >
            <View style={{ flex: 1 }}>
              <Text style={[styles.eyebrow, { color: c.muted }]}>
                {todayLabel.toLocaleUpperCase(
                  language === "tr"
                    ? "tr-TR"
                    : language === "fa"
                      ? "fa-IR"
                      : "en-US",
                )}{" "}
                <Text style={{ color: "#B5C5AC" }}>·</Text>
              </Text>
              <Text
                style={[
                  styles.heroTitle,
                  { color: c.ink, textAlign: rtl ? "right" : "left" },
                ]}
              >
                {t.greeting}
              </Text>
              <Text
                style={[
                  styles.subheading,
                  { color: c.muted, textAlign: rtl ? "right" : "left" },
                ]}
              >
                {t.subtitle}
              </Text>
            </View>
            <CatImage source={HOME_CAT} width={isTablet ? 230 : 150} />
          </Animated.View>
          <Animated.View
            entering={fadeInDown(70)}
            style={[
              styles.moodCard,
              {
                backgroundColor: fieldBg(c),
                borderColor: c.line,
              },
            ]}
          >
            <View style={[styles.sectionHeading, rtl && styles.rowReverse]}>
              <View
                style={[styles.sectionHeadingLeft, rtl && styles.rowReverse]}
              >
                <View
                  style={[
                    styles.sectionIcon,
                    { backgroundColor: c.sage, color: c.sageDark },
                  ]}
                >
                  <Sparkles size={16} color={c.sageDark} />
                </View>
                <Text style={[styles.sectionTitle, { color: c.ink }]}>
                  {t.todayMood}
                </Text>
              </View>
              <Text style={{ color: c.muted }}>♡</Text>
            </View>
            {moodOptions}
          </Animated.View>
          {!isSearching && (
            <Animated.View
              entering={fadeInDown(140)}
              style={[
                styles.writeCard,
                { backgroundColor: c.write, borderColor: c.line },
                rtl && styles.rowReverse,
              ]}
            >
              <View style={{ flex: 1 }}>
                <Text style={[styles.writeKicker, { color: c.muted }]}>
                  {t.writeKicker}
                </Text>
                <Text
                  style={[
                    styles.writeTitle,
                    { color: c.ink, textAlign: rtl ? "right" : "left" },
                  ]}
                >
                  {t.write} <Text style={{ color: "#B89C85" }}>✧</Text>
                </Text>
                <Text
                  style={[
                    styles.writeHint,
                    { color: c.muted, textAlign: rtl ? "right" : "left" },
                  ]}
                >
                  {t.prompt}
                </Text>
              </View>
              <Pressable
                onPress={onNew}
                style={[styles.primaryButton, { backgroundColor: c.accent }]}
              >
                <PenLine size={16} color="#FFFFFF" />
                <Text style={styles.primaryButtonText}>{t.newEntry}</Text>
              </Pressable>
              <Text style={styles.flowerA}>✿</Text>
              <Text style={styles.flowerB}>✧</Text>
            </Animated.View>
          )}
        </View>
        <View style={styles.homeColumn}>
          <View style={[styles.recentHeading, rtl && styles.rowReverse]}>
            <View>
              <Text style={[styles.recentTitle, { color: c.ink }]}>
                {isSearching ? t.search : t.recent}
              </Text>
            </View>
            <Text
              style={[
                styles.countPill,
                { color: c.muted, backgroundColor: c.accentSoft },
              ]}
            >
              {entries.length}
            </Text>
          </View>
          <View
            style={[
              styles.searchBox,
              {
                backgroundColor: fieldBg(c),
                borderColor: c.line,
              },
              rtl && styles.rowReverse,
            ]}
          >
            <Search size={17} color={c.muted} />
            <TextInput
              value={search}
              onChangeText={setSearch}
              placeholder={t.search}
              placeholderTextColor={c.muted}
              style={[
                styles.searchInput,
                { color: c.ink, textAlign: rtl ? "right" : "left" },
              ]}
              returnKeyType="search"
              autoCorrect={false}
              autoCapitalize="none"
              underlineColorAndroid="transparent"
              blurOnSubmit={false}
            />
          </View>
          <NotebookBar
            notebooks={notebooks}
            value={filters.notebookId}
            onChange={(id) => setFilters({ ...filters, notebookId: id })}
            onManage={onManageNotebooks}
            t={t}
            c={c}
            rtl={rtl}
          />
          <FilterBar
            filters={filters}
            setFilters={setFilters}
            tags={tags}
            hasCapsules={hasCapsules}
            t={t}
            c={c}
            rtl={rtl}
          />
          {entries.length ? (
            <EntryList
              entries={entries.slice(0, isSearching ? 50 : 6)}
              t={t}
              c={c}
              language={language}
              calendar={calendar}
              rtl={rtl}
              onEdit={onEdit}
              onFavorite={onFavorite}
            />
          ) : (
            <EmptyState
              c={c}
              title={isSearching ? t.noResults : t.noEntries}
              hint={isSearching ? t.noResultsHint : t.noEntriesHint}
              icon={isSearching ? Search : BookOpen}
            />
          )}
        </View>
      </View>
    </ScrollView>
  );
}

function CalendarScreen({
  t,
  c,
  rtl,
  language,
  calendar,
  calendarData,
  calendarMonth,
  setCalendarMonth,
  selectedDate,
  setSelectedDate,
  today,
  entries,
  dailyMoods,
  selectedEntries,
  onNew,
  onEdit,
  onFavorite,
}) {
  const entryDates = useMemo(
    () => new Set(entries.map((entry) => entry.journal_date)),
    [entries],
  );
  const previous = () =>
    setCalendarMonth((current) =>
      shiftCalendarMonth(current.year, current.month, -1),
    );
  const next = () =>
    setCalendarMonth((current) =>
      shiftCalendarMonth(current.year, current.month, 1),
    );
  const localeTag =
    language === "fa" ? "fa-IR" : language === "tr" ? "tr-TR" : "en-US";
  // Which way did the month change (for the slide)?
  const monthIdx = calendarMonth.year * 12 + calendarMonth.month;
  const lastMonthIdx = useRef(monthIdx);
  const monthDir = monthIdx >= lastMonthIdx.current ? 1 : -1;
  useEffect(() => {
    lastMonthIdx.current = monthIdx;
  }, [monthIdx]);
  return (
    <ScrollView contentContainerStyle={styles.pageContent}>
      <Text style={[styles.pageTitle, { color: c.ink }]}>{t.calendar}</Text>
      <View
        style={[
          styles.calendarCard,
          { backgroundColor: c.card, borderColor: c.line },
        ]}
      >
        <View style={styles.calendarHeader}>
          <Pressable
            onPress={previous}
            style={[
              styles.calendarArrow,
              { backgroundColor: c.paper, borderColor: c.line },
            ]}
          >
            <ChevronLeft size={18} color={c.ink} />
          </Pressable>
          <Animated.View key={`ml-${monthIdx}`} entering={adv(monthIn(monthDir, rtl))}>
            <Text style={[styles.calendarMonth, { color: c.ink }]}>
              {calendarData.monthLabel}
            </Text>
          </Animated.View>
          <Pressable
            onPress={next}
            style={[
              styles.calendarArrow,
              { backgroundColor: c.paper, borderColor: c.line },
            ]}
          >
            <ChevronRight size={18} color={c.ink} />
          </Pressable>
        </View>
        <View style={[styles.weekdayRow, rtl && styles.rowReverse]}>
          {calendarData.weekdays.map((day, index) => (
            <View key={`${day}-${index}`} style={styles.weekdayCell}>
              <Text style={[styles.weekdayText, { color: c.muted }]}>
                {day}
              </Text>
            </View>
          ))}
        </View>
        <Animated.View key={`md-${monthIdx}`} entering={adv(monthIn(monthDir, rtl))} style={[styles.calendarDays, rtl && styles.rowReverse]}>
          {calendarData.cells.map((day, index) => {
            if (day === null)
              return (
                <View key={`blank-${index}`} style={styles.calendarDayCell} />
              );
            const key = calendarDateKey(
              calendarMonth.year,
              calendarMonth.month,
              day,
              calendar,
            );
            const selected = selectedDate === key;
            const isToday = today === key;
            const hasEntry = entryDates.has(key);
            const dayMood = MOODS.find((m) => m.key === dailyMoods[key]);
            const dayText = new Intl.NumberFormat(localeTag, {
              useGrouping: false,
            }).format(day);
            return (
              <Pressable
                key={key}
                onPress={() => setSelectedDate(key)}
                style={[
                  styles.calendarDayCell,
                  selected && {
                    backgroundColor: c.sage,
                    borderColor: c.sageDark,
                  },
                  isToday && !selected && { borderColor: c.rose },
                ]}
                accessibilityRole="button"
                accessibilityState={{ selected }}
                accessibilityLabel={`${formatDateKey(key, language, calendar, {
                  dateStyle: "full",
                })}${dayMood ? `, ${t[dayMood.key]}` : ""}${hasEntry ? `, ${t.entries}` : ""}`}
              >
                <Text
                  style={[
                    styles.dayNumber,
                    { color: selected ? c.sageDark : c.ink },
                  ]}
                >
                  {dayText}
                </Text>
                <View style={styles.dayMarks}>
                  {dayMood ? <MoodFace mood={dayMood.key} size={13} /> : null}
                  {hasEntry ? (
                    <View
                      style={[styles.dayDot, { backgroundColor: c.accent }]}
                    />
                  ) : null}
                </View>
              </Pressable>
            );
          })}
        </Animated.View>
        <Text style={[styles.calendarNote, { color: c.muted }]}>
          {t.selectedDate ||
            (language === "fa"
              ? "تاریخ انتخاب‌شده"
              : language === "tr"
                ? "Seçilen tarih"
                : "Selected date")}
          :{" "}
          {formatDateKey(selectedDate, language, calendar, {
            dateStyle: "long",
          })}
        </Text>
        {dailyMoods[selectedDate] ? (
          <Text
            style={[styles.calendarNote, { color: c.sageDark, marginTop: 4 }]}
          >
            {t.dailyMoodLabel}: {t[dailyMoods[selectedDate]]}
          </Text>
        ) : null}
      </View>
      <View style={[styles.recentHeading, rtl && styles.rowReverse]}>
        <View>
          <Text style={[styles.eyebrow, { color: c.muted }]}>
            {formatDateKey(selectedDate, language, calendar, {
              dateStyle: "long",
            })}
          </Text>
          <Text style={[styles.recentTitle, { color: c.ink }]}>
            {t.entriesForDate || t.recent}
          </Text>
        </View>
      </View>
      {selectedEntries.length ? (
        <EntryList
          entries={selectedEntries}
          t={t}
          c={c}
          language={language}
          calendar={calendar}
          rtl={rtl}
          onEdit={onEdit}
          onFavorite={onFavorite}
        />
      ) : (
        <Animated.View key={`empty-${selectedDate}`} entering={adv(fadeIn(0, 240))}>
          <EmptyState
            c={c}
            title={t.emptyCalendar}
            hint={t.noEntriesHint}
            icon={BookOpen}
          />
        </Animated.View>
      )}
    </ScrollView>
  );
}

function EntryList({
  entries,
  t,
  c,
  language,
  calendar,
  rtl,
  onEdit,
  onFavorite,
}) {
  const num = numberFormatter(language);
  return (
    <View style={styles.entryList}>
      {entries.map((entry, index) => (
        <Animated.View
          key={entry.id}
          entering={fadeInDown(stagger(index))}
          exiting={adv(fadeOut())}
          layout={listLayout()}
          style={[
            styles.entryCard,
            { backgroundColor: c.card, borderColor: c.line },
            rtl && styles.rowReverse,
          ]}
        >
          <PressableScale
            scaleTo={0.985}
            onPress={() => onEdit(entry)}
            style={{ flex: 1 }}
          >
            <Text
              style={[
                styles.entryDate,
                { color: c.muted, textAlign: rtl ? "right" : "left" },
              ]}
            >
              {formatDateKey(entry.journal_date, language, calendar, {
                dateStyle: "medium",
              })}
            </Text>
            <Text
              numberOfLines={1}
              style={[
                styles.entryTitle,
                { color: c.ink, textAlign: rtl ? "right" : "left" },
              ]}
            >
              {entry.title || entry.body?.slice(0, 52) || t.noTitle}
            </Text>
            {entry.locked ? (
              <View style={[styles.metaItem, rtl && styles.rowReverse, { marginTop: 2 }]}>
                <Lock size={12} color={c.sageDark} />
                <Text numberOfLines={1} style={{ color: c.sageDark, fontSize: 11, fontWeight: "600" }}>
                  {fmt(t.capsuleOpensOn, {
                    date: formatDateKey(dateKey(new Date(entry.unlock_at)), language, calendar, { dateStyle: "medium" }),
                  })}
                </Text>
              </View>
            ) : (
              <Text
                numberOfLines={1}
                style={[
                  styles.entryBody,
                  { color: c.muted, textAlign: rtl ? "right" : "left" },
                ]}
              >
                {entry.body}
              </Text>
            )}
            {entry.tags?.length ? (
              <Text
                numberOfLines={1}
                style={[
                  styles.entryTags,
                  { color: c.sageDark, textAlign: rtl ? "right" : "left" },
                ]}
              >
                {entry.tags.map((tag) => `#${tag.name}`).join("  ")}
              </Text>
            ) : null}
            {entry.attachmentCount ||
            entry.location ||
            entry.emotions?.length ? (
              <View style={[styles.entryMeta, rtl && styles.rowReverse]}>
                {entry.attachmentCount ? (
                  <View style={[styles.metaItem, rtl && styles.rowReverse]}>
                    <ImageIcon size={11} color={c.muted} />
                    <Text style={{ color: c.muted, fontSize: 10 }}>
                      {num(entry.attachmentCount)}
                    </Text>
                  </View>
                ) : null}
                {entry.location ? (
                  <View
                    style={[
                      styles.metaItem,
                      rtl && styles.rowReverse,
                      { flexShrink: 1 },
                    ]}
                  >
                    <MapPin size={11} color={c.muted} />
                    <Text
                      numberOfLines={1}
                      style={{ color: c.muted, fontSize: 10, flexShrink: 1 }}
                    >
                      {entry.location.name || entry.location.address || ""}
                    </Text>
                  </View>
                ) : null}
                {(entry.emotions || []).slice(0, 4).map((em) => (
                  <Text key={em.key} style={{ fontSize: 11 }}>
                    {EMOTIONS.find((x) => x.key === em.key)?.face}
                  </Text>
                ))}
              </View>
            ) : null}
          </PressableScale>
          {entry.pinned ? (
            <Pin size={14} color={c.sageDark} fill={c.sageDark} />
          ) : null}
          {entry.mood ? <MoodFace mood={entry.mood} size={22} /> : null}
          <PressableScale
            scaleTo={0.8}
            onPress={() => onFavorite(entry)}
            style={styles.entryAction}
            accessibilityLabel={entry.favorite ? t.removeFavorite : t.favorite}
          >
            <Pop active={Boolean(entry.favorite)}>
              <Star
                size={17}
                color={entry.favorite ? "#B78E57" : c.muted}
                fill={entry.favorite ? "#B78E57" : "transparent"}
              />
            </Pop>
          </PressableScale>
        </Animated.View>
      ))}
    </View>
  );
}

// Search/filter field background: a soft tint of the accent in light mode, the card colour in dark mode.
function fieldBg(c) {
  return isLightPalette(c) ? c.accentSoft : c.card;
}

export default function App() {
  return (
    <SafeAreaProvider>
      <SQLiteProvider databaseName="kitty-journal.db" onInit={runMigrations}>
        <AccountProvider>
          <AppShell />
        </AccountProvider>
      </SQLiteProvider>
    </SafeAreaProvider>
  );
}

const styles = StyleSheet.create({
  safeRoot: { flex: 1 },
  appFrame: { flex: 1, alignItems: "center" },
  tabletFrame: { paddingHorizontal: 22, paddingTop: 18 },
  mainPanel: {
    flex: 1,
    overflow: "hidden",
    borderWidth: 0,
    borderRadius: 0,
    paddingBottom: 0,
  },
  tabletPanel: {
    borderWidth: 1,
    borderRadius: 30,
    shadowColor: "#4C3C25",
    shadowOffset: { width: 0, height: 18 },
    shadowOpacity: 0.1,
    shadowRadius: 34,
    elevation: 3,
  },
  topBar: {
    height: 66,
    paddingHorizontal: 20,
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
  brandLogo: { width: 34, height: 34, borderRadius: 9 },
  brandIcon: {
    width: 31,
    height: 31,
    borderRadius: 10,
    alignItems: "center",
    justifyContent: "center",
  },
  brand: { fontSize: 17, fontWeight: "700", letterSpacing: -0.4 },
  datePill: {
    fontSize: 10,
    letterSpacing: 0.3,
    borderRadius: 99,
    paddingVertical: 7,
    paddingHorizontal: 10,
  },
  topIcon: {
    width: 37,
    height: 37,
    borderRadius: 12,
    alignItems: "center",
    justifyContent: "center",
  },
  bodyRow: { flex: 1, flexDirection: "row", justifyContent: "center" },
  landscapeBody: { justifyContent: "flex-start" },
  contentArea: { width: "100%", flex: 1, minWidth: 0, alignSelf: "center" },
  loading: { flex: 1, alignItems: "center", justifyContent: "center" },
  pageContent: { paddingTop: 25, paddingBottom: 22, gap: 14 },
  homeGrid: { gap: 0 },
  tabletHomeGrid: { flexDirection: "row", alignItems: "flex-start", gap: 24 },
  homeColumn: { flex: 1, minWidth: 0 },
  welcomeRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 10,
    minHeight: 106,
  },
  eyebrow: {
    fontSize: 10,
    letterSpacing: 1.6,
    fontWeight: "700",
    marginBottom: 9,
  },
  heroTitle: {
    fontFamily: Platform.select({
      ios: "Georgia",
      android: "serif",
      default: "Georgia",
    }),
    fontSize: 29,
    lineHeight: 36,
    fontWeight: "500",
    letterSpacing: -0.7,
    maxWidth: 380,
  },
  subheading: { fontSize: 12, marginTop: 10, lineHeight: 18 },
  moodCard: {
    marginTop: 22,
    shadowColor: "#4C3C25",
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.06,
    shadowRadius: 10,
    elevation: 1,
    borderWidth: 1,
    borderRadius: 19,
    paddingVertical: 18,
    paddingHorizontal: 18,
  },
  sectionHeading: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 8,
  },
  sectionHeadingLeft: {
    flexDirection: "row",
    alignItems: "center",
    gap: 9,
    flex: 1,
  },
  sectionIcon: {
    width: 28,
    height: 28,
    borderRadius: 9,
    alignItems: "center",
    justifyContent: "center",
  },
  sectionTitle: { fontSize: 13, fontWeight: "700" },
  moodOptions: { flexDirection: "row", gap: 7, marginTop: 16 },
  rowReverse: { flexDirection: "row-reverse" },
  moodOption: {
    flex: 1,
    minWidth: 0,
    minHeight: 69,
    borderWidth: 1,
    borderRadius: 13,
    alignItems: "center",
    justifyContent: "center",
    paddingVertical: 8,
    paddingHorizontal: 2,
    gap: 6,
  },
  moodEmoji: { fontSize: 20 },
  moodLabel: { fontSize: 9, fontWeight: "600", textAlign: "center" },
  writeCard: {
    position: "relative",
    overflow: "hidden",
    marginTop: 16,
    minHeight: 128,
    borderWidth: 1,
    borderRadius: 19,
    paddingVertical: 19,
    paddingHorizontal: 20,
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
  },
  writeKicker: { fontSize: 9, letterSpacing: 0.8, marginBottom: 6 },
  writeTitle: {
    fontFamily: Platform.select({
      ios: "Georgia",
      android: "serif",
      default: "Georgia",
    }),
    fontSize: 23,
    fontWeight: "500",
  },
  writeHint: { fontSize: 11, lineHeight: 17, marginTop: 7 },
  primaryButton: {
    borderRadius: 12,
    paddingHorizontal: 12,
    paddingVertical: 11,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 7,
    elevation: 2,
  },
  primaryButtonText: { color: "#FFFFFF", fontSize: 10, fontWeight: "700" },
  flowerA: {
    position: "absolute",
    right: 14,
    top: -18,
    fontSize: 39,
    color: "#E7D3C4",
  },
  flowerB: {
    position: "absolute",
    right: 90,
    bottom: -20,
    fontSize: 30,
    color: "#E7D3C4",
  },
  recentHeading: {
    flexDirection: "row",
    alignItems: "flex-end",
    justifyContent: "space-between",
    marginTop: 27,
    marginBottom: 12,
    gap: 10,
  },
  recentTitle: {
    fontFamily: Platform.select({
      ios: "Georgia",
      android: "serif",
      default: "Georgia",
    }),
    fontSize: 23,
    fontWeight: "500",
  },
  countPill: {
    overflow: "hidden",
    borderRadius: 99,
    paddingVertical: 5,
    paddingHorizontal: 9,
    fontSize: 10,
  },
  searchBox: {
    minHeight: 42,
    borderWidth: 1,
    borderRadius: 11,
    paddingHorizontal: 11,
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    marginBottom: 11,
  },
  searchInput: { flex: 1, minWidth: 0, paddingVertical: 9, fontSize: 12 },
  entryList: { gap: 9 },
  entryCard: {
    shadowColor: "#4C3C25",
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.06,
    shadowRadius: 10,
    elevation: 1,
    borderWidth: 1,
    borderRadius: 14,
    paddingVertical: 12,
    paddingHorizontal: 13,
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
  },
  entryDate: { fontSize: 9, letterSpacing: 0.25, marginBottom: 5 },
  entryTitle: {
    fontFamily: Platform.select({
      ios: "Georgia",
      android: "serif",
      default: "Georgia",
    }),
    fontSize: 15,
    fontWeight: "500",
  },
  entryBody: { fontSize: 10, marginTop: 5 },
  entryMood: { fontSize: 17 },
  entryAction: {
    width: 31,
    height: 31,
    borderRadius: 9,
    alignItems: "center",
    justifyContent: "center",
  },
  pageTitle: {
    fontFamily: Platform.select({
      ios: "Georgia",
      android: "serif",
      default: "Georgia",
    }),
    fontSize: 29,
    fontWeight: "500",
    marginTop: -4,
    marginBottom: 6,
  },
  calendarCard: { borderWidth: 1, borderRadius: 19, padding: 15, marginTop: 8 },
  calendarHeader: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    marginBottom: 15,
  },
  calendarArrow: {
    width: 35,
    height: 35,
    borderRadius: 11,
    borderWidth: 1,
    alignItems: "center",
    justifyContent: "center",
  },
  calendarMonth: { fontSize: 16, fontWeight: "700" },
  weekdayRow: { flexDirection: "row", marginBottom: 7 },
  weekdayCell: { flex: 1, alignItems: "center", paddingVertical: 6 },
  weekdayText: { fontSize: 10, fontWeight: "700" },
  calendarDays: { flexDirection: "row", flexWrap: "wrap" },
  calendarDayCell: {
    width: `${100 / 7}%`,
    minHeight: 43,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: "transparent",
    alignItems: "center",
    justifyContent: "center",
    marginBottom: 2,
  },
  dayNumber: { fontSize: 12, fontWeight: "600" },
  dayDot: { width: 4, height: 4, borderRadius: 2, marginTop: 3 },
  dayDotPlaceholder: { height: 7, marginTop: 3 },
  calendarNote: { fontSize: 10, textAlign: "center", marginTop: 10 },
  smallAddButton: {
    width: 35,
    height: 35,
    borderRadius: 12,
    alignItems: "center",
    justifyContent: "center",
  },
  insightGrid: { flexDirection: "row", gap: 9, marginTop: 10 },
  insightCard: {
    flex: 1,
    borderWidth: 1,
    borderRadius: 14,
    paddingVertical: 14,
    paddingHorizontal: 11,
    gap: 8,
  },
  statNumber: { fontSize: 25, fontWeight: "500" },
  statLabel: { fontSize: 10 },
  settingGroup: {
    borderWidth: 1,
    borderRadius: 15,
    padding: 16,
    gap: 12,
    marginTop: 13,
  },
  settingTitle: { fontSize: 13, fontWeight: "700" },
  settingNote: { fontSize: 11, lineHeight: 17, marginTop: 5 },
  entryMeta: {
    flexDirection: "row",
    alignItems: "center",
    flexWrap: "wrap",
    gap: 10,
    marginTop: 6,
  },
  metaItem: { flexDirection: "row", alignItems: "center", gap: 4 },
  entryTags: { fontSize: 10, marginTop: 5, fontWeight: "600" },
  dayMarks: {
    minHeight: 11,
    marginTop: 1,
    flexDirection: "row",
    alignItems: "center",
    gap: 2,
  },
  dayMoodFace: { fontSize: 9 },
  distRow: { flexDirection: "row", alignItems: "center", gap: 8 },
  distFace: { fontSize: 16, width: 22, textAlign: "center" },
  distLabel: { fontSize: 10, width: 58 },
  distTrack: { flex: 1, height: 8, borderRadius: 4, overflow: "hidden" },
  distFill: { height: 8, borderRadius: 4 },
  distCount: {
    fontSize: 11,
    fontWeight: "600",
    minWidth: 22,
    textAlign: "center",
  },
  undoBar: {
    position: "absolute",
    left: 16,
    right: 16,
    borderRadius: 14,
    paddingVertical: 10,
    paddingHorizontal: 16,
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    elevation: 8,
    zIndex: 40,
  },
  undoButton: {
    paddingVertical: 6,
    paddingHorizontal: 8,
    minHeight: 32,
    justifyContent: "center",
  },
  floatingAdd: {
    position: "absolute",
    width: 48,
    height: 48,
    borderRadius: 16,
    alignItems: "center",
    justifyContent: "center",
    shadowColor: "#556B4B",
    shadowOffset: { width: 0, height: 7 },
    shadowOpacity: 0.26,
    shadowRadius: 14,
    elevation: 9,
    zIndex: 35,
  },
});
