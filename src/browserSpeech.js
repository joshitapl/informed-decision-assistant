/** Key-free browser adapter. No credentials, background recording, or automatic retries.
 * Optional providers must implement this same interface after explicit user opt-in:
 * listen({language,onResult,onInterim,onError}), speak(text,{language,slow,onEnd}),
 * stop(), dispose(). No Sarvam/BHASHINI adapter is claimed as operational.
 */
export function createBrowserSpeech(
  { onState = () => {}, onLevel = () => {}, onWarning = () => {} },
  env = globalThis,
) {
  let generation = 0,
    recognition = null,
    stream = null,
    context = null,
    frame = null,
    timer = null,
    utterance = null;
  const release = () => {
    if (timer !== null) env.clearTimeout(timer);
    timer = null;
    if (frame !== null) env.cancelAnimationFrame(frame);
    frame = null;
    stream?.getTracks().forEach((track) => track.stop());
    stream = null;
    if (context && context.state !== "closed") context.close().catch(() => {});
    context = null;
    onLevel(0);
  };
  const stop = () => {
    generation++;
    if (recognition) {
      recognition.onstart =
        recognition.onresult =
        recognition.onerror =
        recognition.onend =
        recognition.onspeechstart =
          null;
      try {
        recognition.abort();
      } catch {}
      recognition = null;
    }
    if (utterance) {
      utterance.onend = utterance.onerror = null;
      utterance = null;
    }
    env.speechSynthesis?.cancel();
    release();
    onState("idle");
  };
  async function listen({ language, onResult, onInterim = () => {}, onError }) {
    stop();
    const token = generation;
    onState("processing");
    const SR = env.SpeechRecognition || env.webkitSpeechRecognition;
    if (!SR || !env.navigator?.mediaDevices?.getUserMedia) {
      onState("idle");
      onError("unsupported");
      return;
    }
    let received = false;
    const fail = (code) => {
      if (token !== generation) return;
      stop();
      onError(code);
    };
    // Bound permission waits too. A late stream is stopped rather than adopted.
    timer = env.setTimeout(() => fail("no-speech"), 30000);
    try {
      const acquired = await env.navigator.mediaDevices.getUserMedia({
        audio: true,
      });
      if (token !== generation) {
        acquired.getTracks().forEach((track) => track.stop());
        return;
      }
      stream = acquired;
      try {
        const AC = env.AudioContext || env.webkitAudioContext;
        if (AC) {
          context = new AC();
          await context.resume();
          if (token !== generation) return;
          const analyser = context.createAnalyser();
          analyser.fftSize = 256;
          context.createMediaStreamSource(stream).connect(analyser);
          const samples = new Uint8Array(analyser.fftSize);
          const meter = () => {
            if (token !== generation) return;
            analyser.getByteTimeDomainData(samples);
            const rms = Math.sqrt(
              samples.reduce((sum, n) => sum + ((n - 128) / 128) ** 2, 0) /
                samples.length,
            );
            onLevel(Math.min(16, Math.round(rms * 55)));
            frame = env.requestAnimationFrame(meter);
          };
          meter();
        }
      } catch {
        if (token !== generation) return;
        onWarning("Input level unavailable; recognition can still be used.");
      }
      if (token !== generation) return;
      recognition = new SR();
      const r = recognition;
      r.lang = language;
      r.interimResults = true;
      r.continuous = false;
      r.maxAlternatives = 1;
      r.onstart = () => {
        if (token === generation) onState("listening");
      };
      r.onspeechstart = () => {
        if (token === generation) env.speechSynthesis?.cancel();
      };
      r.onerror = (e) => fail(e.error);
      r.onresult = (e) => {
        if (token !== generation || received) return;
        const results = Array.from(e.results);
        const text = results
          .map((item) => item[0]?.transcript || "")
          .join(" ")
          .trim();
        onInterim(text);
        if (results.length && results.every((item) => item.isFinal) && text) {
          received = true;
          const confidence = Math.min(
            ...results.map((item) => item[0]?.confidence ?? 0),
          );
          stop();
          onResult({ text, confidence });
        }
      };
      r.onend = () => {
        if (token !== generation) return;
        stop();
        if (!received) onError("no-speech");
      };
      r.start();
    } catch (e) {
      fail(e.name || "audio-capture");
    }
  }
  function speak(text, { language, slow = false, onEnd = () => {} }) {
    stop();
    const token = generation;
    if (!text) return;
    if (!env.speechSynthesis || !env.SpeechSynthesisUtterance) {
      onWarning("Speech output unavailable. Read the displayed text.");
      return;
    }
    try {
      const u = new env.SpeechSynthesisUtterance(text);
      utterance = u;
      u.lang = language;
      u.rate = slow ? 0.78 : 1;
      const voices = env.speechSynthesis.getVoices();
      const voice =
        voices.find((v) => v.lang === language) ||
        voices.find((v) => v.lang?.split("-")[0] === language.split("-")[0]);
      if (voice) u.voice = voice;
      else if (voices.length)
        onWarning(
          "A matching voice is not installed. Browser pronunciation may vary; text remains available.",
        );
      onState("speaking");
      u.onend = () => {
        if (token !== generation) return;
        utterance = null;
        onState("idle");
        onEnd();
      };
      u.onerror = () => {
        if (token !== generation) return;
        utterance = null;
        onState("idle");
        onWarning("Speech output failed. Use the displayed text or retry.");
      };
      env.speechSynthesis.speak(u);
    } catch {
      onState("idle");
      onWarning("Speech output failed. Use text or retry.");
    }
  }
  return { listen, speak, stop, dispose: stop };
}
