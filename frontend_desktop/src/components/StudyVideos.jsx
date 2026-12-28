import { useEffect, useState } from 'react';
import { X } from 'lucide-react';
import api, { errorText } from '../lib/api';
import { Empty, Notice, Spinner } from './kit';

export default function StudyVideos({ topic, subject }) {
  const [videos, setVideos] = useState(null);
  const [playing, setPlaying] = useState(null);
  const [error, setError] = useState('');
  const saver = localStorage.getItem('datasaver') === 'on';

  useEffect(() => {
    let stale = false;
    setVideos(null);
    setPlaying(null);
    setError('');
    api.post('/youtube/search', { topic, subject, maxResults: 6 })
      .then(({ data }) => { if (!stale) setVideos(data.videos); })
      .catch((e) => { if (!stale) { setVideos([]); setError(errorText(e, 'Video search failed')); } });
    return () => { stale = true; };
  }, [topic, subject]);

  if (!videos) return <Spinner />;

  return (
    <div>
      <Notice>{error}</Notice>
      {playing && (
        <div className="mb-3">
          <button type="button" className="mb-1 flex items-center gap-1 text-xs text-gray-500" onClick={() => setPlaying(null)}><X className="h-3 w-3" /> Close player</button>
          <iframe className="aspect-video w-full rounded-lg" src={`https://www.youtube-nocookie.com/embed/${playing.videoId}${playing.startAt ? `?start=${playing.startAt}` : ''}`} title="Video player" allow="encrypted-media; fullscreen; picture-in-picture" allowFullScreen />
        </div>
      )}
      <ul className="space-y-3">
        {videos.map((v) => (
          <li key={v.videoId}>
            <button type="button" className="flex w-full gap-3 text-left" onClick={() => setPlaying(v)}>
              {!saver && <img src={v.thumbnail?.medium} alt="" className="h-16 w-28 shrink-0 rounded object-cover" />}
              <span className="min-w-0">
                <span className="line-clamp-2 text-sm font-medium">{v.title}</span>
                <span className="block text-xs text-gray-500">{v.channelTitle}</span>
                {v.startAt > 0 && <span className="block text-xs text-primary-700">Starts at this topic ({Math.floor(v.startAt / 60)}:{String(v.startAt % 60).padStart(2, '0')})</span>}
                {v.reasons?.length > 0 && <span className="block text-xs text-primary-700">{v.reasons.join(' · ')}</span>}
              </span>
            </button>
          </li>
        ))}
      </ul>
      {!videos.length && !error && <Empty>No good matches for this topic.</Empty>}
    </div>
  );
}
