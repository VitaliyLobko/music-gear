// Запис себе: чистий звук мікрофона на тому самому годиннику, що й метроном. Живе лише в пам'яті, нікуди не йде.

const ready = new WeakSet();

/** Відкрити мікрофон. Повертає { stop() → { y, sr, t0 }, cancel() }; t0 — час першого відліку на годиннику ctx. */
export async function openMic(ctx) {
  if (!navigator.mediaDevices?.getUserMedia) throw new DOMException('', 'NotSupportedError');
  // Телефон «чистить» голос: шумодав з'їдає довгі ноти, автогучність ламає вібрато
  const stream = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: false, noiseSuppression: false, autoGainControl: false, channelCount: 1 } });
  const off = () => stream.getTracks().forEach((x) => x.stop());
  try {
    if (!ready.has(ctx)) { await ctx.audioWorklet.addModule(new URL('./rec-worklet.js', import.meta.url).href); ready.add(ctx); }
    const source = new MediaStreamAudioSourceNode(ctx, { mediaStream: stream });
    const tap = new AudioWorkletNode(ctx, 'tap', { channelCount: 1, channelCountMode: 'explicit' });
    const parts = [];
    let done = null;
    tap.port.onmessage = ({ data }) => { if (data) parts.push(data); else done?.(); };
    // Вихід порожній, але без шляху до динаміка браузер може не рахувати вузол
    source.connect(tap).connect(ctx.destination);
    const close = () => { source.disconnect(); tap.disconnect(); off(); };
    return {
      async stop() {
        await new Promise((resolve) => { done = resolve; tap.port.postMessage('stop'); setTimeout(resolve, 400); });
        close();
        if (!parts.length) return { y: new Float32Array(0), sr: ctx.sampleRate, t0: 0 };
        const first = parts[0].at;
        const last = parts[parts.length - 1];
        // Кожен шматок — на своє місце за годинником: пропуск не зсуває решту
        const y = new Float32Array(last.at + last.y.length - first);
        for (const p of parts) y.set(p.y, p.at - first);
        return { y, sr: ctx.sampleRate, t0: first / ctx.sampleRate };
      },
      cancel: close,
    };
  } catch (err) { off(); throw err; }
}

/** Віддати запис: телефон — у «Поділитися», комп'ютер — у завантаження. */
export async function share(y, sr, gain, name) {
  const blob = wav(y, sr, gain);
  const file = new File([blob], name, { type: blob.type });
  if (navigator.canShare?.({ files: [file] })) { try { await navigator.share({ files: [file] }); return; } catch (err) { if (err.name === 'AbortError') return; } }
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = name;
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 10000);
}

/** Запис файлом: WAV, 16 біт, моно. */
export function wav(y, sr, gain = 1) {
  const v = new DataView(new ArrayBuffer(44 + y.length * 2));
  const text = (at, s) => { for (let i = 0; i < s.length; i++) v.setUint8(at + i, s.charCodeAt(i)); };
  text(0, 'RIFF'); v.setUint32(4, 36 + y.length * 2, true); text(8, 'WAVEfmt ');
  v.setUint32(16, 16, true); v.setUint16(20, 1, true); v.setUint16(22, 1, true); v.setUint32(24, sr, true); v.setUint32(28, sr * 2, true); v.setUint16(32, 2, true); v.setUint16(34, 16, true);
  text(36, 'data'); v.setUint32(40, y.length * 2, true);
  for (let i = 0; i < y.length; i++) v.setInt16(44 + i * 2, Math.max(-1, Math.min(1, y[i] * gain)) * 32767, true);
  return new Blob([v], { type: 'audio/wav' });
}
