import React, { useEffect, useState } from 'react';
import { Alert, Image, Pressable, ScrollView, Share, StyleSheet, Text, View } from 'react-native';
import { ArrowLeft, ArrowUpRight, Bookmark, Share2 } from 'lucide-react-native';
import { useAuth } from '../context/AuthContext';
import { SkeletonBox } from '../components/SkeletonLoader';
import { safeFetch } from '../config/api';
import { articleImages, articleKey, articleSection, articleSummary, publicationLabel, safeArticleUrl } from './news';
import { useEditorialTheme } from './theme';
import { useFeed } from './useFeed';

export function IconButton({ icon: Icon, label, onPress, selected = false, expanded }) {
  const { colors } = useEditorialTheme();
  return (
    <Pressable accessibilityRole="button" accessibilityLabel={label}
      accessibilityState={{ selected, expanded }} onPress={onPress}
      style={({ pressed }) => [styles.icon, pressed && { backgroundColor: colors.surface }]}>
      <Icon size={20} color={selected ? colors.accent : colors.ink} fill={selected ? colors.accentSoft : 'none'} />
    </Pressable>
  );
}

export function ShareStoryButton({ article }) {
  async function share() {
    try {
      const source = safeArticleUrl(article.link);
      const result = await Share.share({
        title: article.headline,
        message: [article.headline, source].filter(Boolean).join('\n\n'),
      });
      if (result.action === Share.sharedAction && article._id) {
        safeFetch('/api/interactions/share/' + encodeURIComponent(article._id), { method: 'POST' }).catch(() => {});
      }
    } catch {
      Alert.alert('Could not share this story');
    }
  }
  return <IconButton icon={Share2} label="Share story" onPress={share} />;
}

export function Wordmark({ showName = true }) {
  const { colors } = useEditorialTheme();
  return (
    <View style={styles.brand} accessibilityLabel="Infroza">
      <View style={[styles.mark, { backgroundColor: '#BD4028' }]}><View style={styles.markCenter} /></View>
      {showName && <Text style={[styles.wordmark, { color: colors.ink }]}>Infroza</Text>}
    </View>
  );
}

export function JustInStrip({ navigation }) {
  const { colors } = useEditorialTheme();
  const { stories } = useFeed('just-in');
  if (!stories.length) return null;
  return (
    <View style={[styles.justIn, { backgroundColor: colors.card, borderBottomColor: colors.border }]}>
      <Text style={[styles.justInLabel, { backgroundColor: colors.accentSoft, color: colors.accent }]}>JUST IN</Text>
      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.justInItems}>
        {stories.slice(0, 10).map(article => (
          <Pressable accessibilityRole="button" key={articleKey(article)} style={styles.justInItem}
            onPress={() => navigation.push('ArticleDetail', { article })}>
            <Text numberOfLines={1} style={{ color: colors.ink, fontSize: 12, fontWeight: '600' }}>{article.headline}</Text>
          </Pressable>
        ))}
      </ScrollView>
    </View>
  );
}

export function BackBar({ navigation, children }) {
  const { colors } = useEditorialTheme();
  return (
    <View style={[styles.backBar, { backgroundColor: colors.card, borderBottomColor: colors.border }]}>
      <IconButton icon={ArrowLeft} label="Go back" onPress={() => navigation.goBack()} />
      <Wordmark />
      <View style={styles.backActions}>{children}</View>
    </View>
  );
}

export function SectionHeading({ title, action, onPress }) {
  const { colors } = useEditorialTheme();
  return (
    <View style={styles.section}>
      <Text accessibilityRole="header" style={[styles.sectionTitle, { color: colors.ink }]}>{title}</Text>
      {action && (
        <Pressable accessibilityRole="button" onPress={onPress} style={styles.sectionAction}>
          <Text style={{ color: colors.accent, fontWeight: '700' }}>{action}</Text>
          <ArrowUpRight color={colors.accent} size={15} />
        </Pressable>
      )}
    </View>
  );
}

