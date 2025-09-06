// server/index.js
const express = require('express');
const cors = require('cors');
const axios = require('axios');
const { MongoClient } = require('mongodb');

const MONGO_URL = 'mongodb+srv://bhagavantmuragundi99:bhagavant@cluster0.tijtuqq.mongodb.net/learnoverse?retryWrites=true&w=majority&appName=Cluster0';// <-- put your full connection URL here
const DB_NAME = 'learnoverse';
const COLLECTION = 'videos';
const YT_API_KEY = 'AIzaSyBU3UfbcofUqp1axE0eqIT2K6lKjnx00KI'; // keep here or in env
const PORT = process.env.PORT || 3000;

const app = express();
app.use(cors());
app.use(express.json());

const client = new MongoClient(MONGO_URL, { useNewUrlParser: true, useUnifiedTopology: true });

function parseISODuration(iso) {
  if (!iso) return 0;
  const match = iso.match(/PT(?:(\d+)H)?(?:(\d+)M)?(?:(\d+)S)?/);
  if (!match) return 0;
  const hours = parseInt(match[1] || 0, 10);
  const mins = parseInt(match[2] || 0, 10);
  const secs = parseInt(match[3] || 0, 10);
  return hours * 3600 + mins * 60 + secs;
}

async function getEnrichedVideos() {
  await client.connect();
  const db = client.db(DB_NAME);
  const col = db.collection(COLLECTION);
  const docs = await col.find({}, { projection: { _id: 0, videoId: 1 } }).toArray();
  const ids = docs.map(d => d.videoId).filter(Boolean);
  if (!ids.length) return [];

  // YouTube API supports multiple ids in one request (up to 50)
  const res = await axios.get('https://www.googleapis.com/youtube/v3/videos', {
    params: {
      part: 'snippet,contentDetails',
      id: ids.join(','),
      key: YT_API_KEY,
      fields: 'items(id,snippet(title,channelTitle,thumbnails),contentDetails(duration))'
    }
  });

  const items = res.data.items || [];
  // map back by id
  return items.map(item => ({
    videoId: item.id,
    title: item.snippet.title,
    channelTitle: item.snippet.channelTitle,
    thumbnails: item.snippet.thumbnails,
    durationSeconds: parseISODuration(item.contentDetails.duration)
  }));
}

app.get('/videos', async (req, res) => {
  try {
    const videos = await getEnrichedVideos();
    res.json({ videos });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'server error', details: err.message });
  }
});

app.listen(PORT, () => console.log(`Server running on http://localhost:${PORT}`));
