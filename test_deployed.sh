#!/bin/bash
# Test script for your deployed Render service

# Your deployed server URL
BASE_URL="https://redis-location-server.onrender.com"

echo "=================================="
echo "Testing Redis Location Server"
echo "=================================="
echo ""

echo "1. Health Check:"
curl -s $BASE_URL/health | python -m json.tool
echo ""
echo ""

echo "2. Update Location for Agent 'agent_001':"
curl -s -X POST $BASE_URL/update-location \
  -H "Content-Type: application/json" \
  -d '{
    "agent_id": "agent_001",
    "latitude": 12.9716,
    "longitude": 77.5946,
    "timestamp": "'$(date +%s)'"
  }' | python -m json.tool
echo ""
echo ""

echo "3. Update Location for Agent 'agent_002':"
curl -s -X POST $BASE_URL/update-location \
  -H "Content-Type: application/json" \
  -d '{
    "agent_id": "agent_002",
    "latitude": 13.0827,
    "longitude": 80.2707,
    "timestamp": "'$(date +%s)'"
  }' | python -m json.tool
echo ""
echo ""

echo "4. Get Location for Agent 'agent_001':"
curl -s "$BASE_URL/get-location?agent_id=agent_001" | python -m json.tool
echo ""
echo ""

echo "5. Get Location for Agent 'agent_002':"
curl -s "$BASE_URL/get-location?agent_id=agent_002" | python -m json.tool
echo ""
echo ""

echo "=================================="
echo "All tests completed!"
echo "=================================="
