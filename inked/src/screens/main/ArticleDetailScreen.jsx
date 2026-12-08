import React, { useCallback, useEffect, useRef, useState } from 'react';
import { Pressable, ScrollView, StatusBar, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useFocusEffect } from '@react-navigation/native';
import { Bookmark, Heart, MessageCircle, Volume2, VolumeX } from 'lucide-react-native';
import * as Speech from 'expo-speech';
import CommentsSheet from '../../components/CommentsSheet';
import { safeFetch } from '../../config/api';
import { useAuth } from '../../context/AuthContext';
import { BackBar, FeedStatus, IconButton, ImageSequence, OutlineButton, SectionHeading, ShareStoryButton, StoryCard } from '../../editorial/components';
import { articleBody, articleImages, articleKey, articleSection, articleSummary, publicationLabel } from '../../editorial/news';
import { useEditorialTheme } from '../../editorial/theme';
import { useFeed } from '../../editorial/useFeed';

function ListenButton({ text }) {
  const { colors } = useEditorialTheme();
  const [playing, setPlaying] = useState(false);
  const [failed, setFailed] = useState(false);
  const session = useRef(null);

  const stop = useCallback(() => {
    if (!session.current) return;
    session.current = null;
    setPlaying(false);
    Speech.stop().catch(() => {});
  }, []);
  useFocusEffect(useCallback(() => stop, [stop]));

  function toggle() {
    if (session.current) {
      stop();
      return;
    }
    const limit = Math.min(1000, Speech.maxSpeechInputLength);
    const parts = text.trim().replace(/\s+/g, ' ').match(new RegExp(`.{1,${limit - 1}}(?:\\s|$)|\\S{1,${limit}}`, 'g')) || [];
    if (!parts.length) return;
    const current = {};
    session.current = current;
    setPlaying(true);
    setFailed(false);

    function finish(error = false) {
      if (session.current !== current) return;
      session.current = null;
      setPlaying(false);
      setFailed(error);
    }

    function speak(index) {
      if (session.current !== current) return;
      if (index === parts.length) {
        finish();
        return;
      }
      try {
        Speech.speak(parts[index], {
          onDone: () => speak(index + 1),
          onStopped: () => finish(),
          onError: () => finish(true),
        });
      } catch {
        finish(true);
      }
    }
    speak(0);
  }

  return (
    <>
      <OutlineButton label={playing ? 'Stop listening' : 'Listen'} icon={playing ? VolumeX : Volume2} onPress={toggle} />
      {failed && <Text accessibilityLiveRegion="polite" style={[styles.audioStatus, { color: colors.muted }]}>Audio couldn’t play. Try again.</Text>}
    </>
  );
}

export default function ArticleDetailScreen({ route, navigation }) {
  const initial = route.params?.article;
  return <ArticleReader key={initial ? articleKey(initial) : 'unknown'} initial={initial} navigation={navigation} />;
}

