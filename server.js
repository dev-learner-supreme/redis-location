const express = require('express');
const redis = require('redis');
const app = express();
app.use(express.json());

// Connect to Redis Cloud
const client = redis.createClient({
  url: process.env.REDIS_URL || 'redis://localhost:6379',
  socket: {
    tls: true,  // ✅ Important for Redis Cloud (rediss://)
    rejectUnauthorized: false  // ✅ Needed for some Redis Cloud configs
  }
});

client.on('error', err => console.error('❌ Redis Connection Error:', err.message));
client.on('connect', () => console.log('🔄 Connecting to Redis Cloud...'));
client.on('ready', () => console.log('✅ Connected to Redis Cloud successfully'));

(async () => {
  try {
    await client.connect();
  } catch (err) {
    console.error('Failed to connect to Redis:', err.message);
    process.exit(1);
  }
})();

// Health check endpoint
app.get('/health', async (req, res) => {
  try {
    await client.ping();
    res.json({ 
      status: 'healthy', 
      redis: 'connected',
      cloud: 'Redis Cloud - Asia South 1'
    });
  } catch (err) {
    console.error('Health check failed:', err.message);
    res.status(503).json({ 
      status: 'degraded', 
      redis: 'disconnected', 
      message: err.message 
    });
  }
});

// Update location (POST /update-location)
app.post('/update-location', async (req, res) => {
  const { agent_id, latitude, longitude, timestamp } = req.body;
  
  if (!agent_id || latitude == null || longitude == null) {
    return res.status(400).json({ 
      error: 'Missing required fields: agent_id, latitude, longitude' 
    });
  }

  try {
    const key = `agent_location:${agent_id}`;
    const value = JSON.stringify({ 
      lat: latitude, 
      lng: longitude, 
      timestamp: timestamp || Date.now()
    });
    
    await client.set(key, value, { EX: 3600 }); // Expire in 1 hour
    
    console.log(`📍 Updated location for agent ${agent_id}: ${latitude}, ${longitude}`);
    res.json({ 
      status: 'success',
      agent_id: agent_id,
      message: 'Location updated' 
    });
  } catch (err) {
    console.error('Update failed:', err.message);
    res.status(500).json({ error: 'Failed to update location' });
  }
});

// Fetch location - supports both query param and path param
app.get('/get-location/:agent_id', async (req, res) => {
  const agent_id = req.params.agent_id || req.query.agent_id;
  
  if (!agent_id) {
    return res.status(400).json({ error: 'agent_id required' });
  }

  try {
    const key = `agent_location:${agent_id}`;
    const value = await client.get(key);
    
    if (value) {
      const data = JSON.parse(value);
      res.json({
        agent_id: agent_id,
        latitude: data.lat,
        longitude: data.lng,
        last_updated: data.timestamp
      });
    } else {
      res.status(404).json({ error: 'Location not found' });
    }
  } catch (err) {
    console.error('Fetch failed:', err.message);
    res.status(500).json({ error: 'Failed to fetch location' });
  }
});

// Debug endpoint - see all agents
app.get('/debug/all-agents', async (req, res) => {
  try {
    const keys = await client.keys('agent_location:*');
    const agents = [];
    
    for (const key of keys) {
      const value = await client.get(key);
      if (value) {
        const data = JSON.parse(value);
        const agent_id = key.replace('agent_location:', '');
        agents.push({
          agent_id: agent_id,
          latitude: data.lat,
          longitude: data.lng,
          last_updated: data.timestamp
        });
      }
    }
    
    res.json({
      total_agents: agents.length,
      agents: agents
    });
  } catch (err) {
    console.error('Debug failed:', err.message);
    res.status(500).json({ error: 'Failed to fetch agents' });
  }
});

const PORT = process.env.PORT || 8000;
app.listen(PORT, () => {
  console.log(`🚀 Server running on port ${PORT}`);
  console.log(`📍 Endpoints:`);
  console.log(`   POST   /update-location`);
  console.log(`   GET    /get-location/:agent_id`);
  console.log(`   GET    /health`);
  console.log(`   GET    /debug/all-agents`);
});