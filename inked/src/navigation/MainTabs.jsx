import React, { useCallback, useState } from 'react';
import { BackHandler, Pressable, ScrollView, StatusBar, StyleSheet, Text, useWindowDimensions, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useFocusEffect } from '@react-navigation/native';
import {
  BookOpen, Bookmark, BriefcaseBusiness, Check, Clapperboard, Clock3, Cpu,
  Globe2, HeartPulse, Home, Menu, Moon, Rocket, Search, Sparkles, Sun,
  TrendingUp, Trophy, User, X,
} from 'lucide-react-native';
import HomeScreen from '../screens/main/HomeScreen';
import SearchScreen from '../screens/main/SearchScreen';
import ProfileScreen from '../screens/main/ProfileScreen';
import { IconButton, JustInStrip, Wordmark } from '../editorial/components';
import { sections } from '../editorial/news';
import { useEditorialTheme } from '../editorial/theme';

const navigationItems = sections;
const desktopNavigationItems = sections.slice(0, 7);
const sectionIcons = {
  home: Home,
  latest: Clock3,
  trending: TrendingUp,
  technology: Cpu,
  business: BriefcaseBusiness,
  sports: Trophy,
  entertainment: Clapperboard,
  world: Globe2,
  space: Rocket,
  health: HeartPulse,
  lifestyle: Sparkles,
};

export default function MainTabs({ navigation }) {
  const [active, setActive] = useState('home');
  const [menu, setMenu] = useState(false);
  const { colors, isDark, toggleTheme } = useEditorialTheme();
  const { width } = useWindowDimensions();
  const horizontal = width > 1120;

  function select(section) {
    setActive(section);
    setMenu(false);
  }

  useFocusEffect(useCallback(() => {
    const subscription = BackHandler.addEventListener('hardwareBackPress', () => {
      if (menu) {
        setMenu(false);
        return true;
      }
      if (active === 'home') return false;
      setActive('home');
      return true;
    });
    return () => subscription.remove();
  }, [active, menu]));

  function navigationLinks(items, drawer = false) {
    return items.map(([key, label]) => {
      const selected = active === key;
      const Icon = sectionIcons[key] || BookOpen;
      return (
        <Pressable key={key} accessibilityRole="button" accessibilityState={{ selected }}
          onPress={() => select(key)} style={[
            drawer ? styles.drawerLink : styles.navLink,
            selected && (drawer
              ? { backgroundColor: colors.accentSoft }
              : { backgroundColor: 'transparent', borderBottomColor: colors.accent }),
          ]}>
          {drawer && (
            <View style={[styles.drawerIcon, { backgroundColor: selected ? colors.card : colors.surface }]}>
              <Icon size={18} color={selected ? colors.accent : colors.muted} />
            </View>
          )}
          <Text style={{ color: selected ? colors.accent : colors.muted, fontSize: 14, fontWeight: selected ? '800' : '700' }}>
            {label}
          </Text>
          {drawer && selected && <Check size={18} color={colors.accent} style={styles.drawerCheck} />}
        </Pressable>
      );
    });
  }

  return (
    <SafeAreaView style={[styles.screen, { backgroundColor: colors.card }]}>
      <StatusBar barStyle={isDark ? 'light-content' : 'dark-content'} />
      <View style={[styles.header, { borderBottomColor: colors.border }]}>
        <View style={styles.tools}>
          {!horizontal && <IconButton icon={menu ? X : Menu} label={menu ? 'Close menu' : 'Open menu'}
            expanded={menu} onPress={() => setMenu(value => !value)} />}
          <Pressable accessibilityRole="button" accessibilityLabel="Infroza home" style={styles.brandButton}
            onPress={() => select('home')}>
            <Wordmark showName={width > 370} />
          </Pressable>
        </View>
        {horizontal && <View style={styles.tools} accessibilityLabel="Main navigation">{navigationLinks(desktopNavigationItems)}</View>}
        <View style={styles.tools}>
          <IconButton icon={Search} label="Open search" onPress={() => select('search')} />
          <IconButton icon={isDark ? Sun : Moon} label={isDark ? 'Switch to light mode' : 'Switch to dark mode'} onPress={toggleTheme} />
          <IconButton icon={Bookmark} label="Bookmarks" onPress={() => {
            setMenu(false);
            navigation.navigate('SavedArticles');
          }} />
          <IconButton icon={User} label="Profile" onPress={() => select('profile')} />
        </View>
      </View>
      {(active !== 'latest' || width > 640) && <JustInStrip navigation={navigation} />}
      <View style={styles.screen}>
        {active === 'search' ? <SearchScreen navigation={navigation} active onSelectTopic={select} />
          : active === 'profile' ? <ProfileScreen navigation={navigation} embedded />
            : <HomeScreen navigation={navigation} section={active} onSectionChange={select} />}
      </View>
      {!horizontal && menu && (
        <View style={styles.menuLayer}>
          <Pressable style={styles.menuBackdrop} accessibilityRole="button" accessibilityLabel="Dismiss menu" onPress={() => setMenu(false)} />
          <View style={[styles.drawer, { backgroundColor: colors.card, borderColor: colors.border, width: Math.min(width * 0.86, 360) }]}
            accessibilityLabel="Main navigation">
            <View style={styles.drawerHeader}>
              <View>
                <Wordmark />
                <Text style={[styles.drawerTagline, { color: colors.muted }]}>Your daily briefing</Text>
              </View>
              <IconButton icon={X} label="Close menu" expanded onPress={() => setMenu(false)} />
            </View>
            <Text style={[styles.drawerSection, { color: colors.muted }]}>EXPLORE</Text>
            <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={styles.drawerLinks}>
              {navigationLinks(navigationItems, true)}
            </ScrollView>
          </View>
        </View>
      )}
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1 },
  header: { minHeight: 60, paddingHorizontal: 10, borderBottomWidth: StyleSheet.hairlineWidth, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  brandButton: { minHeight: 44, justifyContent: 'center' },
  tools: { flexDirection: 'row', alignItems: 'center' },
  navLink: { minHeight: 44, flexGrow: 1, justifyContent: 'center', paddingHorizontal: 9, borderBottomWidth: 2, borderBottomColor: 'transparent', borderRadius: 6 },
  menuLayer: { ...StyleSheet.absoluteFillObject, flexDirection: 'row', zIndex: 20, elevation: 20 },
  menuBackdrop: { ...StyleSheet.absoluteFillObject, backgroundColor: 'rgba(17, 24, 39, 0.42)' },
  drawer: { height: '100%', paddingHorizontal: 18, paddingTop: 16, paddingBottom: 16, borderTopRightRadius: 22, borderBottomRightRadius: 22 },
  drawerHeader: { minHeight: 62, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 12 },
  drawerTagline: { fontSize: 12, marginTop: 4 },
  drawerSection: { fontSize: 11, fontWeight: '800', letterSpacing: 1, marginTop: 24, marginBottom: 10, paddingHorizontal: 10 },
  drawerLinks: { gap: 4, paddingBottom: 20 },
  drawerLink: { minHeight: 54, flexDirection: 'row', alignItems: 'center', gap: 12, paddingHorizontal: 10, borderRadius: 12 },
  drawerIcon: { width: 36, height: 36, alignItems: 'center', justifyContent: 'center', borderRadius: 11 },
  drawerCheck: { marginLeft: 'auto' },
});
