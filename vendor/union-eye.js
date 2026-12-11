(function () {
  var form = document.getElementById('eye-submission-form');
  var fileInput = document.getElementById('eye-file');
  var preview = document.getElementById('eye-preview');
  var editor = document.getElementById('eye-video-editor');
  var trimStart = document.getElementById('eye-trim-start');
  var trimEnd = document.getElementById('eye-trim-end');
  var blurInput = document.getElementById('eye-blur');
  var overlayInput = document.getElementById('eye-overlay-text');
  var applyButton = document.getElementById('eye-apply-edits');
  var editorStatus = document.getElementById('eye-editor-status');
  var submitButton = document.getElementById('eye-submit');
  var submitStatus = document.getElementById('eye-submit-status');
  var publicationList = document.getElementById('eye-publication-list');
  var formPanel = document.getElementById('eye-submission-panel');
  var openFormButton = document.getElementById('eye-open-form');
  var selectedFile = null;
  var editedFile = null;
  var previewUrl = '';
  var previewVideo = null;
  var publicationUrls = [];
  var renderSequence = 0;
  var pendingSubmissionId = '';
  var viewerId = '';
  var viewerIdStorageKey = 'union-eye-viewer-id-v1';

  function setStatus(node, message, isError) {
    node.textContent = message;
    node.dataset.error = isError ? 'true' : 'false';
  }

  function getViewerId() {
    if (viewerId) return viewerId;
    viewerId = localStorage.getItem(viewerIdStorageKey);
    if (!viewerId) {
      viewerId = window.SiteContent.createId();
      localStorage.setItem(viewerIdStorageKey, viewerId);
    }
    return viewerId;
  }

  function formatEnglishDate(timestamp) {
    return new Date(timestamp).toLocaleString('en-US', {
      year: 'numeric',
      month: 'short',
      day: 'numeric',
      hour: 'numeric',
      minute: '2-digit',
      hour12: true
    });
  }

  function showInteractionError(article, error, message) {
    var status = article.querySelector('.interaction-status');
    status.textContent = message;
    status.dataset.error = 'true';
    console.error('Could not update a Union Eye post interaction.', error);
  }

  function requireMember() {
    return typeof window.requireSiteProfile !== 'function' || window.requireSiteProfile();
  }

  function renderComment(comment) {
    if (!comment || typeof comment.text !== 'string' || !comment.text.trim()) return null;
    var item = document.createElement('article');
    item.className = 'publication-comment';
    var header = document.createElement('header');
    var author = document.createElement('strong');
    author.textContent = typeof comment.author === 'string' && comment.author.trim()
      ? comment.author
      : 'مستخدم';
    header.appendChild(author);
    if (Number.isFinite(Number(comment.createdAt)) && Number(comment.createdAt) > 0) {
      var time = document.createElement('time');
      var createdAt = Number(comment.createdAt);
      time.dateTime = new Date(createdAt).toISOString();
      time.textContent = formatEnglishDate(createdAt);
      time.lang = 'en';
      time.dir = 'ltr';
      header.appendChild(time);
    }
    var text = document.createElement('p');
    text.textContent = comment.text;
    item.appendChild(header);
    item.appendChild(text);
    return item;
  }

  function attachPublicationInteractions(article, report) {
    var likedBy = Array.isArray(report.likedBy) ? report.likedBy : [];
    var comments = Array.isArray(report.comments) ? report.comments : [];
    var actions = document.createElement('div');
    actions.className = 'publication-actions';
    actions.setAttribute('aria-label', 'التفاعلات');

    var likeButton = document.createElement('button');
    likeButton.className = 'publication-action';
    likeButton.type = 'button';
    likeButton.dataset.action = 'like';
    likeButton.setAttribute('aria-pressed', likedBy.indexOf(getViewerId()) !== -1 ? 'true' : 'false');
    likeButton.setAttribute('aria-label', 'إعجاب، ' + likedBy.length);
    if (likeButton.getAttribute('aria-pressed') === 'true') likeButton.classList.add('is-active');
    likeButton.innerHTML = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M7 10v11H3V10h4zm3 11h7.2a2 2 0 0 0 2-1.6l1.5-7A2 2 0 0 0 17.8 10H13l.7-3.2A2.4 2.4 0 0 0 11.4 4L7 10v11"></path></svg><span>إعجاب</span>';
    var likeCount = document.createElement('span');
    likeCount.className = 'publication-action-count';
    likeCount.textContent = String(likedBy.length);
    likeCount.hidden = likedBy.length === 0;
    likeButton.appendChild(likeCount);

    var commentButton = document.createElement('button');
    commentButton.className = 'publication-action';
    commentButton.type = 'button';
    commentButton.dataset.action = 'comment';
    commentButton.setAttribute('aria-label', 'تعليق، ' + comments.length);
    commentButton.setAttribute('aria-expanded', 'false');
    commentButton.setAttribute('aria-controls', 'eye-comments-' + report.id);
    commentButton.innerHTML = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M21 11.5a8.4 8.4 0 0 1-8.5 8.5 8.3 8.3 0 0 1-4-.9L3 21l1.9-5.5a8.3 8.3 0 0 1-.9-4A8.4 8.4 0 0 1 12.5 3h.5a8.4 8.4 0 0 1 8 8v.5Z"></path></svg><span>تعليق</span>';
    var commentCount = document.createElement('span');
    commentCount.className = 'publication-action-count';
    commentCount.textContent = String(comments.length);
    commentCount.hidden = comments.length === 0;
    commentButton.appendChild(commentCount);

    var commentPanel = document.createElement('section');
    commentPanel.className = 'publication-comments';
    commentPanel.id = 'eye-comments-' + report.id;
    commentPanel.hidden = true;
    var commentList = document.createElement('div');
    commentList.className = 'publication-comment-list';
    commentList.setAttribute('aria-live', 'polite');
    comments.forEach(function (comment) {
      var item = renderComment(comment);
      if (item) commentList.appendChild(item);
    });
    var commentForm = document.createElement('form');
    commentForm.className = 'publication-comment-form';
    var commentInput = document.createElement('input');
    commentInput.type = 'text';
    commentInput.name = 'comment';
    commentInput.placeholder = 'اكتب تعليقك...';
    commentInput.setAttribute('aria-label', 'اكتب تعليقك');
    commentInput.maxLength = 500;
    commentInput.required = true;
    var commentSubmit = document.createElement('button');
    commentSubmit.type = 'submit';
    commentSubmit.textContent = 'نشر';
    commentForm.appendChild(commentInput);
    commentForm.appendChild(commentSubmit);
    var status = document.createElement('p');
    status.className = 'status interaction-status';
    status.setAttribute('role', 'status');
    status.setAttribute('aria-live', 'polite');
    commentPanel.appendChild(commentList);
    commentPanel.appendChild(commentForm);
    commentPanel.appendChild(status);

    actions.appendChild(likeButton);
    actions.appendChild(commentButton);
    article.appendChild(actions);
    article.appendChild(commentPanel);

    actions.addEventListener('click', function (event) {
      var button = event.target.closest('button[data-action]');
      if (!button) return;
      if (button.dataset.action === 'comment') {
        commentPanel.hidden = !commentPanel.hidden;
        button.setAttribute('aria-expanded', commentPanel.hidden ? 'false' : 'true');
        if (!commentPanel.hidden) commentInput.focus();
        return;
      }
      if (button.dataset.action !== 'like' || !requireMember()) return;

      try {
        var data = window.SiteContent.load();
        var current = data.eyeReports.find(function (item) { return item && item.id === report.id; });
        if (!current) throw new Error('تعذر العثور على المنشور لتحديث الإعجاب.');
        current.likedBy = Array.isArray(current.likedBy) ? current.likedBy : [];
        var id = getViewerId();
        var index = current.likedBy.indexOf(id);
        if (index === -1) current.likedBy.push(id);
        else current.likedBy.splice(index, 1);
        window.SiteContent.save(data);
      } catch (error) {
        showInteractionError(article, error, 'تعذر حفظ الإعجاب. حاول مرة أخرى.');
      }
    });

    commentForm.addEventListener('submit', function (event) {
      event.preventDefault();
      var text = commentInput.value.trim();
      if (!text) {
        commentInput.setCustomValidity('يرجى كتابة تعليق قبل النشر');
        commentInput.reportValidity();
        return;
      }
      if (!requireMember()) return;
      commentInput.setCustomValidity('');

      try {
        var data = window.SiteContent.load();
        var current = data.eyeReports.find(function (item) { return item && item.id === report.id; });
        if (!current) throw new Error('تعذر العثور على المنشور لإضافة التعليق.');
        current.comments = Array.isArray(current.comments) ? current.comments : [];
        var profile = window.siteUserProfile;
        var comment = {
          id: window.SiteContent.createId(),
          author: profile && typeof profile.name === 'string' ? profile.name : 'مستخدم',
          text: text,
          createdAt: Date.now()
        };
        current.comments.push(comment);
        window.SiteContent.save(data);
      } catch (error) {
        showInteractionError(article, error, 'تعذر نشر التعليق. حاول مرة أخرى.');
      }
    });

    commentInput.addEventListener('input', function () {
      commentInput.setCustomValidity('');
    });
  }

  function clearPreview() {
    if (previewUrl) URL.revokeObjectURL(previewUrl);
    previewUrl = '';
    previewVideo = null;
    preview.replaceChildren();
    editor.hidden = true;
    editedFile = null;
  }

  function updateVideoPreview() {
    if (!previewVideo) return;
    editedFile = null;
    setStatus(editorStatus, '', false);
    var blur = Number(blurInput.value) || 0;
    previewVideo.style.filter = blur ? 'blur(' + blur + 'px)' : 'none';
    var text = overlayInput.value.trim();
    var caption = previewVideo.parentNode.querySelector('.preview-caption');
    caption.textContent = text;
    caption.hidden = !text;
  }

  function renderPublication(report, media) {
    var article = document.createElement('article');
    article.className = 'publication';
    var heading = document.createElement('h3');
    heading.textContent = 'منشور مستخدم';
    article.appendChild(heading);
    if (Number.isFinite(Number(report.createdAt)) && Number(report.createdAt) > 0) {
      var time = document.createElement('time');
      var createdAt = Number(report.createdAt);
      time.dateTime = new Date(createdAt).toISOString();
      time.textContent = formatEnglishDate(createdAt);
      time.lang = 'en';
      time.dir = 'ltr';
      article.appendChild(time);
    }
    if (report.text) {
      var text = document.createElement('p');
      text.textContent = report.text;
      article.appendChild(text);
      if (window.UnionSpeech) {
        window.UnionSpeech.addButton(article, function () { return report.text; });
      }
    }
    if (media) {
      var element = document.createElement(media.type.indexOf('video/') === 0 ? 'video' : 'img');
      var url = media.url;
      if (!url && media.blob) {
        url = URL.createObjectURL(media.blob);
        publicationUrls.push(url);
      }
      if (!url) return;
      element.src = url;
      if (element.tagName === 'VIDEO') {
        element.controls = true;
        element.playsInline = true;
        element.preload = 'metadata';
      } else {
        element.alt = 'وسائط منشورة في عين الاتحاد';
      }
      article.appendChild(element);
    }
    attachPublicationInteractions(article, report);
    publicationList.appendChild(article);
  }

  function renderPublications() {
    if (!publicationList) return;
    var sequence = ++renderSequence;
    publicationUrls.forEach(function (url) { URL.revokeObjectURL(url); });
    publicationUrls = [];
    publicationList.replaceChildren();

    var reports;
    try {
      reports = window.SiteContent.load().eyeStories
        .filter(function (report) { return report && report.approved === true; })
        .sort(function (a, b) { return (Number(b.createdAt) || 0) - (Number(a.createdAt) || 0); });
    } catch (error) {
      var loadError = document.createElement('p');
      loadError.className = 'empty-state';
      loadError.textContent = 'تعذر تحميل منشورات عين الاتحاد.';
      publicationList.appendChild(loadError);
      console.error('Could not load approved Union Eye posts.', error);
      return;
    }

    if (!reports.length) {
      var empty = document.createElement('p');
      empty.className = 'empty-state';
      empty.textContent = 'لا توجد منشورات موافق عليها حتى الآن.';
      publicationList.appendChild(empty);
      return;
    }

    window.SiteContent.listMedia('eye-public').then(function (mediaItems) {
      if (sequence !== renderSequence) return;
      var mediaById = new Map(mediaItems.map(function (item) { return [item.id, item]; }));
      reports.forEach(function (report) {
        renderPublication(report, report.mediaId ? mediaById.get(report.mediaId) : null);
      });
    }).catch(function (error) {
      if (sequence !== renderSequence) return;
      reports.forEach(function (report) { renderPublication(report, null); });
      console.error('Could not load Union Eye media.', error);
    });
  }

  if (form) {
  fileInput.addEventListener('change', function () {
    var file = fileInput.files && fileInput.files[0];
    if (!file) return;
    clearPreview();
    selectedFile = file;
    setStatus(editorStatus, '', false);
    previewUrl = URL.createObjectURL(file);

    if (file.type.indexOf('video/') === 0) {
      var stage = document.createElement('div');
      stage.className = 'preview-stage';
      var video = document.createElement('video');
      video.controls = true;
      video.playsInline = true;
      video.preload = 'metadata';
      video.addEventListener('loadedmetadata', function () {
        trimStart.max = String(Math.max(0, video.duration - 0.5));
        trimEnd.max = String(video.duration);
        trimEnd.value = String(video.duration.toFixed(1));
      });
      video.src = previewUrl;
      var caption = document.createElement('span');
      caption.className = 'preview-caption';
      caption.hidden = true;
      stage.appendChild(video);
      stage.appendChild(caption);
      preview.appendChild(stage);
      previewVideo = video;
      trimStart.value = '0';
      trimEnd.value = '';
      blurInput.value = '0';
      overlayInput.value = '';
      editor.hidden = false;
      updateVideoPreview();
    } else {
      var image = document.createElement('img');
      image.src = previewUrl;
      image.alt = 'معاينة الصورة المرفوعة';
      image.className = 'preview-stage';
      preview.appendChild(image);
    }
  });

  blurInput.addEventListener('input', updateVideoPreview);
  overlayInput.addEventListener('input', updateVideoPreview);
  trimStart.addEventListener('input', updateVideoPreview);
  trimEnd.addEventListener('input', updateVideoPreview);

  applyButton.addEventListener('click', function () {
    if (!previewVideo || !selectedFile) return;
    applyButton.disabled = true;
    submitButton.disabled = true;
    setStatus(editorStatus, 'جارٍ تطبيق التعديلات، انتظر حتى ينتهي الفيديو...', false);
    var start = Number(trimStart.value);
    var end = Number(trimEnd.value);
    var blur = Number(blurInput.value) || 0;
    var overlayText = overlayInput.value.trim();
    Promise.resolve().then(function () {
      if (!window.UnionVideoEditor) throw new Error('أدوات تحرير الفيديو غير متاحة.');
      return window.UnionVideoEditor.exportEditedVideo(previewVideo, start, end, blur, overlayText, '');
    }).then(function (blob) {
      var extension = blob.type.indexOf('mp4') !== -1 ? 'mp4' : 'webm';
      var baseName = selectedFile.name.replace(/\.[^.]+$/, '') || 'eye-video';
      editedFile = new File([blob], baseName + '-edited.' + extension, { type: blob.type });
      setStatus(editorStatus, 'تم تجهيز الفيديو المعدل للإرسال.', false);
    }).catch(function (error) {
      setStatus(editorStatus, error.message || 'تعذر تعديل الفيديو.', true);
      console.error('Could not export edited Union Eye video.', error);
    }).finally(function () {
      applyButton.disabled = false;
      submitButton.disabled = false;
    });
  });

  form.addEventListener('submit', function (event) {
    event.preventDefault();
    var text = form.elements.text.value.trim();
    if (!text) {
      setStatus(submitStatus, 'اكتب تفاصيل المناشدة قبل الإرسال.', true);
      return;
    }
    if (!window.SiteContent || typeof window.SiteContent.createId !== 'function'
      || typeof window.SiteContent.submitPrivate !== 'function') {
      setStatus(submitStatus, 'خدمة إرسال المشاركة غير متاحة. حدّث الصفحة ثم حاول مجددًا.', true);
      return;
    }
    submitButton.disabled = true;
    setStatus(submitStatus, 'جارٍ إرسال المشاركة للمراجعة...', false);

    pendingSubmissionId = pendingSubmissionId || window.SiteContent.createId();
    var media = null;
    var file = editedFile || selectedFile;
    var mediaPromise = Promise.resolve().then(function () {
      if (!file) return null;
      if (!window.SiteContent || typeof window.SiteContent.addMedia !== 'function') {
        throw new Error('خدمة رفع المرفقات غير متاحة. حدّث الصفحة ثم حاول مجددًا.');
      }
      return window.SiteContent.addMedia('eye', 'مناشدة عين الاتحاد', file, function (progress) {
        setStatus(submitStatus, 'جار رفع المرفق: ' + Math.floor(progress * 100) + '%', false);
      });
    });
    if (!file) setStatus(submitStatus, 'جار إرسال المشاركة للمراجعة...', false);
    mediaPromise.then(function (savedMedia) {
      media = savedMedia;
      if (file) setStatus(submitStatus, 'تم رفع الفيديو. جار إرسال المشاركة للمراجعة...', false);
      var report = {
        id: pendingSubmissionId,
        title: 'منشور من عين الاتحاد',
        text: text,
        createdAt: Date.now(),
        likedBy: [],
        comments: [],
        approved: false
      };
      if (media) {
        report.mediaId = media.id;
        report.mediaKey = media.key;
        report.mediaType = media.type;
      }
      return window.SiteContent.submitPrivate('eyeReports', report);
    }).then(function () {
      form.reset();
      clearPreview();
      selectedFile = null;
      if (formPanel && openFormButton) {
        formPanel.hidden = true;
        openFormButton.setAttribute('aria-expanded', 'false');
        openFormButton.textContent = 'نشر';
      }
      setStatus(editorStatus, '', false);
      setStatus(submitStatus, 'وصلت مشاركتك، وهي بانتظار موافقة الاتحاد قبل عرضها.', false);
      pendingSubmissionId = '';
      renderPublications();
    }).catch(function (error) {
      if (media && error.code !== 'site/submission-uncertain') {
        window.SiteContent.deleteMedia(media.id).catch(function (cleanupError) {
          console.error('Could not clean up an unsubmitted Union Eye media file.', cleanupError);
        });
      }
      setStatus(submitStatus, error.message || 'تعذر إرسال المشاركة. حاول مرة أخرى.', true);
      console.error('Could not submit a Union Eye post.', error);
    }).finally(function () {
      submitButton.disabled = false;
    });
  });
  }

  if (publicationList) {
    window.addEventListener('union-local-content-changed', renderPublications);
    window.addEventListener('union-local-media-changed', renderPublications);
    renderPublications();
  }
  if (formPanel && openFormButton) {
    openFormButton.addEventListener('click', function () {
      var open = formPanel.hidden;
      formPanel.hidden = !open;
      openFormButton.setAttribute('aria-expanded', open ? 'true' : 'false');
      openFormButton.textContent = open ? 'إغلاق النموذج' : 'نشر';
      if (open) {
        formPanel.scrollIntoView({ behavior: 'smooth', block: 'start' });
        form.elements.text.focus();
      }
    });
  }
  window.addEventListener('beforeunload', function () {
    if (previewUrl) URL.revokeObjectURL(previewUrl);
    publicationUrls.forEach(function (url) { URL.revokeObjectURL(url); });
  });
}());
