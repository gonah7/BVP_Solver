import React, { useState, useRef, useEffect, useCallback } from 'react';
import { View, Text, TouchableOpacity, ActivityIndicator } from 'react-native';
import ParamSlider from './ParamSlider';
import { solveOnce } from '../api/solve';
import { buildYExact, buildExactPreview } from '../utils/exact';

// Cấu hình slider theo mô hình. Khoảng bao quanh giá trị mặc định của app.
function sliderDefs(mdl, T) {
  if (mdl === 2) return [
    { key: 'm', label: T.mass,   min: 50,    max: 300,  step: 0.1 },
    { key: 'k', label: T.spring, min: 500,   max: 3000, step: 10 },
    { key: 'A', label: T.amp,    min: 0.005, max: 0.15, step: 0.005 },
  ];
  if (mdl === 3) return [
    { key: 'T1', label: T.t1, min: 3000, max: 7000, step: 50 },
    { key: 'T2', label: T.t2, min: 2000, max: 6000, step: 50 },
  ];
  if (mdl === 4) return [
    { key: 'K0', label: T.k0,   min: 1,   max: 50, step: 0.5 },
    { key: 'KT', label: T.kT,   min: 1,   max: 50, step: 0.5 },
    { key: 'Te', label: T.tEnd, min: 0.5, max: 10, step: 0.5 },
  ];
  return null; // mdl 1: tham số là ngày + ω từ FFT server → không slider
}

/**
 * Panel "Tùy chỉnh tham số": kéo slider → nghiệm chính xác + animation đổi NGAY
 * (tính cục bộ), nghiệm số FDM/SM/FEM tự giải lại qua server sau debounce 600ms.
 */
export default function InteractPanel({ res, onPreview, onSolved, th, T }) {
  const defs = sliderDefs(res.mdl, T);
  const [open, setOpen] = useState(false);
  const [prm, setPrm] = useState(() => ({ ...(res.inputParams || {}) }));
  const [busy, setBusy] = useState(false);
  const [failed, setFailed] = useState(false);
  const timerRef = useRef(null);
  const reqSeq = useRef(0);

  useEffect(() => () => { if (timerRef.current) clearTimeout(timerRef.current); }, []);

  const change = useCallback((key, val) => {
    const next = { ...prm, [key]: val };
    setPrm(next);
    setFailed(false);

    // 1) Preview tức thời: nghiệm chính xác tính cục bộ, animation đổi ngay
    const pv = buildExactPreview(res.mdl, next);
    if (pv) onPreview({ tEx: pv.tEx, yEx: pv.yEx, yExact: pv.yExact, ...pv.meta });

    // 2) Debounce giải lại nghiệm số trên server
    if (timerRef.current) clearTimeout(timerRef.current);
    timerRef.current = setTimeout(async () => {
      const seq = ++reqSeq.current;
      setBusy(true);
      const payload = { ...next, modelId: res.mdl };
      const data = await solveOnce(payload);
      if (seq !== reqSeq.current) return; // đã có request mới hơn → bỏ
      setBusy(false);
      if (!data || data.error) { setFailed(true); return; }
      const newRes = {
        ...data,
        mdl: res.mdl,
        convData: data.convData?.length ? data.convData : res.convData, // giữ biểu đồ hội tụ cũ nếu server không tính lại
        inputParams: next,
      };
      newRes.yExact = buildYExact(newRes);
      onSolved(newRes);
    }, 600);
  }, [prm, res.mdl, res.convData, onPreview, onSolved]);

  if (!defs || !res.inputParams) return null;

  return (
    <View style={{ backgroundColor: th.cBg, borderRadius: 16, marginBottom: 14, borderWidth: 1, borderColor: th.bdr, overflow: 'hidden' }}>
      <TouchableOpacity onPress={() => setOpen(o => !o)} activeOpacity={0.7}
        style={{ padding: 20, flexDirection: 'row', alignItems: 'center' }}>
        <View style={{ flex: 1 }}>
          <Text style={{ fontWeight: '700', fontSize: 16, color: th.tx, marginBottom: 2 }}>🎛 {T.interactTitle}</Text>
          <Text style={{ fontSize: 12, color: th.ts }}>{T.interactSub}</Text>
        </View>
        <Text style={{ fontSize: 14, color: th.ts }}>{open ? '▲' : '▼'}</Text>
      </TouchableOpacity>

      {open && (
        <View style={{ paddingHorizontal: 20, paddingBottom: 16 }}>
          {defs.map(d => (
            <ParamSlider key={d.key} label={d.label} min={d.min} max={d.max} step={d.step}
              value={prm[d.key] != null ? prm[d.key] : d.min}
              onChange={v => change(d.key, v)} th={th} />
          ))}
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8, minHeight: 20 }}>
            {busy && (
              <>
                <ActivityIndicator size="small" color={th.ac} />
                <Text style={{ fontSize: 12, color: th.ac }}>{T.interactUpdating}</Text>
              </>
            )}
            {!busy && failed && (
              <Text style={{ fontSize: 12, color: '#ef4444' }}>{T.interactFail}</Text>
            )}
          </View>
        </View>
      )}
    </View>
  );
}
