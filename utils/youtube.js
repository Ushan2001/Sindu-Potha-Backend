export function extractVideoId(input = '') {
  const text = String(input).trim();
  try {
    const u = new URL(text);
    const host = u.hostname.replace(/^www\.|^m\./, '');
    if (host === 'youtu.be') {
      const id = u.pathname.slice(1).split('/')[0];
      return id && /^[\w-]{11}$/.test(id) ? id : null;
    }
    if (host.endsWith('youtube.com')) {
      const v = u.searchParams.get('v');
      if (v && /^[\w-]{11}$/.test(v)) return v;
      const m = u.pathname.match(/^\/(embed|shorts|live)\/([\w-]{11})/);
      if (m) return m[2];
    }
  } catch {
    /* not a URL */
  }
  return /^[\w-]{11}$/.test(text) ? text : null;
}

export async function fetchMeta(videoId) {
  const fallback = {
    title: `YouTube video ${videoId}`,
    channel: '',
    thumbnail: `https://i.ytimg.com/vi/${videoId}/hqdefault.jpg`,
  };
  try {
    const url = `https://www.youtube.com/oembed?url=${encodeURIComponent(
      `https://www.youtube.com/watch?v=${videoId}`
    )}&format=json`;
    const res = await fetch(url);
    if (!res.ok) return fallback;
    const d = await res.json();
    return {
      title: d.title || fallback.title,
      channel: d.author_name || '',
      thumbnail: fallback.thumbnail,
    };
  } catch {
    return fallback;
  }
}
