export function fullyWatchedSeconds(start: number, end: number): number[] {
  return Array.from(
    { length: Math.max(0, Math.min(120, Math.floor(end) - Math.ceil(start))) },
    (_, index) => Math.ceil(start) + index,
  );
}

export function observeVideoWatch(
  video: HTMLVideoElement,
  save: (positionMs: number, watched: number[]) => Promise<unknown>,
  onError: (failed: boolean) => void,
) {
  let start = video.currentTime;
  let last = start;
  let tick = performance.now();
  let flushedAt = tick;
  let busy = false;
  let dirty = false;
  let closed = false;
  const seconds = new Set<number>();
  const reset = () => {
    start = last = video.currentTime;
    tick = performance.now();
  };
  const flush = async () => {
    if (busy || (!dirty && !seconds.size)) return;
    busy = true;
    dirty = false;
    flushedAt = performance.now();
    const batch = [...seconds].slice(0, 120);
    for (const second of batch) seconds.delete(second);
    try {
      await save(Math.round(Math.min(video.currentTime, 14400) * 1000), batch);
      if (!closed) onError(false);
      if (seconds.size) {
        busy = false;
        await flush();
      }
    } catch {
      for (const second of batch) seconds.add(second);
      dirty = true;
      if (!closed) onError(true);
    } finally {
      busy = false;
    }
  };
  const sample = (force = false) => {
    const now = performance.now();
    const position = video.currentTime;
    if (!video.seeking && position === last) {
      if (now - flushedAt >= 5000) void flush();
      return;
    }
    // A seek or discontinuity starts a new coverage span.
    if (
      !video.seeking &&
      (force || !video.paused) &&
      position > last &&
      position - last <=
        ((now - tick) / 1000) * Math.max(1, video.playbackRate) + 0.35
    ) {
      const complete = fullyWatchedSeconds(start, Math.min(position, 14400));
      for (const second of complete) seconds.add(second);
      const lastComplete = complete.at(-1);
      if (lastComplete !== undefined) start = lastComplete + 1;
      dirty = true;
    } else {
      start = position;
    }
    last = position;
    tick = now;
    if (now - flushedAt >= 5000) void flush();
  };
  const update = () => sample();
  const stop = () => {
    sample(true);
    void flush();
    reset();
  };
  video.addEventListener("play", reset);
  video.addEventListener("seeking", reset);
  video.addEventListener("seeked", reset);
  video.addEventListener("timeupdate", update);
  video.addEventListener("pause", stop);
  video.addEventListener("ended", stop);
  const visibility = () => {
    if (document.hidden) void flush();
  };
  document.addEventListener("visibilitychange", visibility);
  return () => {
    closed = true;
    video.removeEventListener("play", reset);
    video.removeEventListener("seeking", reset);
    video.removeEventListener("seeked", reset);
    video.removeEventListener("timeupdate", update);
    video.removeEventListener("pause", stop);
    video.removeEventListener("ended", stop);
    document.removeEventListener("visibilitychange", visibility);
    void flush();
  };
}