function ArticleReader({ initial, navigation }) {
  const { colors, isDark } = useEditorialTheme();
  const { user, isBookmarked, toggleBookmark, isLiked, toggleLike } = useAuth();
  const [article, setArticle] = useState(initial);
  const [comments, setComments] = useState(false);
  const [fullStoryOpen, setFullStoryOpen] = useState(false);
  const [loadingStory, setLoadingStory] = useState(Boolean(initial?._id));
  const relatedFeed = useFeed('latest');

  useEffect(() => {
    if (!initial?._id) return;
    const controller = new AbortController();
    safeFetch('/api/article/' + encodeURIComponent(initial._id), { signal: controller.signal, timeoutMs: 45000 })
      .then(response => response.json())
      .then(result => {
        if (!controller.signal.aborted && result.success && result.data) {
          setArticle(current => ({ ...current, ...result.data }));
        }
      })
      .catch(() => {})
      .finally(() => { if (!controller.signal.aborted) setLoadingStory(false); });
    return () => controller.abort();
  }, [initial?._id]);

  if (!article) return (
    <SafeAreaView style={[styles.screen, { backgroundColor: colors.background }]}>
      <BackBar navigation={navigation} />
      <FeedStatus empty="This story could not be found." />
    </SafeAreaView>
  );

  const summary = articleSummary(article);
  const fullStory = articleBody(article);
  const saved = isBookmarked(article);
  const liked = isLiked(article.headline);
  const byline = [article.source, publicationLabel(article.date)].filter(Boolean).join(' · ');
  const category = articleSection(article);
  const categoryLabel = category?.[1] || article.category || article.source;
  const articleIndex = relatedFeed.stories.findIndex(item => articleKey(item) === articleKey(article));
  const previous = articleIndex > 0 ? relatedFeed.stories[articleIndex - 1] : null;
  const next = articleIndex >= 0 ? relatedFeed.stories[articleIndex + 1] : null;
  const otherStories = relatedFeed.stories.filter(item => articleKey(item) !== articleKey(article) && articleImages(item).length);
  const related = [...otherStories.filter(item => item.source === article.source),
    ...otherStories.filter(item => item.source !== article.source)].slice(0, 5);

  return (
    <SafeAreaView style={[styles.screen, { backgroundColor: colors.background }]}>
      <StatusBar barStyle={isDark ? 'light-content' : 'dark-content'} />
      <BackBar navigation={navigation} />
      <ScrollView contentContainerStyle={styles.content}>
        <View style={[styles.heading, { borderBottomColor: colors.border }]}>
          {!!categoryLabel && (
            <Pressable accessibilityRole={category ? 'button' : undefined} disabled={!category}
              onPress={() => navigation.push('CategoryFeed', { category: category[0] })}
              style={[styles.pill, { backgroundColor: colors.accentSoft }]}>
              <Text style={[styles.kicker, { color: colors.accent }]}>{categoryLabel}</Text>
            </Pressable>
          )}
          <Text accessibilityRole="header" style={[styles.headline, { color: colors.ink }]}>{article.headline}</Text>
          <View style={[styles.summary, { borderLeftColor: colors.accent }]}>
            <Text accessibilityRole="header" style={[styles.summaryTitle, { color: colors.ink }]}>
              {summary ? 'In brief' : 'From the headline'}
            </Text>
            <Text style={[styles.summaryText, { color: colors.muted }]}>{summary || article.headline}</Text>
            <View style={styles.storyActions}>
              <OutlineButton label={fullStoryOpen ? 'Hide full story' : 'Read full story'} expanded={fullStoryOpen}
                onPress={() => setFullStoryOpen(open => !open)} />
              <ListenButton text={[summary || article.headline, ...(fullStoryOpen ? fullStory : [])].join(' ')} />
            </View>
            {fullStoryOpen && (
              <View style={styles.fullStory} accessibilityLiveRegion="polite">
                {(fullStory.length ? fullStory
                  : [loadingStory ? 'Loading the full story…' : 'The full text is unavailable for this story.'])
                  .map((paragraph, index) => (
                    <Text key={index} style={[styles.summaryText, { color: colors.ink }]}>{paragraph}</Text>
                  ))}
              </View>
            )}
          </View>
          <View style={styles.meta}>
            <Text style={[styles.byline, { color: colors.muted }]}>{byline}</Text>
            <IconButton icon={Bookmark} label={saved ? 'Remove bookmark' : 'Bookmark story'} selected={saved}
              onPress={() => toggleBookmark(article)} />
            <ShareStoryButton article={article} />
          </View>
        </View>
        {!!articleImages(article).length && (
          <View>
            <ImageSequence article={article} />
            {!!(article.image_credit || article.source) && (
              <Text style={[styles.credit, { color: colors.muted }]}>{article.image_credit || article.source}</Text>
            )}
          </View>
        )}
        <View style={styles.meta}>
            <IconButton icon={Heart} label={liked ? 'Unlike story' : 'Like story'} selected={liked}
              onPress={() => user ? toggleLike(article) : navigation.navigate('AuthModal', { pendingAction: { type: 'like', article } })} />
            {!!article._id && <IconButton icon={MessageCircle} label="Comments" onPress={() => setComments(true)} />}
        </View>
        {[['Previous', previous], ['Next', next]].filter(([, item]) => item && articleImages(item).length).map(([label, item]) => (
          <Pressable key={label} accessibilityRole="button" onPress={() => navigation.push('ArticleDetail', { article: item })}
            style={[styles.neighbor, { backgroundColor: colors.card, borderColor: colors.border }]}>
            <Text style={[styles.kicker, { color: colors.muted }]}>{label}</Text>
            <Text numberOfLines={2} style={{ color: colors.ink, fontWeight: '800' }}>{item.headline}</Text>
          </Pressable>
        ))}
        <SectionHeading title="Related News" />
        {related.length ? related.map(item => <StoryCard key={articleKey(item)} article={item} navigation={navigation} />)
          : <FeedStatus loading={relatedFeed.loading} error={relatedFeed.error}
            onRetry={() => relatedFeed.refresh()} empty="No related stories are available." />}
      </ScrollView>
      {!!article._id && <CommentsSheet visible={comments} onClose={() => setComments(false)} articleId={article._id} />}
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1 },
  content: { width: '100%', maxWidth: 760, alignSelf: 'center', paddingHorizontal: 17, paddingTop: 20, paddingBottom: 30, gap: 14 },
  heading: { paddingBottom: 10, borderBottomWidth: StyleSheet.hairlineWidth, gap: 10 },
  pill: { alignSelf: 'flex-start', borderRadius: 16, paddingHorizontal: 10, minHeight: 44, justifyContent: 'center' },
  kicker: { fontSize: 11, fontWeight: '800', letterSpacing: 0.9, textTransform: 'uppercase' },
  headline: { fontSize: 34, lineHeight: 39, fontWeight: '900', letterSpacing: -1.25 },
  summary: { borderLeftWidth: 2, paddingLeft: 12, gap: 8, marginTop: 4 },
  summaryTitle: { fontSize: 14, fontWeight: '800' },
  summaryText: { fontSize: 16, lineHeight: 24 },
  storyActions: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, alignItems: 'center' },
  audioStatus: { width: '100%', fontSize: 13 },
  fullStory: { gap: 12, marginTop: 5 },
  meta: { flexDirection: 'row', alignItems: 'center' },
  byline: { flex: 1, fontSize: 12 },
  credit: { fontSize: 12, marginTop: 6 },
  neighbor: { gap: 4, padding: 12, borderRadius: 8, borderWidth: StyleSheet.hairlineWidth },
});
