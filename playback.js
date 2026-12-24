// A single IFrame instance survives every in-app navigation and track change.
export function youtubePlayer(container, events) {
  let player, request, ready, pending, volume = 75, generation = 0;
  function api() {
    if (window.YT?.Player) return Promise.resolve();
    if (!request) request = new Promise((resolve, reject) => {
      const script = document.createElement('script');
      const fail = () => { clearTimeout(timer); script.remove(); request = null; reject(new Error('IFrame API tidak tersedia')); };
      const timer = setTimeout(fail, 12000);
      window.onYouTubeIframeAPIReady = () => { clearTimeout(timer); resolve(); };
      script.src = 'https://www.youtube.com/iframe_api';
      script.onerror = fail;
      document.head.append(script);
    });
    return request;
  }
  return {
    async load(id) {
      pending = id;
      const current = ++generation;
      if (ready) return player.loadVideoById(id);
      if (player) return;
      try { await api(); } catch { if (current === generation) events.error('api'); return; }
      if (current !== generation || player) return;
      const target = document.createElement('div');
      container.replaceChildren(target);
      player = new YT.Player(target, {
        width: '100%', height: '100%', videoId: pending,
        playerVars: { origin: location.origin, autoplay: 1, playsinline: 1, rel: 0 },
        events: {
          onReady: e => {
            ready = true;
            e.target.getIframe().title = 'Pemutar video resmi YouTube';
            e.target.setVolume(volume);
            if (pending !== id) e.target.loadVideoById(pending);
            else e.target.playVideo();
          },
          onStateChange: e => { if (ready && (!e.target.getVideoData?.().video_id || e.target.getVideoData().video_id === pending)) events.state(e.data); },
          onError: e => events.error(e.data),
          onAutoplayBlocked: () => events.blocked(),
        },
      });
    },
    play() { if (ready) player.playVideo(); else if (pending && !player) this.load(pending); },
    pause() { if (ready) player.pauseVideo(); },
    seek(value) { if (ready) player.seekTo(value, true); },
    setVolume(value) { volume = value; if (ready) { player.setVolume(value); if (value > 0 && player.isMuted()) player.unMute(); } },
    read() { return ready ? [player.getCurrentTime() || 0, player.getDuration() || 0] : [0, 0]; },
    close() { generation++; ready = false; pending = null; player?.destroy(); player = null; container.replaceChildren(); },
  };
}