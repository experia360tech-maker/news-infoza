import React, { useCallback, useState } from 'react';
import { BackHandler, Pressable, StatusBar, StyleSheet, Text, useWindowDimensions, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useFocusEffect } from '@react-navigation/native';
import { Bookmark, Menu, Moon, Search, Sun, User, X } from 'lucide-react-native';
import HomeScreen from '../screens/main/HomeScreen';
import SearchScreen from '../screens/main/SearchScreen';
import ProfileScreen from '../screens/main/ProfileScreen';
import { IconButton, JustInStrip, Wordmark } from '../editorial/components';
import { sections } from '../editorial/news';
import { useEditorialTheme } from '../editorial/theme';

const navigationItems = sections.slice(0, 7);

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

  function navigationLinks() {
    return navigationItems.map(([key, label]) => (
      <Pressable key={key} accessibilityRole="button" accessibilityState={{ selected: active === key }}
        onPress={() => select(key)} style={[styles.navLink, !horizontal && styles.menuLink, active === key && {
          backgroundColor: horizontal ? 'transparent' : colors.accentSoft,
          borderBottomColor: horizontal ? colors.accent : 'transparent',
        }]}>
        <Text style={{ color: active === key ? colors.accent : colors.muted, fontSize: 13, fontWeight: '700' }}>{label}</Text>
      </Pressable>
    ));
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
        {horizontal && <View style={styles.tools} accessibilityLabel="Main navigation">{navigationLinks()}</View>}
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
        {!horizontal && menu && (
          <>
            <Pressable style={StyleSheet.absoluteFill} accessibilityRole="button" accessibilityLabel="Dismiss menu" onPress={() => setMenu(false)} />
            <View style={[styles.menu, { backgroundColor: colors.card, borderColor: colors.border }]}
              accessibilityLabel="Main navigation">
              {navigationLinks()}
            </View>
          </>
        )}
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1 },
  header: { minHeight: 60, paddingHorizontal: 10, borderBottomWidth: StyleSheet.hairlineWidth, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  brandButton: { minHeight: 44, justifyContent: 'center' },
  tools: { flexDirection: 'row', alignItems: 'center' },
  navLink: { minHeight: 44, flexGrow: 1, justifyContent: 'center', paddingHorizontal: 9, borderBottomWidth: 2, borderBottomColor: 'transparent', borderRadius: 6 },
  menuLink: { flexBasis: '48%' },
  menu: { position: 'absolute', top: 4, left: 12, right: 12, borderWidth: 1, borderRadius: 10,
    padding: 8, gap: 3, flexDirection: 'row', flexWrap: 'wrap', zIndex: 10, elevation: 4 },
});