export function SectionTabs({ items, value, onChange }) {
  const { colors } = useEditorialTheme();
  return (
    <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.tabs}
      style={{ flexGrow: 0, backgroundColor: colors.card }}>
      {items.map(([key, label]) => {
        const selected = key === value;
        return (
          <Pressable key={key} onPress={() => onChange(key)} accessibilityRole="tab"
            accessibilityState={{ selected }}
            style={[styles.tab, { borderBottomColor: selected ? colors.accent : 'transparent' }]}>
            <Text style={{ color: selected ? colors.ink : colors.muted, fontWeight: selected ? '800' : '600' }}>{label}</Text>
          </Pressable>
        );
      })}
    </ScrollView>
  );
}

export function ImageSequence({ article, onExhausted }) {
  const { colors } = useEditorialTheme();
  const urls = articleImages(article);
  const [failed, setFailed] = useState([]);
  const uri = urls.find(url => !failed.includes(url));
  useEffect(() => {
    if (!uri) onExhausted?.();
  }, [uri, onExhausted]);
  if (!uri) return null;
  return <Image source={{ uri }} style={[styles.image, { backgroundColor: colors.surface }]}
    resizeMode="cover" fadeDuration={100}
    onError={() => setFailed(current => current.includes(uri) ? current : [...current, uri])} />;
}

export function StoryCard({ article, navigation, hero = false, category, heroControls, hideWithoutImage = true, onImageExhausted }) {
  const { colors } = useEditorialTheme();
  const { isBookmarked, toggleBookmark } = useAuth();
  const [imageFailed, setImageFailed] = useState(false);
  const saved = isBookmarked(article);
  const hasImage = articleImages(article).length > 0 && !imageFailed;
  const excerpt = articleSummary(article);
  const kicker = category || articleSection(article)?.[1] || article.category || article.source;
  if (hideWithoutImage && !hasImage) return null;
  const byline = [article.source, publicationLabel(article.date)].filter(Boolean).join(' · ');
  return (
    <View style={[styles.story, { borderBottomColor: colors.border }]}>
      {hero && hasImage && (
        <>
          <Pressable accessibilityRole="button" accessibilityLabel={article.headline}
            onPress={() => navigation.push('ArticleDetail', { article })}>
            <ImageSequence article={article} onExhausted={() => {
              setImageFailed(true);
              onImageExhausted?.(article);
            }} />
          </Pressable>
          {!!(article.image_credit || article.source) && (
            <Text style={[styles.caption, { color: colors.muted }]}>{article.image_credit || article.source}</Text>
          )}
          {heroControls}
        </>
      )}
      <Pressable accessibilityRole="button" onPress={() => navigation.push('ArticleDetail', { article })}>
        {!hero && hasImage && <ImageSequence article={article} onExhausted={() => {
          setImageFailed(true);
          onImageExhausted?.(article);
        }} />}
        {!hero && kicker && (
          <Text style={[styles.kicker, { color: colors.accent }]}>{kicker}</Text>
        )}
        <Text numberOfLines={hero ? 3 : 2} style={[styles.headline, hero && styles.hero, { color: colors.ink }]}>
          {article.headline}
        </Text>
        {!!excerpt && <Text numberOfLines={hero ? 3 : 2} style={[styles.excerpt, { color: colors.muted }]}>{excerpt}</Text>}
      </Pressable>
      <View style={styles.byline}>
        <Text numberOfLines={2} style={[styles.meta, { color: colors.muted }]}>{byline}</Text>
        <IconButton icon={Bookmark} label={saved ? 'Remove bookmark' : 'Bookmark story'} selected={saved}
          onPress={() => toggleBookmark(article)} />
        <ShareStoryButton article={article} />
      </View>
    </View>
  );
}

export function FeedStatus({ loading, error, empty = 'No stories with photos are available.', onRetry }) {
  const { colors, isDark } = useEditorialTheme();
  const [slow, setSlow] = useState(false);
  useEffect(() => {
    if (!loading) {
      setSlow(false);
      return;
    }
    const timer = setTimeout(() => setSlow(true), 4000);
    return () => clearTimeout(timer);
  }, [loading]);

  if (loading) return (
    <View accessibilityLabel="Loading stories" style={styles.loading}>
      {slow && <Text accessibilityLiveRegion="polite" style={{ color: colors.muted }}>The news server may be waking up. Give it a moment to load your stories.</Text>}
      <SkeletonBox width="100%" style={{ aspectRatio: 1.6 }} isDark={isDark} />
      <SkeletonBox width="72%" height={21} isDark={isDark} />
      <SkeletonBox width="44%" height={15} isDark={isDark} />
    </View>
  );
  return (
    <View style={[styles.status, { backgroundColor: colors.card, borderColor: colors.border }]}>
      <Text style={{ color: colors.muted }}>{error ? 'Could not load news. Check your connection and try again.' : empty}</Text>
      {error && onRetry && <OutlineButton label="Try again" onPress={onRetry} />}
    </View>
  );
}

