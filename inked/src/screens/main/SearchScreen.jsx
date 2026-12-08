import React, { useEffect, useRef, useState } from 'react';
import { FlatList, StyleSheet, TextInput, View } from 'react-native';
import { Search, X } from 'lucide-react-native';
import { FeedStatus, IconButton, OutlineButton, SectionHeading, SectionTabs, StoryCard } from '../../editorial/components';
import { articleImages, articleKey, sections } from '../../editorial/news';
import { useEditorialTheme } from '../../editorial/theme';
import { useFeed } from '../../editorial/useFeed';

export default function SearchScreen({ navigation, active, onSelectTopic }) {
  const { colors } = useEditorialTheme();
  const [query, setQuery] = useState('');
  const [failed, setFailed] = useState([]);
  const input = useRef(null);
  const feed = useFeed('search');
  const term = query.trim().toLowerCase();
  const results = feed.stories.filter(article =>
    articleImages(article).length > 0 && !failed.includes(articleKey(article)) &&
    (!term || [article.headline, article.description, article.source, article.category].some(
      field => typeof field === 'string' && field.toLowerCase().includes(term),
    ))
  );

  useEffect(() => {
    if (active) input.current?.focus();
    else input.current?.blur();
  }, [active]);

  return (
    <View style={[styles.screen, { backgroundColor: colors.background }]}>
      <View style={styles.heading}>
        <SectionHeading title="Search news" />
        <View style={[styles.input, { backgroundColor: colors.card, borderColor: colors.border }]}>
          <Search size={19} color={colors.muted} />
          <TextInput ref={input} value={query} onChangeText={setQuery} accessibilityLabel="Search stories"
            autoCapitalize="none" returnKeyType="search" placeholder="Search headlines or publishers"
            placeholderTextColor={colors.muted} style={[styles.text, { color: colors.ink }]} />
          {!!query && <IconButton icon={X} label="Clear search" onPress={() => setQuery('')} />}
        </View>
      </View>
      {!term && <SectionTabs items={sections.slice(3)} value="" onChange={category => onSelectTopic ? onSelectTopic(category) : navigation.navigate('CategoryFeed', { category })} />}
      <FlatList
        keyboardShouldPersistTaps="handled"
        contentContainerStyle={styles.heading}
        data={results}
        keyExtractor={articleKey}
        renderItem={({ item }) => <StoryCard article={item} navigation={navigation}
          onImageExhausted={() => setFailed(current => [...current, articleKey(item)])} />}
        ListHeaderComponent={<SectionHeading title={term ? 'Search results' : 'Latest stories'} />}
        ListEmptyComponent={<FeedStatus loading={feed.loading} error={feed.error} empty="No matching stories with photos." onRetry={() => feed.refresh()} />}
        ListFooterComponent={feed.error && results.length ? <FeedStatus error onRetry={feed.loadMore} />
          : feed.more ? <View style={styles.more}>
            <OutlineButton label={feed.loading ? 'Loading…' : 'Search older stories'} disabled={feed.loading} onPress={feed.loadMore} />
          </View> : null}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1 },
  heading: { paddingHorizontal: 16, paddingBottom: 12 },
  input: { flexDirection: 'row', minHeight: 48, alignItems: 'center', gap: 10, paddingHorizontal: 12, borderRadius: 24, borderWidth: 1 },
  text: { flex: 1, minHeight: 44, fontSize: 15 },
  more: { alignItems: 'center', paddingBlock: 14 },
});
