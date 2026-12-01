import Song from '../models/Song.js';
import { extractVideoId, fetchMeta } from '../utils/youtube.js';
import { httpError } from '../utils/httpError.js';

export async function addSong(playlistId, rawUrl, titleOverride) {
  const videoId = extractVideoId(rawUrl);
  if (!videoId) throw httpError(400, 'Invalid YouTube link');

  if (await Song.exists({ playlist: playlistId, videoId })) {
    throw httpError(409, 'Song already in playlist');
  }

  const meta = await fetchMeta(videoId);
  const last = await Song.findOne({ playlist: playlistId }).sort('-position');

  return Song.create({
    playlist: playlistId,
    videoId,
    url: `https://www.youtube.com/watch?v=${videoId}`,
    title: titleOverride || meta.title,
    channel: meta.channel,
    thumbnail: meta.thumbnail,
    position: last ? last.position + 1 : 0,
  });
}
