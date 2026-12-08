import React from 'react';
import { SafeAreaView } from 'react-native-safe-area-context';
import HomeScreen from './HomeScreen';
import { sections } from '../../editorial/news';
import { useEditorialTheme } from '../../editorial/theme';

export default function CategoryFeedScreen({ navigation, route }) {
  const { colors } = useEditorialTheme();
  const requested = String(route.params?.category || route.params?.section || 'latest').toLowerCase();
  const section = sections.find(([key, label]) => requested === key || requested === label.toLowerCase())?.[0] || 'latest';
  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: colors.card }}>
      <HomeScreen key={section} navigation={navigation} startSection={section} stack />
    </SafeAreaView>
  );
}
