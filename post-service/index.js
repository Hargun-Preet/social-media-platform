const express = require('express');
const axios = require('axios');
const cors = require('cors');

const app = express();
app.use(express.json());
app.use(cors());

const PORT = process.env.PORT || 3003;
const AUTH_SERVICE_URL = process.env.AUTH_SERVICE_URL || 'http://auth-service:3001';
const NOTIFICATION_SERVICE_URL = process.env.NOTIFICATION_SERVICE_URL || 'http://notification-service:3004';
const posts = new Map();
let postCounter = 1;

async function authenticate(req, res, next) {
  try {
    const authHeader = req.headers.authorization;
    if (!authHeader || !authHeader.startsWith('Bearer '))
      return res.status(401).json({ error: 'No token provided' });
    const token = authHeader.split(' ')[1];
    const { data } = await axios.post(`${AUTH_SERVICE_URL}/auth/verify`, { token });
    if (!data.valid) return res.status(401).json({ error: 'Invalid token' });
    req.user = data.user;
    next();
  } catch (err) {
    res.status(401).json({ error: 'Authentication failed' });
  }
}

app.get('/posts', authenticate, (req, res) => {
  const allPosts = Array.from(posts.values()).sort(
    (a, b) => new Date(b.createdAt) - new Date(a.createdAt)
  );
  res.json(allPosts);
});

app.get('/posts/:postId', authenticate, (req, res) => {
  const post = posts.get(req.params.postId);
  if (!post) return res.status(404).json({ error: 'Post not found' });
  res.json(post);
});

app.post('/posts', authenticate, async (req, res) => {
  try {
    const { content, imageUrl } = req.body;
    if (!content) return res.status(400).json({ error: 'Content is required' });
    const postId = `post_${postCounter++}`;
    const post = {
      postId, authorId: req.user.userId, authorName: req.user.username,
      content, imageUrl: imageUrl || null, likes: [], comments: [],
      createdAt: new Date().toISOString()
    };
    posts.set(postId, post);
    axios.post(`${NOTIFICATION_SERVICE_URL}/notifications`, {
      type: 'NEW_POST', userId: req.user.userId,
      message: `${req.user.username} created a new post`, postId
    }).catch(() => {});
    res.status(201).json(post);
  } catch (err) {
    res.status(500).json({ error: 'Internal server error' });
  }
});

app.delete('/posts/:postId', authenticate, (req, res) => {
  const post = posts.get(req.params.postId);
  if (!post) return res.status(404).json({ error: 'Post not found' });
  if (post.authorId !== req.user.userId)
    return res.status(403).json({ error: 'Not authorized' });
  posts.delete(req.params.postId);
  res.json({ message: 'Post deleted' });
});

app.post('/posts/:postId/like', authenticate, (req, res) => {
  const post = posts.get(req.params.postId);
  if (!post) return res.status(404).json({ error: 'Post not found' });
  const userId = req.user.userId;
  if (!post.likes.includes(userId)) {
    post.likes.push(userId);
    posts.set(req.params.postId, post);
    if (post.authorId !== userId) {
      axios.post(`${NOTIFICATION_SERVICE_URL}/notifications`, {
        type: 'POST_LIKED', userId: post.authorId,
        message: `${req.user.username} liked your post`, postId: req.params.postId
      }).catch(() => {});
    }
  }
  res.json({ message: 'Post liked', likes: post.likes.length });
});

app.post('/posts/:postId/comment', authenticate, (req, res) => {
  const post = posts.get(req.params.postId);
  if (!post) return res.status(404).json({ error: 'Post not found' });
  const { text } = req.body;
  if (!text) return res.status(400).json({ error: 'Comment text required' });
  const comment = {
    commentId: `comment_${Date.now()}`, authorId: req.user.userId,
    authorName: req.user.username, text, createdAt: new Date().toISOString()
  };
  post.comments.push(comment);
  posts.set(req.params.postId, post);
  if (post.authorId !== req.user.userId) {
    axios.post(`${NOTIFICATION_SERVICE_URL}/notifications`, {
      type: 'POST_COMMENTED', userId: post.authorId,
      message: `${req.user.username} commented on your post`, postId: req.params.postId
    }).catch(() => {});
  }
  res.status(201).json(comment);
});

app.get('/health', (_, res) => res.json({ status: 'ok', service: 'post-service' }));
app.listen(PORT, () => console.log(`Post service running on port ${PORT}`));
