import React from 'react';
import { ScrollView, StatusBar, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Bookmark, Globe2, Newspaper } from 'lucide-react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { OutlineButton, Wordmark } from '../../editorial/components';
import { useEditorialTheme } from '../../editorial/theme';

const features = [
  { Icon: Globe2, title: 'Browse by topic', description: 'Find the latest stories in business, sports, technology and more.' },
  { Icon: Newspaper, title: 'Read in brief', description: 'Start with a short summary and open the full story at the publisher.' },
  { Icon: Bookmark, title: 'Save stories', description: 'Bookmark stories to read later.' },
];

export default function OnboardingCarousel({ navigation }) {
  const { colors, isDark } = useEditorialTheme();

  async function start() {
    await AsyncStorage.setItem('hasLaunched', 'true').catch(() => {});
    navigation.replace('Main');
  }

  return (
    <SafeAreaView style={[styles.screen, { backgroundColor: colors.background }]}>
      <StatusBar barStyle={isDark ? 'light-content' : 'dark-content'} />
      <ScrollView contentContainerStyle={styles.content}>
        <Wordmark />
        <Text accessibilityRole="header" style={[styles.title, { color: colors.ink }]}>Visual news from around the world</Text>
        {features.map(({ Icon, title, description }) => (
          <View key={title} style={[styles.feature, { borderBottomColor: colors.border }]}>
            <View style={[styles.icon, { backgroundColor: colors.accentSoft }]}><Icon size={20} color={colors.accent} /></View>
            <View style={styles.copy}>
              <Text style={[styles.featureTitle, { color: colors.ink }]}>{title}</Text>
              <Text style={[styles.description, { color: colors.muted }]}>{description}</Text>
            </View>
          </View>
        ))}
        <OutlineButton label="Browse stories" onPress={start} />
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1 },
  content: { width: '100%', maxWidth: 640, alignSelf: 'center', padding: 24, gap: 22 },
  title: { fontSize: 43, lineHeight: 48, fontWeight: '900', letterSpacing: -1.5 },
  feature: { flexDirection: 'row', gap: 12, paddingBottom: 18, borderBottomWidth: StyleSheet.hairlineWidth },
  icon: { width: 44, height: 44, alignItems: 'center', justifyContent: 'center', borderRadius: 8 },
  copy: { flex: 1 },
  featureTitle: { fontSize: 16, fontWeight: '800' },
  description: { fontSize: 14, lineHeight: 21, marginTop: 3 },
});
