(function () {
  var category = document.body.dataset.gallery;
  var list = document.getElementById('gallery-list');
  var status = document.getElementById('gallery-status');
  var objectUrls = [];
  var renderVersion = 0;

  try {
    window.SiteContent.recordVisit();
  } catch (error) {
    status.textContent = 'تعذر تسجيل الزيارة في التخزين المحلي.';
    status.dataset.error = 'true';
    console.error('Could not record this local visit.', error);
  }

  function showEmpty(message) {
    var empty = document.createElement('p');
    empty.className = 'empty';
    empty.textContent = message;
    list.appendChild(empty);
  }

  function render() {
    var version = ++renderVersion;
    objectUrls.forEach(function (url) { URL.revokeObjectURL(url); });
    objectUrls = [];
    list.textContent = '';
    status.textContent = '';
    window.SiteContent.listMedia(category).then(function (items) {
      if (version !== renderVersion) return;
      if (!items.length) {
        showEmpty('لا توجد مواد مضافة إلى هذا القسم حتى الآن.');
        return;
      }
      items.forEach(function (item) {
        var card = document.createElement('article');
        card.className = 'media-card';
        var url = item.url;
        if (!url && item.blob) {
          url = URL.createObjectURL(item.blob);
          objectUrls.push(url);
        }
        if (!url) return;
        var media = document.createElement(item.type.indexOf('video/') === 0 ? 'video' : 'img');
        media.src = url;
        if (media.tagName === 'VIDEO') {
          media.controls = true;
          media.preload = 'metadata';
          media.setAttribute('aria-label', item.title);
        } else {
          media.alt = item.title;
          media.loading = 'lazy';
        }
        var title = document.createElement('h2');
        title.textContent = item.title;
        card.appendChild(media);
        card.appendChild(title);
        list.appendChild(card);
      });
    }).catch(function (error) {
      if (version !== renderVersion) return;
      status.textContent = error.message || 'تعذر تحميل هذا القسم في هذا المتصفح.';
      status.dataset.error = 'true';
      console.error('Could not load local gallery.', error);
    });
  }

  render();
  window.addEventListener('union-local-media-changed', render);
  window.addEventListener('pagehide', function () {
    objectUrls.forEach(function (url) { URL.revokeObjectURL(url); });
  });
}());
