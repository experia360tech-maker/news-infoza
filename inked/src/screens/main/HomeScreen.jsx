import React, { useEffect, useState } from 'react';
import { AccessibilityInfo, FlatList, Pressable, StyleSheet, Text, useWindowDimensions, View } from 'react-native';
import { ArrowUpRight, ChevronLeft, ChevronRight, Pause, Play } from 'lucide-react-native';
import { useIsFocused } from '@react-navigation/native';
import { safeFetch } from '../../config/api';
import { BackBar, FeedStatus, IconButton, ImageSequence, OutlineButton, SectionHeading, SectionTabs, StoryCard } from '../../editorial/components';
import { articleImages, articleKey, articleSection, sections } from '../../editorial/news';
import { useEditorialTheme } from '../../editorial/theme';
import { useFeed } from '../../editorial/useFeed';

const topics = [['', 'All'], ...sections.slice(3)];
const explore = [
  ['technology', 'Technology', 'AI, software & hardware'], ['business', 'Business', 'Markets & the economy'],
  ['world', 'Politics', 'World affairs & policy'], ['sports', 'Sports', 'Teams, leagues & athletes'],
  ['entertainment', 'Entertainment', 'Film, music & culture'], ['lifestyle', 'Lifestyle', 'Design, travel & living'],
];

function HomeLead({ lead, trending, navigation, onNavigate, onImageExhausted, advance, playing, togglePlayback }) {
  const { colors } = useEditorialTheme();
  const { width } = useWindowDimensions();
  const wide = width > 960;
  return (
    <View style={[styles.lead, wide && styles.wideLead]}>
      <View style={wide && { flex: 7 }}>
        <StoryCard key={articleKey(lead)} article={lead} hero navigation={navigation} onImageExhausted={onImageExhausted}
          heroControls={
            <View style={styles.controls}>
              <Text style={[styles.heroKicker, { color: colors.accent }]}>THE BIG STORY</Text>
              {advance && <View style={styles.controls}>
                <IconButton icon={ChevronLeft} label="Previous featured story" onPress={() => advance(-1)} />
                <IconButton icon={ChevronRight} label="Next featured story" onPress={() => advance(1)} />
                <IconButton icon={playing ? Pause : Play} label={playing ? 'Pause featured stories' : 'Play featured stories'}
                  onPress={togglePlayback} />
              </View>}
            </View>
          } />
      </View>
      {!!trending.length && (
        <View style={wide && { flex: 3 }}>
          <SectionHeading title="Trending Now" action="View all" onPress={() => onNavigate('trending')} />
          {trending.map((article, index) => (
            <Pressable accessibilityRole="button" key={articleKey(article)}
              onPress={() => navigation.push('ArticleDetail', { article })}
              style={[styles.trend, { borderBottomColor: colors.border }]}>
              <Text style={[styles.rank, { color: colors.accent }]}>{index + 1}</Text>
              <View style={{ flex: 1 }}>
                <Text numberOfLines={2} style={[styles.trendTitle, { color: colors.ink }]}>{article.headline}</Text>
                <Text style={{ color: colors.accent, fontSize: 11, marginTop: 3 }}>
                  {articleSection(article)?.[1] || article.source}
                </Text>
              </View>
            </Pressable>
          ))}
        </View>
      )}
    </View>
  );
}

function ExploreCategories({ pictured, onNavigate }) {
  const { colors } = useEditorialTheme();
  const [previews, setPreviews] = useState({});
  useEffect(() => {
    const controller = new AbortController();
    for (const [key] of explore) {
      safeFetch('/api/feed?limit=4&withImages=true&category=' + key, { signal: controller.signal, timeoutMs: 45000 })
        .then(response => response.json())
        .then(result => {
          const article = Array.isArray(result.data) && result.data.find(item => articleImages(item).length);
          if (article && !controller.signal.aborted) setPreviews(current => ({ ...current, [key]: article }));
        })
        .catch(() => {});
    }
    return () => controller.abort();
  }, []);

  return (
    <View style={styles.explore}>
      <SectionHeading title="Explore Categories" />
      <View style={styles.tileGrid}>
        {explore.map(([key, label, subtitle]) => {
          const article = previews[key] || pictured.find(item => articleSection(item)?.[0] === key);
          return (
            <Pressable accessibilityRole="button" key={key} onPress={() => onNavigate(key)}
              style={[styles.tile, { backgroundColor: colors.card, borderColor: colors.border }]}>
              {article && <ImageSequence article={article} />}
              <View style={styles.tileLabel}>
                <View style={{ flex: 1 }}>
                  <Text style={{ color: colors.muted, fontSize: 11 }}>{subtitle}</Text>
                  <Text style={{ color: colors.ink, fontSize: 15, fontWeight: '800' }}>{label}</Text>
                </View>
                <ArrowUpRight color={colors.accent} size={16} />
              </View>
            </Pressable>
          );
        })}
      </View>
    </View>
  );
}