export function OutlineButton({ label, onPress, icon: Icon, disabled = false, expanded }) {
  const { colors } = useEditorialTheme();
  return (
    <Pressable accessibilityRole="button" accessibilityState={{ disabled, expanded }} disabled={disabled} onPress={onPress}
      style={({ pressed }) => [styles.outline, {
        borderColor: colors.border, backgroundColor: pressed ? colors.surface : colors.card,
        opacity: disabled ? 0.65 : 1,
      }]}>
      <Text style={{ color: colors.ink, fontWeight: '700', flexShrink: 1 }}>{label}</Text>
      {Icon && <Icon size={15} color={colors.ink} />}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  icon: { minWidth: 44, minHeight: 44, alignItems: 'center', justifyContent: 'center', borderRadius: 22 },
  brand: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  mark: { width: 26, height: 26, borderRadius: 7, alignItems: 'center', justifyContent: 'center' },
  markCenter: { width: 9, height: 9, borderRadius: 2, backgroundColor: '#fff' },
  wordmark: { fontSize: 20, fontWeight: '900', letterSpacing: -0.7 },
  justIn: { minHeight: 39, flexDirection: 'row', alignItems: 'center', paddingLeft: 14, gap: 10, borderBottomWidth: StyleSheet.hairlineWidth },
  justInItems: { alignItems: 'center', gap: 14, paddingRight: 14 },
  justInLabel: { paddingHorizontal: 8, paddingVertical: 3, borderRadius: 10, fontSize: 10, fontWeight: '800' },
  justInItem: { minHeight: 44, justifyContent: 'center', maxWidth: 292 },
  backBar: { paddingHorizontal: 12, minHeight: 56, flexDirection: 'row', alignItems: 'center', gap: 6, borderBottomWidth: StyleSheet.hairlineWidth },
  backActions: { flexDirection: 'row', marginLeft: 'auto' },
  section: { minHeight: 50, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 12 },
  sectionTitle: { flexShrink: 1, fontSize: 25, fontWeight: '900', letterSpacing: -0.8 },
  sectionAction: { minHeight: 44, flexDirection: 'row', alignItems: 'center', gap: 4 },
  tabs: { paddingHorizontal: 14, gap: 10 },
  tab: { minHeight: 44, borderBottomWidth: 2, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 7 },
  story: { paddingTop: 10, paddingBottom: 8, borderBottomWidth: StyleSheet.hairlineWidth },
  image: { width: '100%', aspectRatio: 1.6, borderRadius: 6 },
  kicker: { marginTop: 12, fontSize: 11, fontWeight: '800', letterSpacing: 0.7, textTransform: 'uppercase' },
  headline: { fontSize: 20, lineHeight: 25, fontWeight: '800', letterSpacing: -0.55, marginTop: 5 },
  hero: { fontSize: 30, lineHeight: 35, letterSpacing: -1.1 },
  excerpt: { fontSize: 14, lineHeight: 21, marginTop: 6 },
  byline: { flexDirection: 'row', alignItems: 'center', marginTop: 4 },
  meta: { fontSize: 12, flex: 1 },
  caption: { marginTop: 6, color: '#666666', fontSize: 12 },
  loading: { gap: 10, paddingBlock: 12 },
  status: { padding: 16, borderWidth: StyleSheet.hairlineWidth, borderRadius: 8, gap: 12, marginVertical: 10 },
  outline: { alignSelf: 'flex-start', maxWidth: '100%', flexDirection: 'row', alignItems: 'center', gap: 7, borderWidth: 1, borderRadius: 24, minHeight: 44, paddingHorizontal: 15 },
});
