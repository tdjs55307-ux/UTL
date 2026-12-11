(function () {
  var activeButton = null;
  var activeRequest = 0;

  function resetButton(button) {
    button.disabled = false;
    button.setAttribute('aria-pressed', 'false');
    button.setAttribute('aria-label', 'استمع إلى النص');
    button.querySelector('span').textContent = 'استمع';
  }

  function stopReading() {
    activeRequest += 1;
    if (activeButton) resetButton(activeButton);
    activeButton = null;
    window.UnionArabicSpeech.cancel();
  }

  function showButtonError(button, requestId, message, error) {
    if (activeButton !== button || requestId !== activeRequest) return;
    activeButton = null;
    resetButton(button);
    button.querySelector('span').textContent = message;
    if (error) console.error('Could not read the post aloud.', error);
    window.setTimeout(function () {
      if (button.isConnected && button.getAttribute('aria-pressed') === 'false') {
        button.querySelector('span').textContent = 'استمع';
      }
    }, 3500);
  }

  function readText(button, getText) {
    if (activeButton === button) {
      stopReading();
      return;
    }

    stopReading();
    var text = typeof getText === 'function' ? getText() : getText;
    if (typeof text !== 'string' || !text.trim()) {
      button.querySelector('span').textContent = 'لا يوجد نص';
      return;
    }

    activeButton = button;
    var requestId = activeRequest;
    button.setAttribute('aria-pressed', 'true');
    button.setAttribute('aria-label', 'إيقاف القراءة الصوتية');
    button.querySelector('span').textContent = 'جارٍ التحضير';

    window.UnionArabicSpeech.speak(text, {
      onStart: function () {
        if (activeButton === button && requestId === activeRequest) {
          button.querySelector('span').textContent = 'إيقاف';
        }
      },
      onEnd: function () {
        if (activeButton !== button || requestId !== activeRequest) return;
        activeButton = null;
        activeRequest += 1;
        resetButton(button);
      },
      onError: function (code, error) {
        var message = code === 'speech-unsupported'
          ? 'الصوت غير مدعوم'
          : code === 'arabic-voice-unavailable'
            ? 'لا يتوفر محرك صوت عربي. فعّل أو ثبّت صوتًا عربيًا في إعدادات الجهاز.'
            : code === 'speech-blocked'
              ? 'لم يسمح المتصفح بتشغيل الصوت. اضغط استمع مرة أخرى.'
              : code === 'speech-start-timeout'
                ? 'لم يبدأ الصوت. تحقق من تفعيل محرك النطق العربي في الجهاز.'
              : code === 'text-empty' ? 'لا يوجد نص' : 'تعذر تشغيل الصوت';
        showButtonError(button, requestId, message, error);
      }
    });
  }

  function addSpeechButton(container, textSource) {
    if (!container || typeof textSource === 'undefined' || container.querySelector('.speech-button')) return;

    var button = document.createElement('button');
    button.className = 'speech-button';
    button.type = 'button';
    button.setAttribute('aria-label', 'استمع إلى النص');
    button.setAttribute('aria-pressed', 'false');
    button.title = 'استمع بصوت عربي';
    button.innerHTML = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M11 5 6 9H3v6h3l5 4V5ZM15.5 8.5a5 5 0 0 1 0 7m3-10a9 9 0 0 1 0 13"></path></svg><span>استمع</span>';
    button.querySelector('span').setAttribute('aria-live', 'polite');
    container.appendChild(button);
    button.addEventListener('click', function () { readText(button, textSource); });
  }

  function contentText(container) {
    return Array.prototype.map.call(container.querySelectorAll('h1, h2, h3, p, figcaption'), function (node) {
      return node.textContent.trim();
    }).filter(Boolean).join('. ');
  }

  window.UnionSpeech = { addButton: addSpeechButton };

  function initializeSpeechButtons(root) {
    var targets = [];
    if (root.matches && root.matches('.post-content')) targets.push(root);
    if (root.querySelectorAll) {
      Array.prototype.push.apply(targets, root.querySelectorAll('.post-content'));
    }
    targets.forEach(function (target) {
      addSpeechButton(target, function () { return contentText(target); });
    });
  }

  initializeSpeechButtons(document);
  new MutationObserver(function (mutations) {
    mutations.forEach(function (mutation) {
      mutation.addedNodes.forEach(function (node) {
        if (node.nodeType === 1) initializeSpeechButtons(node);
      });
    });
  }).observe(document.body, { childList: true, subtree: true });

  function formatTime(seconds) {
    if (!Number.isFinite(seconds)) return '0:00';
    var minutes = Math.floor(seconds / 60);
    var remainder = Math.floor(seconds % 60);
    return minutes + ':' + String(remainder).padStart(2, '0');
  }

  document.querySelectorAll('video.latest-news__video, .post-media video').forEach(function (video) {
    if (video.closest('.video-wrap')) return;

    video.removeAttribute('controls');
    var wrap = document.createElement('div');
    wrap.className = 'video-wrap';
    video.parentNode.insertBefore(wrap, video);
    wrap.appendChild(video);

    var controls = document.createElement('div');
    controls.className = 'video-controls';
    controls.innerHTML =
      '<button class="video-control video-play" type="button" aria-label="تشغيل"></button>' +
      '<input class="video-progress" type="range" min="0" max="100" value="0" aria-label="تقدم الفيديو">' +
      '<span class="video-time">0:00 / 0:00</span>' +
      '<button class="video-control video-share" type="button" aria-label="مشاركة الفيديو"></button>' +
      '<button class="video-control video-fullscreen" type="button" aria-label="ملء الشاشة"></button>';
    wrap.appendChild(controls);

    var playButton = controls.querySelector('.video-play');
    var shareButton = controls.querySelector('.video-share');
    var fullscreenButton = controls.querySelector('.video-fullscreen');
    var progress = controls.querySelector('.video-progress');
    var timeLabel = controls.querySelector('.video-time');

    function playIcon() {
      return '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M8 5v14l11-7Z"></path></svg>';
    }
    function pauseIcon() {
      return '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M7 5h4v14H7zm6 0h4v14h-4z"></path></svg>';
    }
    function fullscreenIcon() {
      return '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M8 3H3v5m13-5h5v5M8 21H3v-5m13 5h5v-5"></path></svg>';
    }
    function shareIcon() {
      return '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M18 8 12 3v4C7 7 4 10 3 16c2-3 5-4 9-4v4l6-8Z"></path></svg>';
    }

    playButton.innerHTML = playIcon();
    shareButton.innerHTML = shareIcon();
    fullscreenButton.innerHTML = fullscreenIcon();

    var shareMenu = document.createElement('div');
    shareMenu.className = 'video-share-menu';
    shareMenu.setAttribute('role', 'menu');
    var videoUrl = new URL(video.currentSrc || video.querySelector('source').src, window.location.href).href;
    var shareText = 'شاهد هذا الفيديو من اتحاد نقابات العاملين في النقل والسياحة وخدماتها في العراق';
    shareMenu.innerHTML =
      '<a role="menuitem" target="_blank" rel="noopener" href="https://wa.me/?text=' + encodeURIComponent(shareText + ' ' + videoUrl) + '">واتساب</a>' +
      '<a role="menuitem" target="_blank" rel="noopener" href="https://t.me/share/url?url=' + encodeURIComponent(videoUrl) + '&text=' + encodeURIComponent(shareText) + '">تيليغرام</a>' +
      '<a role="menuitem" target="_blank" rel="noopener" href="https://www.facebook.com/dialog/send?link=' + encodeURIComponent(videoUrl) + '&redirect_uri=' + encodeURIComponent(window.location.href) + '">ماسنجر</a>' +
      '<button role="menuitem" class="copy-video-link" type="button">نسخ رابط الفيديو</button>' +
      '<button role="menuitem" class="native-video-share" type="button">مشاركة عبر الأجهزة</button>';
    wrap.appendChild(shareMenu);

    shareButton.addEventListener('click', function (event) {
      event.stopPropagation();
      shareMenu.classList.toggle('is-open');
      shareButton.setAttribute('aria-expanded', shareMenu.classList.contains('is-open') ? 'true' : 'false');
    });
    shareMenu.addEventListener('click', function (event) { event.stopPropagation(); });

    shareMenu.querySelector('.copy-video-link').addEventListener('click', function () {
      navigator.clipboard.writeText(videoUrl).then(function () {
        shareMenu.querySelector('.copy-video-link').textContent = 'تم نسخ الرابط';
        window.setTimeout(function () { shareMenu.querySelector('.copy-video-link').textContent = 'نسخ رابط الفيديو'; }, 1800);
      }).catch(function () {
        window.prompt('انسخ رابط الفيديو:', videoUrl);
      });
    });
    shareMenu.querySelector('.native-video-share').addEventListener('click', function () {
      if (!navigator.share) {
        window.prompt('انسخ رابط الفيديو للمشاركة:', videoUrl);
        return;
      }
      navigator.share({ title: shareText, text: shareText, url: videoUrl }).catch(function () {});
    });
    document.addEventListener('click', function () {
      shareMenu.classList.remove('is-open');
      shareButton.setAttribute('aria-expanded', 'false');
    });

    playButton.addEventListener('click', function () {
      if (video.paused) video.play();
      else video.pause();
    });
    video.addEventListener('play', function () {
      wrap.classList.add('is-playing');
      playButton.innerHTML = pauseIcon();
      playButton.setAttribute('aria-label', 'إيقاف مؤقت');
    });
    video.addEventListener('pause', function () {
      wrap.classList.remove('is-playing');
      playButton.innerHTML = playIcon();
      playButton.setAttribute('aria-label', 'تشغيل');
    });
    fullscreenButton.addEventListener('click', function () {
      if (document.fullscreenElement) document.exitFullscreen();
      else if (wrap.requestFullscreen) wrap.requestFullscreen();
    });
    progress.addEventListener('input', function () {
      if (video.duration) video.currentTime = (Number(progress.value) / 100) * video.duration;
    });
    video.addEventListener('loadedmetadata', function () {
      timeLabel.textContent = '0:00 / ' + formatTime(video.duration);
    });
    video.addEventListener('timeupdate', function () {
      var percent = video.duration ? (video.currentTime / video.duration) * 100 : 0;
      progress.value = String(percent);
      progress.style.setProperty('--progress', percent + '%');
      timeLabel.textContent = formatTime(video.currentTime) + ' / ' + formatTime(video.duration);
    });
  });
}());
