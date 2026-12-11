(function () {
  function drawTextOverlay(context, text, width, height) {
    if (!text) return;
    var padding = Math.max(18, Math.round(width * 0.025));
    var fontSize = Math.max(24, Math.round(width * 0.04));
    context.save();
    context.direction = 'rtl';
    context.font = '700 ' + fontSize + 'px Tajawal, Arial, sans-serif';
    context.textAlign = 'right';
    context.textBaseline = 'middle';
    var maxWidth = width - padding * 2;
    var measuredWidth = Math.min(maxWidth, context.measureText(text).width);
    var boxHeight = fontSize + padding * 0.8;
    var boxWidth = Math.min(maxWidth, measuredWidth + padding);
    var left = width - padding - boxWidth;
    var top = height - padding - boxHeight;
    context.fillStyle = 'rgba(0,0,0,.68)';
    context.fillRect(left, top, boxWidth, boxHeight);
    context.fillStyle = '#fff';
    context.fillText(text, width - padding * 1.5, top + boxHeight / 2, maxWidth);
    context.restore();
  }

  function drawSticker(context, sticker, width, height) {
    if (!sticker) return;
    var padding = Math.max(18, Math.round(width * 0.025));
    var size = Math.max(40, Math.round(width * 0.09));
    var centerX = padding + size / 2;
    var centerY = padding + size / 2;
    context.save();
    context.beginPath();
    context.arc(centerX, centerY, size / 2, 0, Math.PI * 2);
    context.fillStyle = 'rgba(255,255,255,.92)';
    context.fill();
    context.font = Math.round(size * 0.58) + 'px Arial, sans-serif';
    context.textAlign = 'center';
    context.textBaseline = 'middle';
    context.fillText(sticker, centerX, centerY + 1);
    context.restore();
  }

  function exportEditedVideo(video, start, end, blur, overlayText, sticker) {
    if (!window.MediaRecorder || !HTMLCanvasElement.prototype.captureStream
      || typeof video.captureStream !== 'function') {
      return Promise.reject(new Error('هذا المتصفح لا يدعم تحرير الفيديو مع الصوت. جرّب متصفحًا أحدث.'));
    }
    if (video.videoWidth < 1 || video.videoHeight < 1 || !Number.isFinite(video.duration)) {
      return Promise.reject(new Error('انتظر اكتمال تحميل معاينة الفيديو ثم أعد المحاولة.'));
    }
    if (!Number.isFinite(start) || !Number.isFinite(end) || start < 0
      || end > video.duration || end - start < 0.5) {
      return Promise.reject(new Error('حدد بداية ونهاية صحيحتين، على ألا تقل مدة المقطع عن نصف ثانية.'));
    }

    var scale = Math.min(1, 1920 / video.videoWidth, 1080 / video.videoHeight);
    var canvas = document.createElement('canvas');
    canvas.width = Math.max(1, Math.round(video.videoWidth * scale));
    canvas.height = Math.max(1, Math.round(video.videoHeight * scale));
    var context = canvas.getContext('2d');
    if (!context || (blur > 0 && !('filter' in context))) {
      return Promise.reject(new Error('تأثير التغويش غير مدعوم في هذا المتصفح.'));
    }

    var canvasStream;
    var sourceStream;
    try {
      canvasStream = canvas.captureStream(30);
      sourceStream = video.captureStream();
    } catch (error) {
      if (canvasStream) canvasStream.getTracks().forEach(function (track) { track.stop(); });
      return Promise.reject(new Error('تعذر تجهيز صوت الفيديو للتحرير.'));
    }
    if (!canvasStream || !sourceStream) {
      if (canvasStream) canvasStream.getTracks().forEach(function (track) { track.stop(); });
      return Promise.reject(new Error('تعذر تجهيز مسارات الفيديو للتحرير.'));
    }
    sourceStream.getAudioTracks().forEach(function (track) { canvasStream.addTrack(track); });

    var mimeTypes = [
      'video/webm;codecs=vp9,opus',
      'video/webm;codecs=vp8,opus',
      'video/webm',
      'video/mp4'
    ];
    var mimeType = mimeTypes.find(function (type) {
      return MediaRecorder.isTypeSupported && MediaRecorder.isTypeSupported(type);
    });
    if (MediaRecorder.isTypeSupported && !mimeType) {
      canvasStream.getTracks().forEach(function (track) { track.stop(); });
      sourceStream.getTracks().forEach(function (track) { track.stop(); });
      return Promise.reject(new Error('صيغة تصدير الفيديو غير مدعومة في هذا المتصفح.'));
    }

    var recorder;
    try {
      recorder = mimeType
        ? new MediaRecorder(canvasStream, {
          mimeType: mimeType,
          videoBitsPerSecond: 2500000,
          audioBitsPerSecond: 128000
        })
        : new MediaRecorder(canvasStream, { videoBitsPerSecond: 2500000, audioBitsPerSecond: 128000 });
    } catch (error) {
      canvasStream.getTracks().forEach(function (track) { track.stop(); });
      sourceStream.getTracks().forEach(function (track) { track.stop(); });
      return Promise.reject(new Error('تعذر بدء تحرير الفيديو في هذا المتصفح.'));
    }

    return new Promise(function (resolve, reject) {
      var chunks = [];
      var settled = false;
      var frameRequest = 0;
      function cleanup() {
        cancelAnimationFrame(frameRequest);
        video.removeEventListener('timeupdate', onTimeUpdate);
        video.removeEventListener('ended', stopRecording);
        video.removeEventListener('seeked', onSeeked);
        video.pause();
        canvasStream.getTracks().forEach(function (track) { track.stop(); });
        sourceStream.getTracks().forEach(function (track) { track.stop(); });
      }
      function fail(error) {
        if (settled) return;
        settled = true;
        cleanup();
        if (recorder.state !== 'inactive') {
          try { recorder.stop(); } catch (stopError) { console.error('Could not stop failed video export.', stopError); }
        }
        reject(error);
      }
      function stopRecording() {
        if (recorder.state !== 'inactive') recorder.stop();
      }
      function drawFrame() {
        if (settled) return;
        if (video.readyState >= 2) {
          context.clearRect(0, 0, canvas.width, canvas.height);
          context.save();
          var blurScale = canvas.width / Math.max(1, video.clientWidth);
          context.filter = blur ? 'blur(' + (blur * blurScale) + 'px)' : 'none';
          context.drawImage(video, 0, 0, canvas.width, canvas.height);
          context.restore();
          drawTextOverlay(context, overlayText, canvas.width, canvas.height);
          drawSticker(context, sticker, canvas.width, canvas.height);
        }
        if (video.currentTime >= end) stopRecording();
        else frameRequest = requestAnimationFrame(drawFrame);
      }
      function onTimeUpdate() {
        if (video.currentTime >= end) stopRecording();
      }
      function onSeeked() {
        video.removeEventListener('seeked', onSeeked);
        beginRecording();
      }
      function beginRecording() {
        try {
          recorder.start(250);
          video.play().then(drawFrame).catch(fail);
        } catch (error) {
          fail(new Error('تعذر تشغيل الفيديو لتطبيق التعديلات.'));
        }
      }

      recorder.ondataavailable = function (event) {
        if (event.data && event.data.size) chunks.push(event.data);
      };
      recorder.onerror = function () { fail(new Error('حدث خطأ أثناء تصدير الفيديو المعدل.')); };
      recorder.onstop = function () {
        if (settled) return;
        settled = true;
        cleanup();
        if (!chunks.length) {
          reject(new Error('لم يتم إنشاء ملف فيديو معدل.'));
          return;
        }
        resolve(new Blob(chunks, { type: recorder.mimeType || mimeType || 'video/webm' }));
      };
      video.addEventListener('timeupdate', onTimeUpdate);
      video.addEventListener('ended', stopRecording);
      video.pause();
      if (Math.abs(video.currentTime - start) < 0.05) beginRecording();
      else {
        video.addEventListener('seeked', onSeeked);
        video.currentTime = start;
      }
    });
  }

  window.UnionVideoEditor = {
    exportEditedVideo: exportEditedVideo
  };
}());
