/**
 * Universal TTS Voice Engine with Cloud Fallback
 * Low-end budget smartphones frequently lack native Kannada (kn-IN) TTS models in Chrome/Android WebViews.
 * This wrapper detects if the target language is installed locally on the farmer's device;
 * if missing, it seamlessly fetches high-clarity synthesized audio directly from the cloud endpoint.
 */

export const speakDiagnosticResponse = async (
  text: string, 
  langCode: string = 'kn-IN', 
  onEnd?: () => void
) => {
  if (!('speechSynthesis' in window)) {
    await playCloudFallbackAudio(text, langCode, onEnd);
    return;
  }

  // Ensure voices are populated (handling async voice loading on WebViews)
  let voices = window.speechSynthesis.getVoices();
  if (!voices || voices.length === 0) {
    await new Promise<void>((resolve) => {
      const onVoicesChanged = () => {
        window.speechSynthesis.removeEventListener('voiceschanged', onVoicesChanged);
        resolve();
      };
      window.speechSynthesis.addEventListener('voiceschanged', onVoicesChanged);
      setTimeout(resolve, 200); // 200ms timeout fallback
    });
    voices = window.speechSynthesis.getVoices();
  }

  const primaryPrefix = langCode.toLowerCase().split('-')[0];
  const targetVoice = voices.find(v => {
    const vLang = v.lang.toLowerCase();
    return vLang.startsWith(langCode.toLowerCase()) || vLang.startsWith(primaryPrefix);
  });

  if (targetVoice) {
    window.speechSynthesis.cancel(); // Clear existing speech queue
    const utterance = new SpeechSynthesisUtterance(text);
    utterance.voice = targetVoice;
    utterance.lang = targetVoice.lang || langCode;
    utterance.rate = 0.9; // Slightly slower pacing for agricultural clarity
    utterance.pitch = 1.0;
    if (onEnd) utterance.onend = onEnd;
    window.speechSynthesis.speak(utterance);
  } else {
    // Fallback if low-end device does not have native Kannada/Hindi voice engine installed
    console.info(`[TTS ENGINE] No local voice engine for ${langCode}. Falling back to Cloud TTS.`);
    await playCloudFallbackAudio(text, langCode, onEnd);
  }
};

export const playCloudFallbackAudio = async (
  text: string, 
  langCode: string = 'kn-IN', 
  onEnd?: () => void
) => {
  try {
    const res = await fetch('/api/tts/cloud-fallback', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ text, langCode })
    });
    
    if (!res.ok) throw new Error('Cloud TTS generation failed');
    
    const blob = await res.blob();
    const audioUrl = URL.createObjectURL(blob);
    const audio = new Audio(audioUrl);
    if (onEnd) audio.onended = onEnd;
    await audio.play();
  } catch (err) {
    console.error('TTS execution error:', err);
  }
};

export default speakDiagnosticResponse;
