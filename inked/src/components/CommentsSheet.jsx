import React, { useEffect, useState } from 'react';
import { Button, Modal, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { safeFetch } from '../config/api';
import { useAuth } from '../context/AuthContext';

export default function CommentsSheet({ visible, onClose, articleId, onCommentAdded }) {
  const { user } = useAuth();
  const [comments, setComments] = useState([]);
  const [text, setText] = useState('');
  const [error, setError] = useState('');
  const [sending, setSending] = useState(false);
  const [loading, setLoading] = useState(false);
  const userId = user?._id || user?.id;

  useEffect(() => {
    if (!visible || !articleId) return;
    let active = true;
    setComments([]);
    setText('');
    setError('');
    setLoading(true);

    safeFetch('/api/interactions/comments/' + articleId)
      .then(response => response.json())
      .then(result => {
        if (!result.success) throw new Error(result.error || 'Could not load comments.');
        if (active) setComments(result.comments);
      })
      .catch(() => {
        if (active) setError('Could not load comments.');
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => { active = false; };
  }, [visible, articleId]);

  async function submit() {
    setSending(true);
    setError('');
    try {
      const response = await safeFetch('/api/interactions/comment/' + articleId, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ userId, text: text.trim() }),
      });
      const result = await response.json();
      if (!result.success) throw new Error(result.error || 'Could not post comment.');
      setComments(items => [result.comment, ...items]);
      setText('');
      onCommentAdded?.();
    } catch {
      setError('Could not post comment.');
    } finally {
      setSending(false);
    }
  }

  return (
    <Modal visible={visible} animationType="slide" onRequestClose={onClose}>
      <SafeAreaView style={styles.container}>
        <View style={styles.header}>
          <Text style={styles.title}>Comments</Text>
          <Button title="Close" onPress={onClose} />
        </View>
        <ScrollView keyboardShouldPersistTaps="handled">
          {loading && <Text>Loading comments…</Text>}
          {!loading && !error && comments.length === 0 && <Text>No comments yet.</Text>}
          {comments.map(comment => (
            <View key={comment._id} style={styles.comment}>
              <Text style={styles.author}>{comment.user?.name || 'Reader'}</Text>
              <Text>{comment.text}</Text>
            </View>
          ))}
        </ScrollView>
        {!!error && <Text accessibilityRole="alert">{error}</Text>}
        {userId && (
          <View style={styles.header}>
            <TextInput style={styles.input} placeholder="Write a comment" value={text} onChangeText={setText} />
            <Button title="Post" onPress={submit} disabled={sending || !text.trim()} />
          </View>
        )}
      </SafeAreaView>
    </Modal>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, padding: 20, backgroundColor: '#fff' },
  header: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 12 },
  title: { fontSize: 22, fontWeight: '700' },
  author: { fontWeight: '700' },
  comment: { paddingVertical: 12, borderBottomWidth: StyleSheet.hairlineWidth, borderColor: '#ddd' },
  input: { flex: 1, padding: 10, borderWidth: 1, borderColor: '#ddd', borderRadius: 8 },
});
