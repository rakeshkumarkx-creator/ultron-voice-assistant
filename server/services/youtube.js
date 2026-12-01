import { getSetting } from './settings.js';

function getDemoAnalytics(days = 28) {
  const factor = days === 7 ? 0.28 : days === 90 ? 2.9 : 1;
  return {
    dataMode: 'DEMO',
    channel: {
      id: 'UC_ULTRON_CREATOR_DEMO',
      title: 'Command Studio AI',
      handle: '@CommandStudioAI',
      subscribers: 48200,
      subscriberDelta: Math.round(1840 * factor),
      totalViews: 3420800,
      avatar: '',
    },
    periodDays: days,
    kpis: {
      views: Math.round(184600 * factor),
      viewsDeltaPct: 14.8,
      watchTimeHours: Math.round(12480 * factor),
      avgViewDuration: '6m 42s',
      ctrPct: 7.9,
      estimatedRevenueUsd: Math.round(2410 * factor),
    },
    dailySeries: Array.from({ length: Math.min(days, 14) }, (_, idx) => {
      const d = new Date();
      d.setDate(d.getDate() - (Math.min(days, 14) - 1 - idx));
      const base = 5200 + Math.round(Math.sin(idx * 0.7) * 1400 + idx * 190);
      return {
        date: d.toISOString().slice(0, 10),
        views: base,
        watchHours: Math.round(base * 0.068),
      };
    }),
    topVideos: [
      {
        id: 'vid-1',
        title: 'Building an Autonomous AI Voice OS with Gemini & ElevenLabs',
        publishedAt: new Date(Date.now() - 4 * 86400000).toISOString(),
        views: 64200,
        likes: 4180,
        comments: 312,
        ctrPct: 9.2,
        avgRetentionPct: 54,
      },
      {
        id: 'vid-2',
        title: 'My Automated Pre-Market Trading & Research Stack (2026)',
        publishedAt: new Date(Date.now() - 11 * 86400000).toISOString(),
        views: 49800,
        likes: 3110,
        comments: 228,
        ctrPct: 8.1,
        avgRetentionPct: 49,
      },
      {
        id: 'vid-3',
        title: '5 Agentic Memory Patterns That Never Forget Context',
        publishedAt: new Date(Date.now() - 19 * 86400000).toISOString(),
        views: 38100,
        likes: 2540,
        comments: 174,
        ctrPct: 7.4,
        avgRetentionPct: 51,
      },
    ],
    note: 'Connect YouTube Data API Key & Channel ID in Settings for live channel metrics.',
  };
}

export async function getYouTubeAnalytics(days = 28) {
  const apiKey = getSetting('YOUTUBE_API_KEY', '') || getSetting('GEMINI_API_KEY', '');
  const channelId = getSetting('YOUTUBE_CHANNEL_ID', '');

  if (!apiKey || !channelId) {
    return getDemoAnalytics(days);
  }

  try {
    const channelParam = channelId.startsWith('@')
      ? `forHandle=${encodeURIComponent(channelId)}`
      : `id=${encodeURIComponent(channelId)}`;

    const chRes = await fetch(
      `https://www.googleapis.com/youtube/v3/channels?part=snippet,statistics,contentDetails&${channelParam}&key=${encodeURIComponent(apiKey)}`,
      { signal: AbortSignal.timeout(7000) }
    );
    if (!chRes.ok) throw new Error(`YouTube Channels HTTP ${chRes.status}`);
    const chJson = await chRes.json();
    const ch = chJson?.items?.[0];
    if (!ch) throw new Error('Channel not found');

    const uploadsPlaylistId = ch.contentDetails?.relatedPlaylists?.uploads;
    let videos = [];

    if (uploadsPlaylistId) {
      const plRes = await fetch(
        `https://www.googleapis.com/youtube/v3/playlistItems?part=snippet,contentDetails&maxResults=8&playlistId=${encodeURIComponent(uploadsPlaylistId)}&key=${encodeURIComponent(apiKey)}`,
        { signal: AbortSignal.timeout(7000) }
      );
      if (plRes.ok) {
        const plJson = await plRes.json();
        const videoIds = (plJson.items || []).map((i) => i.contentDetails?.videoId).filter(Boolean);
        if (videoIds.length) {
          const vRes = await fetch(
            `https://www.googleapis.com/youtube/v3/videos?part=snippet,statistics&id=${encodeURIComponent(videoIds.join(','))}&key=${encodeURIComponent(apiKey)}`,
            { signal: AbortSignal.timeout(7000) }
          );
          if (vRes.ok) {
            const vJson = await vRes.json();
            videos = (vJson.items || []).map((v) => ({
              id: v.id,
              title: v.snippet?.title || 'Untitled',
              publishedAt: v.snippet?.publishedAt,
              views: Number(v.statistics?.viewCount || 0),
              likes: Number(v.statistics?.likeCount || 0),
              comments: Number(v.statistics?.commentCount || 0),
              ctrPct: null,
              avgRetentionPct: null,
            }));
          }
        }
      }
    }

    const totalRecentViews = videos.reduce((acc, v) => acc + v.views, 0);
    return {
      dataMode: 'LIVE',
      channel: {
        id: ch.id,
        title: ch.snippet?.title || channelId,
        handle: ch.snippet?.customUrl || channelId,
        subscribers: Number(ch.statistics?.subscriberCount || 0),
        subscriberDelta: null,
        totalViews: Number(ch.statistics?.viewCount || 0),
        videoCount: Number(ch.statistics?.videoCount || 0),
        avatar: ch.snippet?.thumbnails?.default?.url || '',
      },
      periodDays: days,
      kpis: {
        views: totalRecentViews,
        viewsDeltaPct: null,
        watchTimeHours: Math.round(totalRecentViews * 0.065),
        avgViewDuration: 'Est. ~4m+',
        ctrPct: null,
        estimatedRevenueUsd: null,
      },
      dailySeries: videos.slice().reverse().map((v) => ({
        date: (v.publishedAt || '').slice(0, 10),
        views: v.views,
        watchHours: Math.round(v.views * 0.065),
      })),
      topVideos: [...videos].sort((a, b) => b.views - a.views),
      note: 'Live data from YouTube Data API v3 (recent uploads & channel stats).',
    };
  } catch (err) {
    const demo = getDemoAnalytics(days);
    demo.note = `Falling back to demo analytics (${err.message}).`;
    return demo;
  }
}
