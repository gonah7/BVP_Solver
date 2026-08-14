import { useState, useRef, useEffect, useCallback } from 'react';

/**
 * Đồng hồ animation dùng chung cho biểu đồ động + mô phỏng vật lý.
 * Trả về progress 0..1 và các điều khiển play/pause/replay/speed.
 *
 * Thiết kế: MỘT vòng lặp requestAnimationFrame tạo đúng một lần (không bị
 * play/pause/speed phá đi tạo lại → tránh race "bấm dừng vẫn chạy"). Trạng thái
 * play/pause/speed đọc qua ref mỗi frame nên đổi tốc độ / tạm dừng có hiệu lực
 * NGAY trong lúc animation đang chạy. Tự cancelAnimationFrame khi unmount.
 */
export default function useAnimationClock(durationMs = 4500, autoPlay = true) {
  const [progress, setProgress] = useState(0);   // 0..1
  const [playing, setPlaying] = useState(autoPlay);
  const [speed, setSpeed] = useState(1);

  const progressRef = useRef(0);
  const playingRef = useRef(autoPlay);
  const speedRef = useRef(1);
  const lastRef = useRef(null);
  const rafRef = useRef(null);

  useEffect(() => {
    const tick = (now) => {
      rafRef.current = requestAnimationFrame(tick);
      // Bỏ qua frame đầu (chưa có mốc thời gian) và luôn cập nhật mốc để khi
      // tạm dừng rồi chạy lại không bị "nhảy" progress.
      if (lastRef.current == null) { lastRef.current = now; return; }
      const dt = now - lastRef.current;
      lastRef.current = now;
      if (!playingRef.current) return;                 // đang dừng → không tiến
      let p = progressRef.current + (dt / durationMs) * speedRef.current;
      if (p >= 1) {
        p = 1;
        playingRef.current = false;
        setPlaying(false);
      }
      progressRef.current = p;
      setProgress(p);
    };
    rafRef.current = requestAnimationFrame(tick);
    return () => { if (rafRef.current) cancelAnimationFrame(rafRef.current); };
  }, [durationMs]);

  const setPlay = useCallback((v) => { playingRef.current = v; setPlaying(v); }, []);

  const play = useCallback(() => {
    if (progressRef.current >= 1) { progressRef.current = 0; setProgress(0); }
    setPlay(true);
  }, [setPlay]);

  const pause = useCallback(() => setPlay(false), [setPlay]);

  const replay = useCallback(() => {
    progressRef.current = 0;
    setProgress(0);
    setPlay(true);
  }, [setPlay]);

  const toggle = useCallback(() => {
    if (progressRef.current >= 1) { progressRef.current = 0; setProgress(0); setPlay(true); }
    else setPlay(!playingRef.current);
  }, [setPlay]);

  // Nhảy tới vị trí p (0..1) — dùng khi chạm/kéo trên biểu đồ để tra giá trị.
  const seek = useCallback((p) => {
    const cl = Math.max(0, Math.min(1, p));
    progressRef.current = cl;
    setProgress(cl);
    setPlay(false);
  }, [setPlay]);

  const setSpeedLive = useCallback((v) => { speedRef.current = v; setSpeed(v); }, []);

  const cycleSpeed = useCallback(() => {
    const next = speedRef.current === 0.5 ? 1 : speedRef.current === 1 ? 2 : 0.5;
    setSpeedLive(next);
  }, [setSpeedLive]);

  const done = progress >= 1;
  return { progress, playing, speed, done, play, pause, replay, toggle, cycleSpeed, seek, setSpeed: setSpeedLive };
}
