import React from 'react';
import { FlatList, StatusBar } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useAuth } from '../../context/AuthContext';
import { BackBar, FeedStatus, SectionHeading, StoryCard } from '../../editorial/components';
import { articleKey } from '../../editorial/news';
import { useEditorialTheme } from '../../editorial/theme';

export default function SavedScreen({ navigation }) {
  const { colors, isDark } = useEditorialTheme();
  const { savedArticles } = useAuth();
  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: colors.background }}>
      <StatusBar barStyle={isDark ? 'light-content' : 'dark-content'} />
      <BackBar navigation={navigation} />
      <FlatList contentContainerStyle={{ paddingHorizontal: 16, paddingBottom: 16 }}
        data={savedArticles.filter(article => article?.headline)}
        keyExtractor={articleKey}
        ListHeaderComponent={<SectionHeading title="Bookmarks" />}
        ListEmptyComponent={<FeedStatus empty="Bookmark a story to find it here." />}
        renderItem={({ item }) => <StoryCard article={item} navigation={navigation} hideWithoutImage={false} />}
      />
    </SafeAreaView>
  );
}
