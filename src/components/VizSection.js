import React, { useState, useCallback } from 'react';
import { View, Text, TouchableOpacity } from 'react-native';
import useAnimationClock from '../hooks/useAnimationClock';
import AnimatedSChart from './AnimatedSChart';
import PhysViz from './PhysViz';

// Nút ở cấp module (KHÔNG định nghĩa trong render) → không bị remount mỗi frame,
// nhờ đó cú chạm luôn được nhận (fix lỗi "bấm Dừng vẫn chạy").
function CtrlBtn({ onPress, label, primary, small, th }) {
  return (
    <TouchableOpacity onPress={onPress} activeOpacity={0.7}
      style={{
        paddingVertical: small ? 6 : 8, paddingHorizontal: small ? 11 : 14, borderRadius: small ? 8 : 10,
        borderWidth: 1, borderColor: primary ? th.ac : th.bdr,
        backgroundColor: primary ? th.ac : th.cBg, minWidth: small ? 38 : 56, alignItems: 'center',
      }}>
      <Text style={{ color: primary ? '#fff' : th.tx, fontSize: small ? 12 : 13, fontWeight: '600' }}>{label}</Text>
    </TouchableOpacity>
  );
}

// Thanh điều khiển tách riêng + React.memo: chỉ vẽ lại khi playing/speed/zoom đổi,
// KHÔNG re-render theo progress 60fps → nút đứng yên, chạm ổn định.
const ControlBar = React.memo(function ControlBar({
  playing, done, speed, zoomed, toggle, replay, setSpeed, zoomIn, zoomOut, zoomReset, panLeft, panRight, th, T,
}) {
  return (
    <View style={{ marginTop: 12, gap: 8 }}>
      <View style={{ flexDirection: 'row', justifyContent: 'center', alignItems: 'center', flexWrap: 'wrap', gap: 8 }}>
        <CtrlBtn onPress={toggle} primary th={th}
          label={done ? `↻ ${T.animReplay}` : playing ? `⏸ ${T.animPause}` : `▶ ${T.animPlay}`} />
        <CtrlBtn onPress={replay} th={th} label={`↻ ${T.animReplay}`} />
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6, marginLeft: 4 }}>
          <Text style={{ fontSize: 12, color: th.ts }}>{T.animSpeed}</Text>
          {[0.5, 1, 2].map(s => (
            <TouchableOpacity key={s} onPress={() => setSpeed(s)} activeOpacity={0.7}
              style={{
                paddingVertical: 6, paddingHorizontal: 11, borderRadius: 8, borderWidth: 1,
                borderColor: speed === s ? th.ac : th.bdr,
                backgroundColor: speed === s ? th.acL : th.cBg,
              }}>
              <Text style={{ fontSize: 12, fontWeight: speed === s ? '700' : '500', color: speed === s ? th.ac : th.tx }}>{s}×</Text>
            </TouchableOpacity>
          ))}
        </View>
      </View>
      <View style={{ flexDirection: 'row', justifyContent: 'center', alignItems: 'center', flexWrap: 'wrap', gap: 6 }}>
        <Text style={{ fontSize: 12, color: th.ts }}>{T.animZoom}</Text>
        <CtrlBtn small th={th} onPress={zoomOut} label="−" />
        <CtrlBtn small th={th} onPress={zoomIn} label="+" />
        {zoomed && (
          <>
            <CtrlBtn small th={th} onPress={panLeft} label="◀" />
            <CtrlBtn small th={th} onPress={panRight} label="▶" />
            <CtrlBtn small th={th} onPress={zoomReset} label={`↺ 1:1`} />
          </>
        )}
      </View>
    </View>
  );
});

/**
 * Gói phần "hình ảnh động": 1 đồng hồ chung điều khiển ĐỒNG BỘ biểu đồ nghiệm
 * vẽ dần + mô phỏng vật lý. Chạm/kéo trên biểu đồ = tua tới vị trí đó (tra giá
 * trị, mô phỏng vật lý nhảy theo). Có thu phóng/pan trục x.
 */
