const express = require('express');
const cors = require('cors');

const app = express();
app.use(express.json());
app.use(cors());

const PORT = process.env.PORT || 3004;
const notifications = new Map();
let notifCounter = 1;

app.post('/notifications', (req, res) => {
  const { type, userId, message, postId } = req.body;
  if (!type || !userId || !message)
    return res.status(400).json({ error: 'type, userId, and message are required' });
  const notif = {
    notificationId: `notif_${notifCounter++}`, type, userId,
    message, postId: postId || null, read: false,
    createdAt: new Date().toISOString()
  };
  if (!notifications.has(userId)) notifications.set(userId, []);
  notifications.get(userId).unshift(notif);
  console.log(`[Notification] ${type} -> ${userId}: ${message}`);
  res.status(201).json(notif);
});

app.get('/notifications/:userId', (req, res) => {
  res.json(notifications.get(req.params.userId) || []);
});

app.patch('/notifications/:notificationId/read', (req, res) => {
  for (const [, userNotifs] of notifications) {
    const notif = userNotifs.find(n => n.notificationId === req.params.notificationId);
    if (notif) { notif.read = true; return res.json({ message: 'Marked as read', notif }); }
  }
  res.status(404).json({ error: 'Notification not found' });
});

app.delete('/notifications/:userId', (req, res) => {
  notifications.delete(req.params.userId);
  res.json({ message: 'Notifications cleared' });
});

app.get('/health', (_, res) => res.json({ status: 'ok', service: 'notification-service' }));
app.listen(PORT, () => console.log(`Notification service running on port ${PORT}`));