export function NewsFeed({ navigation, section, onNavigate }) {
  const { colors } = useEditorialTheme();
  const [topic, setTopic] = useState('');
  const isLatest = section === 'latest';
  return (
    <View style={styles.screen}>
      {isLatest && (
        <View style={[styles.filterPanel, { borderBottomColor: colors.border }]}>
          <View style={styles.headingInset}><SectionHeading title="Latest News" /></View>
          <SectionTabs items={topics} value={topic} onChange={setTopic} />
        </View>
      )}
      <FeedList key={JSON.stringify([section, topic])} section={section} topic={topic}
        navigation={navigation} onNavigate={onNavigate} />
    </View>
  );
}

function FeedList({ navigation, section, topic, onNavigate }) {
  const { colors } = useEditorialTheme();
  const { width } = useWindowDimensions();
  const feed = useFeed(topic || section);
  const [failed, setFailed] = useState([]);
  const [leadIndex, setLeadIndex] = useState(0);
  const [playing, setPlaying] = useState(false);
  const [latestCount, setLatestCount] = useState(12);
  const focused = useIsFocused();
  const home = section === 'home';
  const trends = useFeed(home ? 'trending' : null);
  const title = sections.find(([key]) => key === section)?.[1] || 'News';
  const pictured = feed.stories.filter(article => articleImages(article).length && !failed.includes(articleKey(article)));
  const candidates = trends.stories.filter(article => articleImages(article).length && !failed.includes(articleKey(article)));
  const heroPool = [...new Map([...candidates, ...pictured].map(article => [articleKey(article), article])).values()].slice(0, 5);
  const lead = home && heroPool.length ? heroPool[leadIndex % heroPool.length] : null;
  const trending = candidates.filter(article => articleKey(article) !== articleKey(lead)).slice(0, 5);
  const featuredKeys = new Set([lead, ...trending].filter(Boolean).map(articleKey));
  const remaining = pictured.filter(article => !featuredKeys.has(articleKey(article)));
  const stories = home ? remaining.slice(0, latestCount) : remaining;
  const editors = home ? remaining.slice(latestCount, latestCount + 4) : [];
  const columns = width > 960 ? 3 : width > 640 ? 2 : 1;

  useEffect(() => {
    if (!home) return;
    let mounted = true;
    AccessibilityInfo.isReduceMotionEnabled().then(reduced => {
      if (mounted) setPlaying(!reduced);
    }).catch(() => {});
    const listener = AccessibilityInfo.addEventListener('reduceMotionChanged', reduced => setPlaying(!reduced));
    return () => { mounted = false; listener.remove(); };
  }, [home]);

  useEffect(() => {
    if (!home || !playing || !focused || heroPool.length < 2) return;
    const timer = setInterval(() => setLeadIndex(index => (index + 1) % heroPool.length), 8500);
    return () => clearInterval(timer);
  }, [focused, heroPool.length, home, playing]);

  const reportFailure = article => {
    const key = articleKey(article);
    setFailed(current => current.includes(key) ? current : [...current, key]);
  };
  return (
    <FlatList
      key={columns}
      numColumns={columns}
      columnWrapperStyle={columns > 1 ? styles.columns : undefined}
      style={{ backgroundColor: colors.background }}
      contentContainerStyle={styles.content}
      data={stories}
      keyExtractor={articleKey}
      keyboardShouldPersistTaps="handled"
      refreshing={feed.loading && feed.page > 0 && !feed.error}
      onRefresh={() => { setFailed([]); feed.refresh(); }}
      ListHeaderComponent={
        <>
          {lead && (
            <HomeLead lead={lead} trending={trending} navigation={navigation}
              onNavigate={onNavigate} onImageExhausted={reportFailure} playing={playing}
              togglePlayback={() => setPlaying(value => !value)}
              advance={heroPool.length > 1 ? step => setLeadIndex(index => (index + step + heroPool.length) % heroPool.length) : undefined} />
          )}
          {home
            ? <SectionHeading title="The Latest" action="View all" onPress={() => onNavigate('latest')} />
            : section !== 'latest' && <SectionHeading title={section === 'trending' ? 'Trending Now' : title} />}
        </>
      }
      renderItem={({ item }) => (
        <View style={columns > 1 && { flexBasis: `${100 / columns}%`, paddingHorizontal: 6 }}>
          <StoryCard article={item} category={topic ? sections.find(([key]) => key === topic)?.[1] : undefined}
            navigation={navigation} onImageExhausted={reportFailure} />
        </View>
      )}
      ListEmptyComponent={<FeedStatus loading={feed.loading} error={feed.error} onRetry={() => feed.refresh()} />}
      ListFooterComponent={
        <>
          {feed.error && stories.length ? <FeedStatus error onRetry={feed.loadMore} />
            : (feed.more || (home && remaining.length > latestCount)) && (
              <View style={styles.more}>
                <OutlineButton label={feed.loading ? 'Loading…' : 'Load more stories'} disabled={feed.loading}
                  onPress={() => {
                    if (home) setLatestCount(count => count + 12);
                    if (!home || remaining.length <= latestCount) feed.loadMore();
                  }} />
              </View>
            )}
          {home && <ExploreCategories pictured={pictured} onNavigate={onNavigate} />}
          {!!editors.length && (
            <View>
              <SectionHeading title="Editor’s Picks" />
              {editors.map(article => <StoryCard key={articleKey(article)} article={article} navigation={navigation}
                onImageExhausted={reportFailure} />)}
            </View>
          )}
        </>
      }
    />
  );
}

