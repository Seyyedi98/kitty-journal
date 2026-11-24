// Android home-screen widgets (react-native-android-widget). Only simple layout
// primitives are allowed here; they are drawn natively, not by React Native.
// The same designs are mirrored in assets/widget-preview/*.png (the pictures shown in the widget picker).
import React from 'react';
import { FlexWidget, TextWidget } from 'react-native-android-widget';
import { monthData, todayData, weekData } from './widgetData';

const FILL = { height: 'match_parent', width: 'match_parent' };
const shell = (c, extra) => ({ ...FILL, backgroundColor: c.card, borderRadius: 28, borderWidth: 1, borderColor: c.line, ...extra });

/** 2x2: a soft card, the weekday on an accent pill, the day number in a round badge. */
export function TodayWidget({ now, language, calendar, c }) {
  const d = todayData({ now, language, calendar });
  return (
    <FlexWidget clickAction="OPEN_APP" style={shell(c, { padding: 10, flexDirection: 'column', alignItems: 'center', justifyContent: 'center' })}>
      <FlexWidget style={{ backgroundColor: c.accent, borderRadius: 14, paddingVertical: 4, paddingHorizontal: 16, alignItems: 'center', justifyContent: 'center' }}>
        <TextWidget text={d.weekday} style={{ fontSize: 13, fontWeight: '700', color: c.onAccent }} />
      </FlexWidget>
      <FlexWidget style={{ width: 66, height: 66, borderRadius: 33, backgroundColor: c.accentSoft, borderWidth: 2, borderColor: c.sage, alignItems: 'center', justifyContent: 'center', marginTop: 8, marginBottom: 6 }}>
        <TextWidget text={d.day} style={{ fontSize: 34, fontWeight: '800', color: c.accent }} />
      </FlexWidget>
      <TextWidget text={`${d.month} ${d.year}`} style={{ fontSize: 12, fontWeight: '600', color: c.muted }} />
    </FlexWidget>
  );
}

/** 4x4: month title, a weekday band and the days; today is a filled circle, weekends are tinted. */
export function MonthWidget({ now, language, calendar, c }) {
  const d = monthData({ now, language, calendar });
  return (
    <FlexWidget clickAction="OPEN_APP" style={shell(c, { padding: 12, flexDirection: 'column' })}>
      <FlexWidget style={{ width: 'match_parent', flexDirection: d.rtl ? 'row-reverse' : 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 4 }}>
        <TextWidget text={d.title} style={{ fontSize: 17, fontWeight: '800', color: c.ink }} />
        <TextWidget text="🐾" style={{ fontSize: 14 }} />
      </FlexWidget>
      <FlexWidget style={{ flexDirection: 'row', width: 'match_parent', marginTop: 8, backgroundColor: c.accentSoft, borderRadius: 12, paddingVertical: 5 }}>
        {d.weekdays.map((w, i) => (
          <FlexWidget key={i} style={{ flex: 1, alignItems: 'center' }}>
            <TextWidget text={w} style={{ fontSize: 11, fontWeight: '700', color: d.weekdayWeekend[i] ? c.accent : c.muted }} />
          </FlexWidget>
        ))}
      </FlexWidget>
      {d.weeks.map((week, r) => (
        <FlexWidget key={r} style={{ flexDirection: 'row', width: 'match_parent', flex: 1 }}>
          {week.map((cell, i) => (
            <FlexWidget key={i} style={{ flex: 1, alignItems: 'center', justifyContent: 'center' }}>
              {cell.blank ? null : cell.today ? (
                <FlexWidget style={{ width: 28, height: 28, borderRadius: 14, backgroundColor: c.accent, alignItems: 'center', justifyContent: 'center' }}>
                  <TextWidget text={cell.label} style={{ fontSize: 13, fontWeight: '800', color: c.onAccent }} />
                </FlexWidget>
              ) : (
                <TextWidget text={cell.label} style={{ fontSize: 13, fontWeight: cell.weekend ? '700' : '500', color: cell.weekend ? c.accent : c.ink }} />
              )}
            </FlexWidget>
          ))}
        </FlexWidget>
      ))}
    </FlexWidget>
  );
}

/** 4x2: today on one side, this week as a strip of little day pills (weekday on top, date below). */
export function WeekWidget({ now, language, calendar, c }) {
  const d = todayData({ now, language, calendar });
  const w = weekData({ now, language, calendar });
  const today = (
    <FlexWidget style={{ width: 100, height: 'match_parent', backgroundColor: c.accent, borderRadius: 22, padding: 6, alignItems: 'center', justifyContent: 'center' }}>
      <TextWidget text={d.weekday} style={{ fontSize: 12, fontWeight: '700', color: c.onAccent }} />
      <TextWidget text={d.day} style={{ fontSize: 40, fontWeight: '800', color: c.onAccent, marginTop: 2, marginBottom: 2 }} />
      <TextWidget text={d.month} style={{ fontSize: 12, fontWeight: '600', color: c.onAccent }} />
    </FlexWidget>
  );
  const strip = (
    <FlexWidget style={{ flex: 1, height: 'match_parent', flexDirection: 'column', justifyContent: 'center', paddingHorizontal: 8 }}>
      <TextWidget text={`${d.month} ${d.year}`} style={{ fontSize: 14, fontWeight: '800', color: c.ink, marginBottom: 8 }} />
      <FlexWidget style={{ flexDirection: 'row', width: 'match_parent' }}>
        {w.days.map((x, i) => (
          <FlexWidget key={i} style={{ flex: 1, alignItems: 'center', paddingHorizontal: 1 }}>
            <FlexWidget style={{ width: 'match_parent', alignItems: 'center', paddingVertical: 6, borderRadius: 14, backgroundColor: x.today ? c.accent : c.accentSoft }}>
              <TextWidget text={x.wd} style={{ fontSize: 11, fontWeight: '700', color: x.today ? c.onAccent : x.weekend ? c.accent : c.muted }} />
              <TextWidget text={x.label} style={{ fontSize: 15, fontWeight: '800', color: x.today ? c.onAccent : x.weekend ? c.accent : c.ink, marginTop: 4 }} />
            </FlexWidget>
          </FlexWidget>
        ))}
      </FlexWidget>
    </FlexWidget>
  );
  return (
    <FlexWidget clickAction="OPEN_APP" style={shell(c, { padding: 8, flexDirection: d.rtl ? 'row-reverse' : 'row', alignItems: 'center' })}>
      {today}
      {strip}
    </FlexWidget>
  );
}

export const WIDGET_NAMES = { today: 'KittyToday', week: 'KittyWeek', month: 'KittyMonth' };

/** Widget element for a widget name, painted with the app's current theme. */
export function widgetFor(name, props) {
  if (name === WIDGET_NAMES.month) return <MonthWidget {...props} />;
  if (name === WIDGET_NAMES.week) return <WeekWidget {...props} />;
  return <TodayWidget {...props} />;
}
