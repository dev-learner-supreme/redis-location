const express = require('express');
const redis = require('redis');
const app = express();
app.use(express.json());

// Connect to Valkey (local: 'redis://localhost:6379')
const client = redis.createClient({ url: process.env.REDIS_URL || 'redis://localhost:6379' });
client.on('error', err => console.error('Valkey Connection Error:', err.message));
(async () => {
  try {
    await client.connect();
    console.log('Connected to Valkey successfully now');
  } catch (err) {
    console.error('Failed to connect to Valkey:', err.message);
    process.exit(1); // Exit if connection fails
  }
})();

// Health check endpoint
app.get('/health', async (req, res) => {
  try {
    await client.ping();
    res.json({ status: 'healthy' });
  } catch (err) {
    console.error('Health check failed:', err.message);
    res.status(503).json({ status: 'degraded', redis: 'disconnected', message: 'Valkey unavailable' });
  }
});

// Update location (POST /update-location)
app.post('/update-location', async (req, res) => {
  const { agent_id, latitude, longitude, timestamp } = req.body;
  if (!agent_id || latitude == null || longitude == null) {
    return res.status(400).json({ error: 'Missing required fields: agent_id, latitude, longitude' });
  }
  try {
    const key = `agent_location:${agent_id}`;
    const value = JSON.stringify({ lat: latitude, lng: longitude, timestamp });
    await client.set(key, value, { EX: 3600 }); // Expire in 1 hour
    console.log(`Updated location for agent ${agent_id}: ${latitude}, ${longitude}`);
    res.json({ status: 'updated' });
  } catch (err) {
    console.error('Update failed:', err.message);
    res.status(500).json({ error: 'Failed to update location' });
  }
});

// Fetch location (GET /get-location?agent_id=123)
app.get('/get-location', async (req, res) => {
  const { agent_id } = req.query;
  if (!agent_id) return res.status(400).json({ error: 'agent_id required' });
  try {
    const key = `agent_location:${agent_id}`;
    const value = await client.get(key);
    if (value) {
      res.json(JSON.parse(value));
    } else {
      res.status(404).json({ error: 'Location not found' });
    }
  } catch (err) {
    console.error('Fetch failed:', err.message);
    res.status(500).json({ error: 'Failed to fetch location' });
  }
});

const PORT = process.env.PORT || 8000;
app.listen(PORT, () => console.log(`Valkey proxy server running on port ${PORT}`));