export default function HomeScreen({ navigation, startSection = 'home', stack = false,
  section: controlledSection, onSectionChange }) {
  const [localSection, setLocalSection] = useState(startSection);
  const section = controlledSection ?? localSection;
  const setSection = onSectionChange ?? setLocalSection;
  const { colors } = useEditorialTheme();
  return (
    <View style={[styles.screen, { backgroundColor: colors.background }]}>
      {stack && <BackBar navigation={navigation} />}
      {stack && <SectionTabs items={sections} value={section} onChange={setSection} />}
      <NewsFeed key={section} navigation={navigation} section={section} onNavigate={setSection} />
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1 },
  content: { width: '100%', maxWidth: 1120, alignSelf: 'center', paddingHorizontal: 16, paddingTop: 8, paddingBottom: 28 },
  lead: { marginBottom: 12, gap: 14 },
  wideLead: { flexDirection: 'row', gap: 24, alignItems: 'flex-start' },
  columns: { marginHorizontal: -6 },
  controls: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  heroKicker: { fontSize: 11, fontWeight: '800', letterSpacing: 0.8, marginVertical: 9 },
  explore: { marginVertical: 16 },
  tileGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  tile: { flexBasis: '48%', flexGrow: 1, borderWidth: StyleSheet.hairlineWidth, borderRadius: 8, overflow: 'hidden' },
  tileLabel: { minHeight: 46, flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', paddingHorizontal: 10 },
  trend: { flexDirection: 'row', alignItems: 'center', minHeight: 52, gap: 12, borderBottomWidth: StyleSheet.hairlineWidth },
  rank: { fontSize: 17, fontWeight: '900', minWidth: 22 },
  trendTitle: { flex: 1, fontSize: 15, fontWeight: '700', lineHeight: 20 },
  filterPanel: { borderBottomWidth: StyleSheet.hairlineWidth },
  headingInset: { paddingHorizontal: 16 },
  more: { alignItems: 'center', paddingBlock: 16 },
});
