// Natural AI voice (Gemini text-to-speech) and AI hearing (Gemini transcription).
// Audio is played through the Web Audio API and recorded with MediaRecorder, then
// converted to 16 kHz WAV in the browser. Nothing is stored.
import { call } from "./api.js";

const JSON_HEADERS = { "Content-Type": "application/json" };

function toBase64(bytes) {
  let out = "";
  for (let i = 0; i < bytes.length; i += 0x8000)
    out += String.fromCharCode(...bytes.subarray(i, i + 0x8000));
  return btoa(out);
}

function wavBase64(samples, rate) {
  const buffer = new ArrayBuffer(44 + samples.length * 2);
  const view = new DataView(buffer);
  const text = (at, s) =>
    [...s].forEach((c, i) => view.setUint8(at + i, c.charCodeAt(0)));
  text(0, "RIFF");
  view.setUint32(4, 36 + samples.length * 2, true);
  text(8, "WAVEfmt ");
  view.setUint32(16, 16, true);
  view.setUint16(20, 1, true);
  view.setUint16(22, 1, true);
  view.setUint32(24, rate, true);
  view.setUint32(28, rate * 2, true);
  view.setUint16(32, 2, true);
  view.setUint16(34, 16, true);
  text(36, "data");
  view.setUint32(40, samples.length * 2, true);
  samples.forEach((v, i) => {
    const x = Math.max(-1, Math.min(1, v));
    view.setInt16(44 + i * 2, x < 0 ? x * 0x8000 : x * 0x7fff, true);
  });
  return toBase64(new Uint8Array(buffer));
}

export function createCloudVoice({ onLevel = () => {} } = {}) {
  let ctx = null,
    source = null,
    token = 0,
    endRecording = null,
    lastPeak = 0;

  const ensure = () => {
    const AC = window.AudioContext || window.webkitAudioContext;
    ctx ||= new AC();
    if (ctx.state === "suspended") ctx.resume().catch(() => {});
    return ctx;
  };

  function stop() {
    token++;
    try {
      source?.stop();
    } catch {
      /* already stopped */
    }
    source = null;
    endRecording?.(true);
  }

  // Resolves true if playback started, false if interrupted while preparing.
  async function speak(text, { language, slow = false, onStart, onEnd }) {
    stop();
    const mine = token;
    const r = await call("/speak", {
      method: "POST",
      headers: JSON_HEADERS,
      body: JSON.stringify({ text, language }),
    });
    if (mine !== token) return false;
    const bytes = Uint8Array.from(atob(r.audio), (c) => c.charCodeAt(0));
    const pcm = new Int16Array(bytes.buffer, 0, bytes.length >> 1);
    const context = ensure();
    const audio = context.createBuffer(1, pcm.length, r.sample_rate);
    const channel = audio.getChannelData(0);
    for (let i = 0; i < pcm.length; i++) channel[i] = pcm[i] / 32768;
    source = context.createBufferSource();
    source.buffer = audio;
    source.playbackRate.value = slow ? 0.85 : 1;
    source.connect(context.destination);
    source.onended = () => {
      if (mine === token) {
        source = null;
        onEnd?.();
      }
    };
    onStart?.();
    source.start();
    return true;
  }

  async function toWav(blob) {
    const context = ensure();
    const decoded = await context.decodeAudioData(await blob.arrayBuffer());
    const offline = new OfflineAudioContext(
      1,
      Math.max(1, Math.ceil(decoded.duration * 16000)),
      16000,
    );
    const node = offline.createBufferSource();
    node.buffer = decoded;
    node.connect(offline.destination);
    node.start(0);
    const rendered = await offline.startRendering();
    return wavBase64(rendered.getChannelData(0), 16000);
  }

  // Records until you stop talking (or tap the mic again). Rejects with
  // Error("no-speech") or Error("aborted"), or the browser's microphone error.
  async function record({
    maxMs = 20000,
    silenceMs = 1400,
    waitMs = 9000,
  } = {}) {
    stop();
    const mine = token;
    const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
    if (mine !== token) {
      stream.getTracks().forEach((t) => t.stop());
      throw new Error("aborted");
    }
    const context = ensure();
    const input = context.createMediaStreamSource(stream);
    const analyser = context.createAnalyser();
    analyser.fftSize = 512;
    input.connect(analyser);
    const samples = new Uint8Array(analyser.fftSize);
    const recorder = new MediaRecorder(stream);
    const chunks = [];
    recorder.ondataavailable = (e) => e.data.size && chunks.push(e.data);
    return new Promise((resolve, reject) => {
      let heard = false,
        aborted = false,
        frame = 0;
      const started = performance.now();
      let lastVoice = started;
      const finish = (abort = false) => {
        aborted ||= abort;
        cancelAnimationFrame(frame);
        endRecording = null;
        input.disconnect();
        stream.getTracks().forEach((t) => t.stop());
        onLevel(0);
        if (recorder.state !== "inactive") recorder.stop();
      };
      recorder.onstop = async () => {
        if (aborted || mine !== token) return reject(new Error("aborted"));
        if (!heard)
          return reject(
            Object.assign(new Error("no-speech"), { peak: lastPeak }),
          );
        try {
          resolve(await toWav(new Blob(chunks, { type: recorder.mimeType })));
        } catch (e) {
          reject(e);
        }
      };
      endRecording = finish;
      // Adaptive threshold: speech must clearly rise above the quietest level seen.
      let floor = 1,
        peak = 0,
        loud = 0;
      const tick = () => {
        analyser.getByteTimeDomainData(samples);
        const rms = Math.sqrt(
          samples.reduce((sum, n) => sum + ((n - 128) / 128) ** 2, 0) /
            samples.length,
        );
        onLevel(Math.min(16, Math.round(rms * 55)));
        peak = Math.max(peak, rms);
        floor = Math.min(floor, Math.max(rms, 0.0005));
        const now = performance.now();
        const threshold = Math.max(0.01, floor * 3);
        if (rms > threshold) {
          loud++;
          lastVoice = now;
          if (loud >= 3) heard = true;
        } else loud = 0;
        if (
          (heard && now - lastVoice > silenceMs) ||
          now - started > maxMs ||
          (!heard && now - started > waitMs)
        ) {
          lastPeak = peak;
          return finish();
        }
        frame = requestAnimationFrame(tick);
      };
      recorder.start();
      tick();
    });
  }

  return {
    speak,
    record,
    stop,
    ensure,
    finish: () => endRecording?.(false),
    recording: () => endRecording !== null,
  };
}

export async function transcribe(audio, language) {
  return call("/transcribe", {
    method: "POST",
    headers: JSON_HEADERS,
    body: JSON.stringify({ audio, language }),
  });
}
