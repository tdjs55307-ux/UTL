// الإعلان المنبثق عند فتح الموقع — بطاقة أنيقة تُعرض مرة واحدة لكل إعلان جديد.
// يعتمد على UnionAPI (aws-api.js) ويُضمَّن في صفحات الموقع.
(function () {
  'use strict';
  if (window.__unionPopupAnnouncement) return;
  window.__unionPopupAnnouncement = true;

  var SEEN_KEY = 'union-seen-announcement-id';
  var STYLE_ID = 'union-popup-style';

  var CSS = ''
    + '.union-popup-overlay{position:fixed;inset:0;z-index:9999;display:flex;align-items:center;justify-content:center;padding:18px;background:rgba(20,18,10,.45);backdrop-filter:blur(3px);animation:union-popup-fade .25s ease-out}'
    + '.union-popup-card{width:min(420px,94vw);max-height:88dvh;overflow:auto;background:#fffdf6;border-radius:24px;box-shadow:0 24px 60px rgba(37,32,18,.35);animation:union-popup-in .28s ease-out}'
    + '.union-popup-card__mark{display:flex;align-items:center;gap:10px;padding:16px 18px 8px}'
    + '.union-popup-card__mark img{width:38px;height:38px;border-radius:10px;object-fit:contain}'
    + '.union-popup-card__eyebrow{margin:0;color:#8a6b0a;font-size:11px;font-weight:800;letter-spacing:.04em}'
    + '.union-popup-card__mark h2{margin:1px 0 0;font-size:17px;line-height:1.4;color:#1c1a14}'
    + '.union-popup-card__image{display:block;width:100%;max-height:52dvh;object-fit:cover}'
    + '.union-popup-card__body{padding:12px 18px 6px}'
    + '.union-popup-card__body h3{margin:0 0 6px;font-size:20px;line-height:1.45;color:#1c1a14}'
    + '.union-popup-card__body p{margin:0;color:#4b4636;font-size:15px;line-height:1.8;white-space:pre-line;overflow-wrap:anywhere}'
    + '.union-popup-card__footer{padding:14px 18px 18px}'
    + '.union-popup-card__ok{width:100%;min-height:48px;border:0;border-radius:14px;background:linear-gradient(110deg,#1c1a14,#3a3524);color:#ffd84d;font-size:16px;font-weight:800;cursor:pointer;font-family:inherit}'
    + '.union-popup-card__ok:active{transform:scale(.98)}'
    + '@keyframes union-popup-fade{from{opacity:0}to{opacity:1}}'
    + '@keyframes union-popup-in{from{opacity:0;transform:translateY(14px) scale(.97)}to{opacity:1;transform:none}}';

  function ensureStyle() {
    if (document.getElementById(STYLE_ID)) return;
    var style = document.createElement('style');
    style.id = STYLE_ID;
    style.textContent = CSS;
    document.head.appendChild(style);
  }

  function markSeen(id) {
    try { localStorage.setItem(SEEN_KEY, String(id)); } catch (e) { /* ignore */ }
  }

  function hasSeen(id) {
    try { return localStorage.getItem(SEEN_KEY) === String(id); } catch (e) { return false; }
  }

  function closePopup(overlay, id) {
    if (id) markSeen(id);
    overlay.classList.add('union-popup-closing');
    setTimeout(function () { overlay.remove(); }, 180);
  }

  function showAnnouncement(a) {
    ensureStyle();
    var overlay = document.createElement('div');
    overlay.className = 'union-popup-overlay';
    var card = document.createElement('div');
    card.className = 'union-popup-card';
    card.setAttribute('role', 'dialog');
    card.setAttribute('aria-modal', 'true');
    card.setAttribute('aria-label', 'إعلان من إدارة الاتحاد');

    var mark = document.createElement('div');
    mark.className = 'union-popup-card__mark';
    var logo = document.createElement('img');
    var logoSrc = (document.querySelector('img.brand-logo') || {}).src
      || (document.querySelector('img[alt*="الاتحاد"]') || {}).src
      || 'images/الاتحاد.png';
    if (logoSrc) { logo.src = logoSrc; logo.alt = 'شعار الاتحاد'; mark.appendChild(logo); }
    var heading = document.createElement('div');
    var eyebrow = document.createElement('p');
    eyebrow.className = 'union-popup-card__eyebrow';
    eyebrow.textContent = 'إعلان من إدارة الاتحاد';
    var brand = document.createElement('h2');
    brand.textContent = 'اتحاد نقابات العاملين في النقل والسياحة وخدماتها في العراق';
    heading.appendChild(eyebrow);
    heading.appendChild(brand);
    mark.appendChild(heading);
    card.appendChild(mark);

    if (a.mediaKey) {
      var image = document.createElement('img');
      image.className = 'union-popup-card__image';
      image.alt = 'صورة الإعلان';
      image.loading = 'lazy';
      card.appendChild(image);
      if (window.UnionAPI && window.UnionAPI.mediaUrl) {
        window.UnionAPI.mediaUrl(a.mediaKey).then(function (url) { image.src = url; })
          .catch(function (error) { console.warn('Could not load announcement image.', error); image.remove(); });
      } else { image.remove(); }
    }

    if (a.title || a.body) {
      var bodyWrap = document.createElement('div');
      bodyWrap.className = 'union-popup-card__body';
      if (a.title) {
        var title = document.createElement('h3');
        title.textContent = a.title;
        bodyWrap.appendChild(title);
      }
      if (a.body) {
        var text = document.createElement('p');
        text.textContent = a.body;
        bodyWrap.appendChild(text);
      }
      card.appendChild(bodyWrap);
    }

    var footer = document.createElement('div');
    footer.className = 'union-popup-card__footer';
    var okButton = document.createElement('button');
    okButton.type = 'button';
    okButton.className = 'union-popup-card__ok';
    okButton.textContent = 'حسناً، فهمت';
    okButton.addEventListener('click', function () { closePopup(overlay, a.id); });
    footer.appendChild(okButton);
    card.appendChild(footer);

    overlay.appendChild(card);
    overlay.addEventListener('click', function (event) {
      if (event.target === overlay) closePopup(overlay, a.id);
    });
    document.addEventListener('keydown', function onKey(event) {
      if (event.key === 'Escape') {
        closePopup(overlay, a.id);
        document.removeEventListener('keydown', onKey);
      }
    });
    document.body.appendChild(overlay);
    okButton.focus();
  }

  function checkAnnouncement() {
    if (!window.UnionAPI || !window.UnionAPI.getAnnouncement) return;
    window.UnionAPI.getAnnouncement().then(function (a) {
      if (!a || a.active === false || a.active === 'false') return;
      if (!a.id || hasSeen(a.id)) return;
      if (!a.title && !a.body && !a.mediaKey) return;
      showAnnouncement(a);
    }).catch(function (error) {
      console.warn('Could not fetch announcement.', error);
    });
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', checkAnnouncement);
  } else {
    setTimeout(checkAnnouncement, 300);
  }
})();
