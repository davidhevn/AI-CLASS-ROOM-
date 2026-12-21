export const MAX_VIDEO_SECONDS = 14400;

export function watchDuration(content: unknown) {
  const seconds = (content as { totalDurationSeconds?: unknown } | null)
    ?.totalDurationSeconds;
  return typeof seconds === "number" &&
    Number.isFinite(seconds) &&
    seconds >= 1 &&
    seconds <= MAX_VIDEO_SECONDS
    ? Math.floor(seconds)
    : 0;
}

export function summarizeWatchProgress(
  duration: number,
  watched: number,
  positionMs: number,
) {
  const threshold = Number(process.env.VIDEO_COMPLETION_PERCENT) || 90;
  const ratio = duration > 0 ? Math.min(100, (watched * 100) / duration) : 0;
  return {
    watchedSeconds: watched,
    positionMs,
    percent: Math.floor(ratio),
    status:
      ratio >= Math.min(100, Math.max(1, threshold))
        ? ("completed" as const)
        : watched || positionMs
          ? ("in_progress" as const)
          : ("not_started" as const),
  };
}
