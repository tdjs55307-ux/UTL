(function () {
  function normalizeNav() {
    var nav = document.querySelector('.bottom-nav');
    if (!nav) return;

    var fileName = (location.pathname.split('/').pop() || 'index.html').toLowerCase();
    if (fileName === 'chat.html') {
      nav.classList.add('is-hidden');
      return;
    }

    var eye = nav.querySelector('.union-eye-nav');
    if (!eye) {
      eye = document.createElement('a');
      eye.className = 'union-eye-nav';
      eye.href = 'union-eye.html';

      var archive = nav.querySelector('a[href="archive.html"]');
      if (archive) nav.insertBefore(eye, archive);
      else nav.appendChild(eye);
    }

    eye.innerHTML =
      '<span class="union-eye-ring" aria-hidden="true"></span>' +
      '<span class="union-eye-plus" aria-hidden="true"></span>';
    eye.setAttribute('role', 'button');
    eye.setAttribute('aria-label', 'فتح القائمة');
    eye.setAttribute('aria-expanded', 'false');
    eye.setAttribute('aria-controls', 'union-eye-menu');

    var live = nav.querySelector('.live-nav');
    if (!live) {
      live = document.createElement('a');
      live.className = 'bottom-nav__item live-nav';
      live.href = '#live';
      live.setAttribute('aria-label', 'مباشر');
      live.innerHTML =
        '<svg viewBox="0 0 24 24" aria-hidden="true">' +
        '<circle cx="12" cy="12" r="2"></circle>' +
        '<path d="M8.5 8.5a5 5 0 0 0 0 7M15.5 8.5a5 5 0 0 1 0 7M5 5a10 10 0 0 0 0 14M19 5a10 10 0 0 1 0 14"></path></svg>' +
        '<span>مباشر</span>';

      var achievements = nav.querySelector('a[href="achievements.html"]');
      if (achievements) nav.insertBefore(live, achievements);
      else nav.appendChild(live);
    }

    live.addEventListener('click', function (e) {
      e.preventDefault();
      var modal = document.getElementById('union-coming-soon-modal');
      if (modal) {
        var h2 = modal.querySelector('h2');
        var p  = modal.querySelector('p');
        var ico = modal.querySelector('div[style*="font-size:40px"]');
        if (h2)  h2.textContent  = 'قريباً';
        if (p)   p.textContent   = 'بث إذاعي وتلفزيوني';
        if (ico) ico.textContent = '📡';
        modal.style.display = 'flex';
      }
    });

    var links = Array.prototype.slice.call(nav.querySelectorAll('a'));
    links.forEach(function (link) {
      if (!link.classList.contains('union-eye-nav')) link.classList.add('bottom-nav__item');
    });

    if (eye) {
      eye.style.position = 'fixed';
      eye.style.left = '50vw';
      eye.style.right = 'auto';
      eye.style.transform = 'translateX(-50%)';
      eye.style.gridColumn = 'none';
    }

    nav.querySelectorAll('a:not(.union-eye-nav)').forEach(function (link) {
      var linkFile = (link.getAttribute('href') || '').split('#')[0].toLowerCase();
      var matches = linkFile === fileName || (fileName === 'index.html' && linkFile === '#home');
      if (matches) {
        link.classList.add('is-selected');
        link.setAttribute('aria-current', 'page');
      }
    });
  }

  function setupEyeMenu() {
    var nav = document.querySelector('.bottom-nav');
    var eye = nav && nav.querySelector('.union-eye-nav');
    if (!nav || !eye || nav.classList.contains('is-hidden')) return;

    var menu = document.getElementById('union-eye-menu');
    var backdrop = document.getElementById('union-eye-menu-backdrop');
    if (!backdrop) {
      backdrop = document.createElement('div');
      backdrop.id = 'union-eye-menu-backdrop';
      backdrop.className = 'union-eye-menu-backdrop';
      backdrop.setAttribute('aria-hidden', 'true');
      document.body.appendChild(backdrop);
    }

    if (!menu) {
      menu = document.createElement('div');
      menu.id = 'union-eye-menu';
      menu.className = 'union-eye-menu';
      menu.setAttribute('aria-hidden', 'true');

      var eyeOption = document.createElement('a');
      eyeOption.className = 'union-eye-menu__item union-eye-menu__item--eye';
      eyeOption.href = 'union-eye.html';
      eyeOption.setAttribute('data-union-eye-action', 'eye');
      eyeOption.setAttribute('aria-label', 'عين الاتحاد');
      eyeOption.innerHTML = '<i class="bi bi-eye" aria-hidden="true"></i>عين الاتحاد';

      var requestOption = document.createElement('a');
      requestOption.className = 'union-eye-menu__item union-eye-menu__item--request';
      requestOption.href = 'professional-registration.html';
      requestOption.setAttribute('aria-label', 'استمارة إلكترونية');
      requestOption.innerHTML =
        '<i class="bi bi-file-earmark-text" aria-hidden="true"></i>استمارة إلكترونية';

      var mapOption = document.createElement('a');
      mapOption.className = 'union-eye-menu__item union-eye-menu__item--map';
      mapOption.href = 'maps/iraq-3d-map-pro.html';
      mapOption.setAttribute('aria-label', 'الخريطة');
      mapOption.innerHTML =
        '<i class="bi bi-map" aria-hidden="true"></i>الخريطة';

      var servicesOption = document.createElement('button');
      servicesOption.className = 'union-eye-menu__item union-eye-menu__item--services union-eye-menu__item--right';
      servicesOption.type = 'button';
      servicesOption.setAttribute('data-union-eye-action', 'services');
      servicesOption.setAttribute('aria-label', 'خدمات');
      servicesOption.innerHTML = '<i class="bi bi-grid" aria-hidden="true"></i>خدمات';

      menu.appendChild(eyeOption);
      menu.appendChild(requestOption);
      menu.appendChild(mapOption);
      menu.appendChild(servicesOption);

      var bagRequestOption = document.createElement('button');
      bagRequestOption.className = 'union-eye-menu__item union-eye-menu__item--bag';
      bagRequestOption.type = 'button';
      bagRequestOption.setAttribute('data-union-eye-action', 'bag-request');
      bagRequestOption.setAttribute('aria-label', 'طلب باج');
      bagRequestOption.innerHTML = '<i class="bi bi-credit-card-2-front-fill" aria-hidden="true"></i>طلب باج';
      menu.appendChild(bagRequestOption);
      document.body.appendChild(menu);
    }

    var comingSoonModal = document.getElementById('union-coming-soon-modal');
    if (!comingSoonModal) {
      comingSoonModal = document.createElement('div');
      comingSoonModal.id = 'union-coming-soon-modal';
      comingSoonModal.setAttribute('role', 'dialog');
      comingSoonModal.setAttribute('aria-modal', 'true');
      comingSoonModal.setAttribute('aria-label', 'قريباً');
      comingSoonModal.style.cssText = [
        'display:none',
        'position:fixed',
        'z-index:200',
        'inset:0',
        'align-items:center',
        'justify-content:center',
        'background:rgba(0,0,0,.55)',
        'backdrop-filter:blur(4px)',
        '-webkit-backdrop-filter:blur(4px)'
      ].join(';');
      comingSoonModal.innerHTML =
        '<div style="' + [
          'background:#1c1a14',
          'border:1px solid rgba(255,196,0,.3)',
          'border-radius:22px',
          'padding:32px 28px 24px',
          'max-width:300px',
          'width:calc(100% - 48px)',
          'text-align:center',
          'box-shadow:0 12px 40px rgba(0,0,0,.5)',
          'animation:comingSoonPop .28s cubic-bezier(.2,.9,.3,1.1) both'
        ].join(';') + '">' +
          '<div style="font-size:40px;margin-bottom:12px">🕐</div>' +
          '<h2 style="margin:0 0 8px;color:#ffc400;font:800 22px/1.2 Tajawal,sans-serif">قريباً</h2>' +
          '<p style="margin:0 0 20px;color:rgba(255,255,255,.7);font:400 14px/1.6 Tajawal,sans-serif">هذه الخدمة ستكون متاحة قريباً</p>' +
          '<button id="union-coming-soon-ok" style="' + [
            'width:100%',
            'min-height:44px',
            'border:0',
            'border-radius:12px',
            'background:linear-gradient(135deg,#c9a227,#ffc400)',
            'color:#1c1a14',
            'font:800 15px/1 Tajawal,sans-serif',
            'cursor:pointer'
          ].join(';') + '">حسناً</button>' +
        '</div>';
      var style = document.createElement('style');
      style.textContent = '@keyframes comingSoonPop{from{opacity:0;transform:scale(.85)}to{opacity:1;transform:scale(1)}}';
      document.head.appendChild(style);
      document.body.appendChild(comingSoonModal);
      document.getElementById('union-coming-soon-ok').addEventListener('click', function () {
        comingSoonModal.style.display = 'none';
      });
      comingSoonModal.addEventListener('click', function (e) {
        if (e.target === comingSoonModal) comingSoonModal.style.display = 'none';
      });
    }

    function showComingSoon() {
      comingSoonModal.style.display = 'flex';
    }

    var servicesNotice = document.getElementById('union-eye-services-notice');
    if (!servicesNotice) {
      servicesNotice = document.createElement('div');
      servicesNotice.id = 'union-eye-services-notice';
      servicesNotice.className = 'union-eye-menu__notice';
      servicesNotice.setAttribute('role', 'status');
      servicesNotice.setAttribute('aria-live', 'polite');
      servicesNotice.setAttribute('aria-hidden', 'true');
      document.body.appendChild(servicesNotice);
    }

    var servicesNoticeTimer;
    function showServicesNotice(text) {
      servicesNotice.textContent = text || 'خدمات قريبًا';
      servicesNotice.classList.add('show');
      servicesNotice.setAttribute('aria-hidden', 'false');
      clearTimeout(servicesNoticeTimer);
      servicesNoticeTimer = setTimeout(function () {
        servicesNotice.classList.remove('show');
        servicesNotice.setAttribute('aria-hidden', 'true');
      }, 2400);
    }

    function setMenuOpen(open) {
      menu.classList.toggle('open', open);
      backdrop.classList.toggle('open', open);
      menu.setAttribute('aria-hidden', open ? 'false' : 'true');
      backdrop.setAttribute('aria-hidden', open ? 'false' : 'true');
      eye.setAttribute('aria-expanded', open ? 'true' : 'false');
      eye.setAttribute('aria-label', open ? 'إغلاق القائمة' : 'فتح القائمة');
    }

    eye.addEventListener('click', function (event) {
      event.preventDefault();
      setMenuOpen(eye.getAttribute('aria-expanded') !== 'true');
    });

    backdrop.addEventListener('click', function () { setMenuOpen(false); });

    menu.addEventListener('click', function (event) {
      var option = event.target.closest('[data-union-eye-action="eye"]');
      var services = event.target.closest('[data-union-eye-action="services"]');
      var bagRequest = event.target.closest('[data-union-eye-action="bag-request"]');
      if (services) {
        setMenuOpen(false);
        showComingSoon();
        return;
      }

      if (bagRequest) {
        setMenuOpen(false);
        showComingSoon();
        return;
      }

      if (!option) {
        setMenuOpen(false);
        return;
      }

      setMenuOpen(false);
    });

    document.addEventListener('click', function (event) {
      if (eye.getAttribute('aria-expanded') === 'true' &&
          !eye.contains(event.target) && !menu.contains(event.target)) {
        setMenuOpen(false);
      }
    });

    document.addEventListener('keydown', function (event) {
      if (event.key === 'Escape') setMenuOpen(false);
    });
  }

  normalizeNav();
  setupEyeMenu();

  if ('serviceWorker' in navigator && window.isSecureContext) {
    navigator.serviceWorker.register('sw.js').catch(function (error) {
      console.error('Could not register the app service worker.', error);
    });
  }
})();