export default function VizSection({ datasets, res, xLabel, isDark, th, T }) {
  const { progress, playing, speed, done, toggle, replay, seek, setSpeed } = useAnimationClock(4500);

  const allX = [];
  datasets.forEach(d => allX.push(...d.x));
  const xMn = Math.min(...allX), xMx = Math.max(...allX);
  const currentT = xMn + progress * (xMx - xMn);

  // Cửa sổ nhìn (thu phóng/pan) trên trục x — mặc định toàn miền.
  const [view, setView] = useState(null); // null = toàn miền; {vMn, vMx} khi zoom
  const vMn = view ? view.vMn : xMn;
  const vMx = view ? view.vMx : xMx;
  const zoomed = !!view;

  const clampView = useCallback((lo, hi) => {
    const w = hi - lo;
    if (lo < xMn) { lo = xMn; hi = xMn + w; }
    if (hi > xMx) { hi = xMx; lo = xMx - w; }
    if (lo < xMn) lo = xMn;
    return { vMn: lo, vMx: hi };
  }, [xMn, xMx]);

  const zoomIn = useCallback(() => {
    setView(v => {
      const lo = v ? v.vMn : xMn, hi = v ? v.vMx : xMx;
      const w = (hi - lo) / 1.6;
      if (w < (xMx - xMn) / 32) return v;        // giới hạn phóng ~32×
      const c = (lo + hi) / 2;
      return clampView(c - w / 2, c + w / 2);
    });
  }, [xMn, xMx, clampView]);

  const zoomOut = useCallback(() => {
    setView(v => {
      if (!v) return null;
      const w = (v.vMx - v.vMn) * 1.6;
      if (w >= (xMx - xMn) * 0.999) return null;  // về toàn miền
      const c = (v.vMn + v.vMx) / 2;
      return clampView(c - w / 2, c + w / 2);
    });
  }, [xMn, xMx, clampView]);

  const panBy = useCallback((dir) => {
    setView(v => {
      if (!v) return null;
      const w = v.vMx - v.vMn;
      return clampView(v.vMn + dir * w * 0.25, v.vMx + dir * w * 0.25);
    });
  }, [clampView]);

  const panLeft = useCallback(() => panBy(-1), [panBy]);
  const panRight = useCallback(() => panBy(1), [panBy]);
  const zoomReset = useCallback(() => setView(null), []);

  const physName = { 1: T.physM1, 2: T.physM2, 3: T.physM3, 4: T.physM4 }[res.mdl];

  return (
    <>
      {/* Card biểu đồ động */}
      <View style={{ backgroundColor: th.cBg, borderRadius: 16, padding: 20, marginBottom: 14, borderWidth: 1, borderColor: th.bdr }}>
        <Text style={{ fontWeight: '700', fontSize: 16, color: th.tx, marginBottom: 2 }}>🎬 {T.animChartTitle}</Text>
        <Text style={{ fontSize: 12, color: th.ts, marginBottom: 10 }}>{T.animChartSub} · {T.animScrubHint}</Text>
        <AnimatedSChart datasets={datasets} progress={progress} isDark={isDark}
          xMn={xMn} xMx={xMx} vMn={vMn} vMx={vMx} onSeek={seek} />
        <ControlBar playing={playing} done={done} speed={speed} zoomed={zoomed}
          toggle={toggle} replay={replay} setSpeed={setSpeed}
          zoomIn={zoomIn} zoomOut={zoomOut} zoomReset={zoomReset} panLeft={panLeft} panRight={panRight}
          th={th} T={T} />
      </View>

      {/* Card mô phỏng vật lý */}
      <View style={{ backgroundColor: th.cBg, borderRadius: 16, padding: 20, marginBottom: 14, borderWidth: 1, borderColor: th.bdr }}>
        <Text style={{ fontWeight: '700', fontSize: 16, color: th.tx, marginBottom: 2 }}>✨ {T.physTitle}</Text>
        <Text style={{ fontSize: 12, color: th.ts, marginBottom: 6 }}>{physName}</Text>
        <PhysViz res={res} currentT={currentT} xMn={xMn} xMx={xMx} isDark={isDark} th={th} T={T} />
      </View>
    </>
  );
}
