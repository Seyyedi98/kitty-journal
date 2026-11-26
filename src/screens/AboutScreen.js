import React from 'react';
import { Linking, StyleSheet, View } from 'react-native';
import { Globe } from 'lucide-react-native';
import Constants from 'expo-constants';
import { ScrollView, Text } from '../ui';
import { Card, LinkRow, SubHeader } from '../components/common';
import CatImage from '../components/CatImage';
import { Dialog } from '../platform/dialog';
import { fmt } from '../i18n';

const ABOUT_CAT = require('../../assets/images/about-cat.webp');

export const SITE_URL = 'https://panjuli.ir';
export const SITE_LABEL = 'panjuli.ir';

/** About: a few lines about the app, the website and the version. */
export default function AboutScreen({ t, c, rtl, onBack, runExternal = (fn) => fn() }) {
  const align = rtl ? 'right' : 'left';
  const version = (Constants.expoConfig && Constants.expoConfig.version) || '';
  const openSite = async () => {
    try {
      await runExternal(() => Linking.openURL(SITE_URL));
    } catch {
      Dialog.alert(t.aboutSite, t.aboutOpenFailed);
    }
  };
  return (
    <ScrollView contentContainerStyle={s.page}>
      <SubHeader title={t.about} onBack={onBack} c={c} rtl={rtl} t={t} />
      <CatImage source={ABOUT_CAT} width={230} />
      <Text style={{ color: c.ink, fontSize: 22, fontWeight: '700', textAlign: 'center' }}>Kitty Journal</Text>
      <Text style={{ color: c.muted, fontSize: 13, textAlign: 'center', marginBottom: 6 }}>{t.aboutTagline}</Text>

      <Card c={c} rtl={rtl}>
        {[t.aboutBody1, t.aboutBody2, t.aboutBody3].map((line, i) => (
          <Text key={i} style={{ color: c.ink, fontSize: 14, lineHeight: 24, textAlign: align }}>{line}</Text>
        ))}
      </Card>

      <Card c={c} rtl={rtl} style={{ gap: 0 }}>
        <LinkRow icon={Globe} title={`${t.aboutSite} · ${SITE_LABEL}`} subtitle={t.aboutSiteHint} onPress={openSite} c={c} rtl={rtl} last />
      </Card>

      {version ? (
        <Text style={{ color: c.muted, fontSize: 11, textAlign: 'center', marginTop: 4 }}>{fmt(t.aboutVersion, { v: version })}</Text>
      ) : null}
    </ScrollView>
  );
}

const s = StyleSheet.create({
  page: { paddingTop: 25, paddingBottom: 24, gap: 8 },
});
