// Fetches candidates for a topic (official API, or a keyless fallback) and ranks them.
const axios = require('axios');
const { rankVideos, buildQueries, parseDuration, chapterAt } = require('../services/videoRanker');

const API = 'https://www.googleapis.com/youtube/v3';
const CACHE_MS = 12 * 60 * 60 * 1000;
const cache = new Map();

const viaApi = async (queries, key) => {
  const found = await Promise.all(queries.map((q) => axios.get(`${API}/search`, {
    params: { part: 'snippet', q, type: 'video', maxResults: 20, key, videoEmbeddable: 'true', safeSearch: 'strict', relevanceLanguage: 'en' }
  })));
  const ids = [...new Set(found.flatMap((r) => r.data.items.map((i) => i.id.videoId)))].slice(0, 50);
  if (!ids.length) return [];

  // One cheap call adds length, views and likes.
  const { data } = await axios.get(`${API}/videos`, { params: { part: 'snippet,contentDetails,statistics', id: ids.join(','), key } });
  return data.items.map((v) => ({
    videoId: v.id,
    title: v.snippet.title,
    description: v.snippet.description.slice(0, 4000),
    channelTitle: v.snippet.channelTitle,
    publishedAt: v.snippet.publishedAt,
    thumbnail: { medium: v.snippet.thumbnails.medium?.url, high: v.snippet.thumbnails.high?.url },
    durationSeconds: parseDuration(v.contentDetails.duration),
    viewCount: Number(v.statistics.viewCount || 0),
    likeCount: Number(v.statistics.likeCount || 0),
    hasCaptions: v.contentDetails.caption === 'true'
  }));
};

// Long descriptions are only needed to find chapters, so they are not sent on.
const forClient = (videos, topic) => videos.map((v) => ({ ...v, startAt: chapterAt(v.description, topic), description: (v.description || '').slice(0, 300) }));

const viaInnertube = async (queries) => {
  const { Innertube } = require('youtubei.js'); // large, and only needed without an API key
  const youtube = await Innertube.create();
  const results = await Promise.all(queries.map((q) => youtube.search(q, { type: 'video' })));
  return results.flatMap((r) => [...(r.videos || [])]).filter((v) => v.id || v.video_id).map((v) => {
    const id = v.id || v.video_id;
    return {
      videoId: id,
      title: v.title?.toString() || '',
      description: v.description_snippet?.toString() || v.snippets?.[0]?.text?.toString() || '',
      channelTitle: v.author?.name || '',
      publishedAt: null,
      thumbnail: { medium: `https://i.ytimg.com/vi/${id}/mqdefault.jpg`, high: `https://i.ytimg.com/vi/${id}/hqdefault.jpg` },
      durationSeconds: v.duration?.seconds || 0,
      viewCount: Number(String(v.view_count?.toString() || '').replace(/[^\d]/g, '')) || 0,
      likeCount: 0
    };
  });
};

// @route POST /api/youtube/search  { topic, subject, maxResults }
exports.searchVideos = async (req, res) => {
  const topic = String(req.body.topic || req.body.query || '').trim().slice(0, 150);
  const subject = String(req.body.subject || '').trim().slice(0, 100);
  if (!topic) return res.status(400).json({ success: false, message: 'Choose a topic to search for' });
  const limit = Math.min(24, Math.max(1, Number(req.body.maxResults) || 12));

  const cacheKey = `${topic}|${subject}`.toLowerCase();
  const hit = cache.get(cacheKey);
  if (hit && Date.now() - hit.at < CACHE_MS) {
    return res.json({ success: true, videos: forClient(rankVideos(hit.videos, { topic, subject }, limit), topic), cached: true });
  }

  const queries = buildQueries(topic, subject);
  try {
    let videos;
    const key = process.env.YOUTUBE_API_KEY;
    if (key) {
      try {
        videos = await viaApi(queries, key);
      } catch (error) {
        console.error('YouTube API failed, using fallback:', error.response?.data?.error?.message || error.message);
      }
    }
    if (!videos) videos = await viaInnertube(queries);

    if (videos.length) {
      if (cache.size > 500) cache.delete(cache.keys().next().value);
      cache.set(cacheKey, { at: Date.now(), videos });
    }
    return res.json({ success: true, videos: forClient(rankVideos(videos, { topic, subject }, limit), topic) });
  } catch (error) {
    console.error('Video search failed:', error.message);
    return res.status(502).json({ success: false, message: 'Video search is unavailable right now' });
  }
};
