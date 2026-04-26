const express = require('express');
const jwt = require('jsonwebtoken');
const bcrypt = require('bcryptjs');
const cors = require('cors');

const app = express();
app.use(express.json());
app.use(cors());

const JWT_SECRET = process.env.JWT_SECRET || 'supersecretkey';
const PORT = process.env.PORT || 3001;
const users = new Map();

app.post('/auth/register', async (req, res) => {
  try {
    const { username, email, password } = req.body;
    if (!username || !email || !password)
      return res.status(400).json({ error: 'username, email, password required' });
    if (users.has(email))
      return res.status(409).json({ error: 'User already exists' });
    const hashedPassword = await bcrypt.hash(password, 10);
    const userId = `user_${Date.now()}`;
    users.set(email, { userId, username, email, password: hashedPassword });
    const token = jwt.sign({ userId, username, email }, JWT_SECRET, { expiresIn: '24h' });
    res.status(201).json({ message: 'Registered successfully', token, userId, username });
  } catch (err) {
    res.status(500).json({ error: 'Internal server error' });
  }
});

app.post('/auth/login', async (req, res) => {
  try {
    const { email, password } = req.body;
    if (!email || !password)
      return res.status(400).json({ error: 'email and password required' });
    const user = users.get(email);
    if (!user) return res.status(401).json({ error: 'Invalid credentials' });
    const valid = await bcrypt.compare(password, user.password);
    if (!valid) return res.status(401).json({ error: 'Invalid credentials' });
    const token = jwt.sign(
      { userId: user.userId, username: user.username, email },
      JWT_SECRET,
      { expiresIn: '24h' }
    );
    res.json({ message: 'Login successful', token, userId: user.userId, username: user.username });
  } catch (err) {
    res.status(500).json({ error: 'Internal server error' });
  }
});

app.post('/auth/verify', (req, res) => {
  try {
    const { token } = req.body;
    if (!token) return res.status(400).json({ error: 'Token required' });
    const decoded = jwt.verify(token, JWT_SECRET);
    res.json({ valid: true, user: decoded });
  } catch (err) {
    res.status(401).json({ valid: false, error: 'Invalid or expired token' });
  }
});

app.get('/health', (_, res) => res.json({ status: 'ok', service: 'auth-service' }));
app.listen(PORT, () => console.log(`Auth service running on port ${PORT}`));
