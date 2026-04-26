const express = require('express');
const axios = require('axios');
const cors = require('cors');

const app = express();
app.use(express.json());
app.use(cors());

const PORT = process.env.PORT || 3002;
const AUTH_SERVICE_URL = process.env.AUTH_SERVICE_URL || 'http://auth-service:3001';
const profiles = new Map();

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

app.get('/users/:userId', authenticate, (req, res) => {
  const profile = profiles.get(req.params.userId) || {
    userId: req.params.userId, bio: '', avatar: '',
    followers: [], following: [], createdAt: new Date().toISOString()
  };
  res.json(profile);
});

app.put('/users/:userId', authenticate, (req, res) => {
  const { userId } = req.params;
  if (req.user.userId !== userId)
    return res.status(403).json({ error: 'Cannot edit another user profile' });
  const { bio, avatar } = req.body;
  const existing = profiles.get(userId) || {
    userId, followers: [], following: [], createdAt: new Date().toISOString()
  };
  const updated = { ...existing, bio: bio || existing.bio, avatar: avatar || existing.avatar };
  profiles.set(userId, updated);
  res.json({ message: 'Profile updated', profile: updated });
});

app.post('/users/:userId/follow', authenticate, (req, res) => {
  const targetId = req.params.userId;
  const followerId = req.user.userId;
  if (targetId === followerId)
    return res.status(400).json({ error: 'Cannot follow yourself' });
  const followerProfile = profiles.get(followerId) || { userId: followerId, followers: [], following: [], bio: '', avatar: '', createdAt: new Date().toISOString() };
  if (!followerProfile.following.includes(targetId)) followerProfile.following.push(targetId);
  profiles.set(followerId, followerProfile);
  const targetProfile = profiles.get(targetId) || { userId: targetId, followers: [], following: [], bio: '', avatar: '', createdAt: new Date().toISOString() };
  if (!targetProfile.followers.includes(followerId)) targetProfile.followers.push(followerId);
  profiles.set(targetId, targetProfile);
  res.json({ message: `Now following ${targetId}` });
});

app.delete('/users/:userId/follow', authenticate, (req, res) => {
  const targetId = req.params.userId;
  const followerId = req.user.userId;
  const fp = profiles.get(followerId);
  if (fp) { fp.following = fp.following.filter(id => id !== targetId); profiles.set(followerId, fp); }
  const tp = profiles.get(targetId);
  if (tp) { tp.followers = tp.followers.filter(id => id !== followerId); profiles.set(targetId, tp); }
  res.json({ message: `Unfollowed ${targetId}` });
});

app.get('/health', (_, res) => res.json({ status: 'ok', service: 'user-service' }));
app.listen(PORT, () => console.log(`User service running on port ${PORT}`));
