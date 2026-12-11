(function () {
  var activeRequest = 0;
  var startupTimer = null;

  function selectArabicVoice() {
    if (!window.speechSynthesis || typeof window.speechSynthesis.getVoices !== 'function') return null;
    var voices = window.speechSynthesis.getVoices().filter(function (voice) {
      return /^ar(?:[-_]|$)/i.test(voice.lang);
    });
    var localVoices = voices.filter(function (voice) {
      return voice.localService === true;
    });
    if (localVoices.length) voices = localVoices;
    var maleNames = /male|ذكر|hamed|hamid|naayf|nayeef|sami|omar|hamdan|majed|rashid|khalid|نايف|سامي|عمر|حامد|ماجد|راشد|خالد/i;
    var iraqiVoices = voices.filter(function (voice) {
      return /^ar[-_]IQ$/i.test(voice.lang);
    });
    var regionalVoices = voices.filter(function (voice) {
      return /^ar[-_](SA|EG|JO|LB|AE|KW)$/i.test(voice.lang);
    });
    return iraqiVoices.find(function (voice) { return maleNames.test(voice.name); })
      || regionalVoices.find(function (voice) { return maleNames.test(voice.name); })
      || voices.find(function (voice) { return maleNames.test(voice.name); })
      || iraqiVoices[0]
      || regionalVoices[0]
      || voices[0]
      || null;
  }

  function cancel() {
    activeRequest += 1;
    if (startupTimer !== null) {
      window.clearTimeout(startupTimer);
      startupTimer = null;
    }
    if (window.speechSynthesis && typeof window.speechSynthesis.cancel === 'function') {
      window.speechSynthesis.cancel();
    }
  }

  function speak(text, handlers) {
    handlers = handlers || {};
    cancel();
    var requestId = activeRequest;
    var synthesis = window.speechSynthesis;

    function reportError(code, error) {
      if (requestId === activeRequest && typeof handlers.onError === 'function') {
        handlers.onError(code, error);
      }
    }

    if (!synthesis || typeof synthesis.speak !== 'function'
      || typeof window.SpeechSynthesisUtterance !== 'function') {
      reportError('speech-unsupported');
      return;
    }
    if (typeof text !== 'string' || !text.trim()) {
      reportError('text-empty');
      return;
    }

    var voice = selectArabicVoice();
    try {
      var utterance = new window.SpeechSynthesisUtterance(text.trim());
      if (voice) utterance.voice = voice;
      utterance.lang = voice ? voice.lang.replace(/_/g, '-') : 'ar';
      utterance.pitch = 0.78;
      utterance.rate = 0.88;
      utterance.volume = 1;
      startupTimer = window.setTimeout(function () {
        if (requestId !== activeRequest) return;
        startupTimer = null;
        reportError('speech-start-timeout');
        synthesis.cancel();
      }, 7000);
      utterance.onstart = function () {
        if (requestId !== activeRequest) return;
        if (startupTimer !== null) {
          window.clearTimeout(startupTimer);
          startupTimer = null;
        }
        if (typeof handlers.onStart === 'function') handlers.onStart();
      };
      utterance.onend = function () {
        if (requestId !== activeRequest) return;
        if (startupTimer !== null) {
          window.clearTimeout(startupTimer);
          startupTimer = null;
        }
        if (typeof handlers.onEnd === 'function') handlers.onEnd();
      };
      utterance.onerror = function (event) {
        if (requestId !== activeRequest) return;
        if (startupTimer !== null) {
          window.clearTimeout(startupTimer);
          startupTimer = null;
        }
        if (event.error === 'canceled' || event.error === 'interrupted') return;
        var code = event.error === 'language-unavailable'
          || event.error === 'voice-unavailable'
          || event.error === 'synthesis-unavailable'
          ? 'arabic-voice-unavailable'
          : event.error === 'not-allowed' ? 'speech-blocked' : 'speech-error';
        reportError(code, event);
      };
      if (synthesis.paused && typeof synthesis.resume === 'function') synthesis.resume();
      synthesis.speak(utterance);
    } catch (error) {
      if (startupTimer !== null) {
        window.clearTimeout(startupTimer);
        startupTimer = null;
      }
      reportError('speech-error', error);
    }
  }

  window.UnionArabicSpeech = { speak: speak, cancel: cancel };
}());
