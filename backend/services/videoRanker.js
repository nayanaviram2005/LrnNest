// Scores YouTube results for studying a topic. Pure functions, no I/O.

const STOP = new Set(['the', 'a', 'an', 'of', 'and', 'or', 'to', 'in', 'on', 'for', 'with', 'its', 'their', 'is', 'are', 'introduction']);
const TEACHING = /\b(lecture|tutorial|explained|explanation|course|lesson|class|nptel|gate|university|academy|concepts?|solved|examples?)\b/i;
const NOISE = /(#shorts?\b|\bshorts\b|\bstatus\b|\bfunny\b|\bmeme\b|\bprank\b|\breaction\b|\bvlog\b|\btrailer\b|\bsong\b|one\s+shot\s+revision\s+in\s+\d+\s+min)/i;

const tokens = (s) => String(s || '')
  .toLowerCase()
  .replace(/[^a-z0-9+#]+/g, ' ')
  .split(' ')
  .filter((t) => t.length > 1 && !STOP.has(t))
  .map((t) => (t.length > 4 && t.endsWith('s') ? t.slice(0, -1) : t));

const overlap = (needles, haystack) => {
  if (!needles.length) return 0;
  const hay = new Set(tokens(haystack));
  return needles.filter((t) => hay.has(t)).length / needles.length;
};

const parseDuration = (iso) => {
  const m = /^P(?:(\d+)D)?T?(?:(\d+)H)?(?:(\d+)M)?(?:(\d+)S)?$/.exec(iso || '');
  if (!m) return 0;
  const [, d = 0, h = 0, min = 0, s = 0] = m;
  return Number(d) * 86400 + Number(h) * 3600 + Number(min) * 60 + Number(s);
};

const buildQueries = (topic, subject) => {
  const t = String(topic).trim();
  const s = String(subject || '').trim();
  return [...new Set([`${t} ${s}`.trim(), `${t} ${s} lecture explained`.replace(/\s+/g, ' ').trim()])];
};

const scoreVideo = (video, { topic, subject, now = Date.now() }) => {
  const topicTokens = tokens(topic);
  const inTitle = overlap(topicTokens, video.title);
  const inText = overlap(topicTokens, `${video.title} ${video.description}`);
  const inSubject = overlap(tokens(subject), `${video.title} ${video.description} ${video.channelTitle}`);
  const reasons = [];

  let score = inTitle * 45 + inText * 10 + inSubject * 10;
  if (inTitle >= 0.6) reasons.push('Matches your topic');

  if (TEACHING.test(`${video.title} ${video.channelTitle}`)) {
    score += 8;
    reasons.push('Teaching video');
  }

  const minutes = (video.durationSeconds || 0) / 60;
  if (minutes) {
    if (minutes >= 8 && minutes <= 45) {
      score += 12;
      reasons.push('Good study length');
    } else if (minutes >= 4 && minutes <= 120) {
      score += 6;
    } else if (minutes < 2) {
      score -= 30;
    }
  }

  const views = video.viewCount || 0;
  score += Math.min(10, Math.log10(views + 1) * 1.6);
  if (views >= 100000) reasons.push('Widely watched');

  if (views > 500 && video.likeCount) {
    const ratio = video.likeCount / views;
    score += Math.min(8, ratio * 250);
    if (ratio >= 0.02) reasons.push('Well liked');
  }

  if (video.publishedAt) {
    const years = (now - new Date(video.publishedAt).getTime()) / 3.156e10;
    score += Math.max(0, 5 - years);
  }

  if (video.hasCaptions) score += 3;
  if (NOISE.test(video.title)) score -= 30;
  const letters = video.title.replace(/[^a-z]/gi, '');
  if (letters.length > 12 && letters.replace(/[^A-Z]/g, '').length / letters.length > 0.7) score -= 6;

  return { score: Math.round(score * 10) / 10, reasons: reasons.slice(0, 3), relevance: Math.max(inTitle, inText) };
};

// Best first, without Shorts or off-topic results, and at most two per channel.
const rankVideos = (videos, context, limit = 12) => {
  const unique = [...new Map(videos.map((v) => [v.videoId, v])).values()];
  const scored = unique
    .map((v) => ({ ...v, ...scoreVideo(v, context) }))
    .filter((v) => !(v.durationSeconds > 0 && v.durationSeconds <= 75))
    .sort((a, b) => b.score - a.score);

  const relevant = scored.filter((v) => v.relevance > 0 || !tokens(context.topic).length);
  const pool = relevant.length >= 3 ? relevant : scored;

  const perChannel = {};
  return pool.filter((v) => {
    perChannel[v.channelTitle] = (perChannel[v.channelTitle] || 0) + 1;
    return perChannel[v.channelTitle] <= 2;
  }).slice(0, limit);
};

// Creators often list chapters as "4:20 Topic name"; find the one about this topic.
const chapterAt = (description, topic) => {
  const words = String(topic).toLowerCase().split(/\W+/).filter((w) => w.length > 2);
  if (!words.length) return null;
  for (const line of String(description || '').split('\n')) {
    const match = line.match(/(?:(\d{1,2}):)?(\d{1,2}):(\d{2})/);
    if (match && words.every((w) => line.toLowerCase().includes(w))) {
      const seconds = Number(match[1] || 0) * 3600 + Number(match[2]) * 60 + Number(match[3]);
      if (seconds > 0) return seconds;
    }
  }
  return null;
};

module.exports = {
  chapterAt, rankVideos, scoreVideo, buildQueries, parseDuration, tokens };
