(function () {
  'use strict';

  var PROFILE_KEY = 'site-user-profile';
  var MAX_IMAGE_BYTES = 25 * 1024 * 1024;
  var MAX_STORED_IMAGE_BYTES = 360 * 1024;
  var provinces = [
    'بغداد', 'البصرة', 'نينوى', 'أربيل', 'السليمانية', 'دهوك', 'كركوك',
    'الأنبار', 'ديالى', 'صلاح الدين', 'بابل', 'كربلاء المقدسة', 'النجف الأشرف',
    'الديوانية', 'واسط', 'ميسان', 'ذي قار', 'المثنى'
  ];
  var professions = [
    'سائق أجرة', 'سائق باص', 'سائق تريلة', 'سائق لوري',
    'سائق دراجة دلفري', 'سائق كوستر', 'سائق تكتك', 'موظف فندق',
    'موظف في السياحة', 'عامل منتجع', 'عامل فندقي', 'أخرى'
  ];

  function readProfile() {
    try {
      var saved = localStorage.getItem(PROFILE_KEY);
      if (!saved) return null;
      var profile = JSON.parse(saved);
      if (!profile || typeof profile !== 'object' || typeof profile.name !== 'string' || !profile.name.trim()) {
        return null;
      }
      return profile;
    } catch (error) {
      console.error('Could not read the saved member profile.', error);
      return null;
    }
  }

  function colorFor(name) {
    var colors = ['#7c3aed', '#db2777', '#0891b2', '#ea580c', '#16a34a', '#2563eb', '#c026d3', '#ca8a04'];
    var hash = 0;
    for (var i = 0; i < name.length; i += 1) hash = (hash * 31 + name.charCodeAt(i)) >>> 0;
    return colors[hash % colors.length];
  }

  var profile = readProfile();
  window.siteUserProfile = profile;
  var pendingPhoto = null;

  function emitProfileUpdate() {
    window.dispatchEvent(new CustomEvent('site-profile-updated', { detail: profile }));
  }

  function getUid() {
    var UID_KEY = 'union-anon-uid';
    try {
      var saved = localStorage.getItem(UID_KEY);
      if (saved && /^[A-Za-z0-9_-]{6,64}$/.test(saved)) return saved;
      var uid = 'u' + Date.now().toString(36) + Math.random().toString(36).slice(2, 10);
      localStorage.setItem(UID_KEY, uid);
      return uid;
    } catch (e) {
      return 'guest' + Date.now().toString(36);
    }
  }

  function syncMemberToFirebase(memberProfile) {
    var config = window.FIREBASE_CONFIG;
    if (!config || !config.databaseURL) return;
    var uid = getUid();
    var record = {
      uid: uid,
      name: memberProfile.name,
      registeredAt: Date.now()
    };
    if (memberProfile.phone) record.phone = memberProfile.phone;
    if (memberProfile.province) record.province = memberProfile.province;
    if (memberProfile.profession) record.profession = memberProfile.profession;
    var url = config.databaseURL.replace(/\/$/, '') + '/members/' + encodeURIComponent(uid) + '.json';
    fetch(url, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(record)
    }).catch(function (error) {
      console.warn('Could not sync member profile to Firebase.', error);
    });
  }

  function saveProfile(nextProfile) {
    try {
      localStorage.setItem(PROFILE_KEY, JSON.stringify(nextProfile));
    } catch (error) {
      console.error('Could not save the member profile on this device.', error);
      return false;
    }
    profile = nextProfile;
    window.siteUserProfile = profile;
    syncMemberToFirebase(nextProfile);
    renderDrawer();
    emitProfileUpdate();
    return true;
  }

  function profilePhotoKey(currentProfile) {
    return currentProfile && typeof currentProfile.photoKey === 'string' ? currentProfile.photoKey : '';
  }

  function profilePhotoSource(currentProfile) {
    if (!currentProfile) return '';
    if (typeof currentProfile.photoUrl === 'string' && currentProfile.photoUrl.indexOf('data:image/') === 0) return currentProfile.photoUrl;
    return typeof currentProfile.photo === 'string' && currentProfile.photo.indexOf('data:image/') === 0
      ? currentProfile.photo
      : '';
  }

  function resolveProfilePhotoUrl() {
    var key = profile && profilePhotoKey(profile);
    if (!key || !window.UnionAPI || typeof window.UnionAPI.mediaUrl !== 'function') {
      return Promise.reject(new Error('تعذر تحميل الصورة الشخصية.'));
    }
    return window.UnionAPI.mediaUrl(key).then(function (url) {
      if (profile && profilePhotoKey(profile) === key && profile.photoUrl !== url) {
        profile.photoUrl = url;
        try { localStorage.setItem(PROFILE_KEY, JSON.stringify(profile)); } catch (error) { /* best-effort */ }
      }
      return url;
    });
  }

  function dataUrlToJpegBlob(dataUrl) {
    var match = /^data:image\/jpeg;base64,(.+)$/.exec(dataUrl);
    if (!match) throw new Error('تعذر تجهيز الصورة بصيغة JPEG.');
    var binary = window.atob(match[1]);
    var bytes = new Uint8Array(binary.length);
    for (var i = 0; i < binary.length; i += 1) bytes[i] = binary.charCodeAt(i);
    return new Blob([bytes], { type: 'image/jpeg' });
  }

  function uploadProfilePhoto(dataUrl) {
    if (!window.SiteContent || typeof window.SiteContent.uploadChatAvatar !== 'function') {
      return Promise.reject(new Error('خدمة رفع الصور غير متاحة.'));
    }
    // يعيد مفتاح الملف في المخزن البعيد (S3)؛ تُستخرج رابطته مؤقتًا عند العرض.
    return window.SiteContent.uploadChatAvatar(dataUrlToJpegBlob(dataUrl));
  }

  var style = document.createElement('style');
  style.textContent =
    '.site-profile-layer{position:fixed;inset:0;z-index:120;display:none;background:#fff;color:#1c1a14;font-family:Tajawal,"Segoe UI",Tahoma,sans-serif;direction:rtl}' +
    '.site-profile-layer.open{display:block}' +
    '.site-profile-panel{position:absolute;inset:0;overflow:auto;background:#fff}' +
    '.site-profile-head{position:sticky;top:0;z-index:2;min-height:60px;display:flex;align-items:center;gap:12px;padding:8px 14px;background:linear-gradient(110deg,#f2ba19,#ffd242 48%,#f5bf22);border-bottom:1px solid rgba(28,26,20,.12)}' +
    '.site-profile-head h2{margin:0;font-size:19px}' +
    '.site-profile-head button{width:40px;height:40px;border:0;border-radius:11px;background:rgba(255,255,255,.7);color:#1c1a14;font-family:inherit;font-size:20px;font-weight:700;cursor:pointer}' +
    '.site-profile-content{width:min(520px,calc(100% - 28px));margin:22px auto;padding-bottom:24px}' +
    '.site-profile-content form{display:grid;gap:13px}' +
    '.site-profile-content label{display:grid;gap:5px;font-weight:700;font-size:15px}' +
    '.site-profile-content input,.site-profile-content select{width:100%;min-height:46px;padding:9px 11px;border:1px solid #ddd8c8;border-radius:10px;background:#fff;color:#1c1a14;font-family:inherit;font-size:16px;font-weight:400}' +
    '.site-profile-content input:focus,.site-profile-content select:focus{outline:2px solid #d7a000;border-color:#d7a000}' +
    '.site-profile-primary{min-height:48px;border:0;border-radius:11px;background:#ffc400;color:#1c1a14;font-family:inherit;font-size:16px;font-weight:700;cursor:pointer}' +
    '.site-profile-secondary{min-height:44px;border:1px solid #ddd8c8;border-radius:11px;background:#fff;color:#1c1a14;font-family:inherit;font-size:15px;font-weight:700;cursor:pointer}' +
    '.site-profile-message{min-height:20px;margin:0;color:#9b1c1c;font-size:13px}' +
    '.site-profile-details{display:grid;gap:10px}' +
    '.site-profile-detail{padding:12px;border:1px solid #e4e1d5;border-radius:11px;background:#faf9f5}' +
    '.site-profile-detail strong{display:block;margin-bottom:3px;font-size:12px;color:#686454}' +
    '.site-profile-photo{display:grid;justify-items:center;gap:9px;margin:8px 0 16px}' +
    '.site-profile-photo img,.site-profile-photo-placeholder{width:104px;height:104px;border:3px solid #ffc400;border-radius:50%;object-fit:cover;background:#fff}' +
    '.site-profile-photo-placeholder{display:grid;place-items:center;background:linear-gradient(135deg,#fff1ad,#ffc400);font-size:42px;font-weight:700}' +
    '.drawer-avatar-wrap{cursor:pointer}' +
    '.drawer-profile-avatar{cursor:pointer}' +
    '.site-register-notice{position:fixed;inset:0;z-index:130;display:none;place-items:center;padding:18px;background:rgba(10,15,30,.52)}' +
    '.site-register-notice.open{display:grid}' +
    '.site-register-card{position:relative;width:min(380px,100%);padding:24px 20px 20px;border:1px solid rgba(28,26,20,.12);border-radius:16px;background:#fff;box-shadow:0 16px 44px rgba(0,0,0,.24);text-align:center}' +
    '.site-register-card h2{margin:0 0 8px;font-size:21px}' +
    '.site-register-card p{margin:0 0 18px;color:#5d5a4c;font-size:15px;line-height:1.7}' +
    '.site-register-card .site-profile-primary{width:100%}' +
    '.site-register-close{position:absolute;top:8px;left:8px;width:34px;height:34px;border:0;border-radius:50%;background:#f2f0e8;color:#1c1a14;font:700 16px/1 Arial,sans-serif;cursor:pointer}' +
    '@media(max-height:520px){.site-profile-content{margin:10px auto}.site-profile-photo{margin:0 0 8px}.site-profile-photo img,.site-profile-photo-placeholder{width:76px;height:76px}}';
  document.head.appendChild(style);

  var layer = document.createElement('div');
  layer.className = 'site-profile-layer';
  layer.id = 'site-profile-layer';
  layer.setAttribute('aria-hidden', 'true');
  layer.innerHTML =
    '<section class="site-profile-panel" role="dialog" aria-modal="true" aria-labelledby="site-profile-title">' +
      '<header class="site-profile-head">' +
        '<button type="button" data-profile-back aria-label="رجوع">‹</button>' +
        '<h2 id="site-profile-title"></h2>' +
      '</header>' +
      '<div class="site-profile-content" id="site-profile-content"></div>' +
    '</section>';
  document.body.appendChild(layer);

  var registrationNotice = document.createElement('div');
  registrationNotice.className = 'site-register-notice';
  registrationNotice.setAttribute('aria-hidden', 'true');
  registrationNotice.innerHTML =
    '<section class="site-register-card" role="dialog" aria-modal="true" aria-labelledby="site-register-notice-title">' +
      '<button class="site-register-close" type="button" aria-label="إغلاق" data-notice-close>×</button>' +
      '<h2 id="site-register-notice-title">عليك تسجيل حساب أولاً</h2>' +
      '<p>سجّل حسابًا أولًا إذا أردت إرسال رسالة أو تعليق أو إعجاب.</p>' +
      '<button class="site-profile-primary" type="button" data-notice-register>تسجيل حساب</button>' +
    '</section>';
  document.body.appendChild(registrationNotice);
  var previousNoticeFocus = null;

  function showRegistrationNotice() {
    if (registrationNotice.classList.contains('open')) return;
    previousNoticeFocus = document.activeElement;
    registrationNotice.classList.add('open');
    registrationNotice.setAttribute('aria-hidden', 'false');
    registrationNotice.querySelector('[data-notice-register]').focus();
  }

  function closeRegistrationNotice() {
    registrationNotice.classList.remove('open');
    registrationNotice.setAttribute('aria-hidden', 'true');
    if (previousNoticeFocus && typeof previousNoticeFocus.focus === 'function') previousNoticeFocus.focus();
    previousNoticeFocus = null;
  }

  registrationNotice.querySelector('[data-notice-close]').addEventListener('click', closeRegistrationNotice);
  registrationNotice.querySelector('[data-notice-register]').addEventListener('click', function () {
    closeRegistrationNotice();
    openLayer('form');
  });
  registrationNotice.addEventListener('click', function (event) {
    if (event.target === registrationNotice) closeRegistrationNotice();
  });

  var content = document.getElementById('site-profile-content');
  var title = document.getElementById('site-profile-title');
  var currentScreen = 'details';
  var previousOverflow = '';
  var hiddenPhotoPicker = document.createElement('input');
  hiddenPhotoPicker.type = 'file';
  hiddenPhotoPicker.accept = 'image/*';
  hiddenPhotoPicker.hidden = true;
  hiddenPhotoPicker.setAttribute('aria-label', 'اختيار صورة شخصية');
  document.body.appendChild(hiddenPhotoPicker);

  function setPhotoStatus(message) {
    var status = document.getElementById('drawer-photo-status');
    if (status) status.textContent = message;
    var modalStatus = content.querySelector('[data-photo-status]');
    if (modalStatus) modalStatus.textContent = message;
  }

  function renderDrawer() {
    var head = document.querySelector('.drawer-head');
    var guest = document.getElementById('drawer-guest');
    var user = document.getElementById('drawer-user');
    var footer = document.getElementById('drawer-footer');
    var edit = document.getElementById('drawer-edit-profile');
    if (head) head.classList.toggle('has-user-profile', Boolean(profile));
    if (guest) guest.hidden = Boolean(profile);
    if (user) user.hidden = !profile;
    if (footer) footer.hidden = !profile;
    if (edit) edit.hidden = !profile;
    if (!profile) return;

    var name = document.getElementById('drawer-profile-name');
    var sub = document.getElementById('drawer-sub');
    var avatar = document.getElementById('drawer-profile-avatar');
    var placeholder = document.getElementById('drawer-profile-placeholder');
    if (name) name.textContent = profile.name;
    if (sub) sub.textContent = [profile.province, profile.profession].filter(Boolean).join(' • ');
    if (placeholder) placeholder.textContent = profile.name.trim().charAt(0) || '?';
    if (avatar) {
      var photoKey = profilePhotoKey(profile);
      var directSource = profilePhotoSource(profile);
      if (directSource) {
        avatar.src = directSource;
        avatar.hidden = false;
        if (placeholder) placeholder.hidden = true;
      } else if (photoKey) {
        avatar.removeAttribute('src');
        avatar.hidden = true;
        if (placeholder) placeholder.hidden = false;
        resolveProfilePhotoUrl().then(function (url) {
          if (!profile || profilePhotoKey(profile) !== photoKey) return;
          avatar.src = url;
          avatar.hidden = false;
          if (placeholder) placeholder.hidden = true;
        }).catch(function (error) {
          console.error('Could not load the member profile photo.', error);
        });
      } else {
        avatar.removeAttribute('src');
        avatar.hidden = true;
        if (placeholder) placeholder.hidden = false;
      }
    }
  }

  function openLayer(screen) {
    if (!layer.classList.contains('open')) previousOverflow = document.body.style.overflow;
    currentScreen = screen;
    layer.classList.add('open');
    layer.setAttribute('aria-hidden', 'false');
    document.body.style.overflow = 'hidden';
    renderScreen();
  }

  function closeLayer() {
    layer.classList.remove('open');
    layer.setAttribute('aria-hidden', 'true');
    document.body.style.overflow = previousOverflow;
  }

  function field(label, input) {
    var wrapper = document.createElement('label');
    var text = document.createElement('span');
    text.textContent = label;
    wrapper.appendChild(text);
    wrapper.appendChild(input);
    return wrapper;
  }

  function makeSelect(placeholder, options, selected) {
    var select = document.createElement('select');
    var empty = document.createElement('option');
    empty.value = '';
    empty.textContent = placeholder;
    empty.disabled = true;
    empty.selected = !selected;
    select.appendChild(empty);
    options.forEach(function (value) {
      var option = document.createElement('option');
      option.value = value;
      option.textContent = value;
      select.appendChild(option);
    });
    if (selected) select.value = selected;
    return select;
  }

  function renderScreen() {
    content.replaceChildren();
    if (currentScreen === 'form') {
      title.textContent = profile ? 'تعديل بيانات التسجيل' : 'تسجيل حساب';
      renderForm();
    } else {
      title.textContent = 'الملف الشخصي';
      renderDetails();
    }
  }

  function renderForm() {
    var form = document.createElement('form');
    form.noValidate = true;
    var nameInput = document.createElement('input');
    nameInput.type = 'text';
    nameInput.name = 'name';
    nameInput.autocomplete = 'name';
    nameInput.placeholder = 'مثال: أحمد محمد';
    nameInput.required = true;
    nameInput.value = profile ? profile.name : '';

    var provinceInput = makeSelect('اختر المحافظة', provinces, profile && profile.province);
    provinceInput.name = 'province';
    provinceInput.required = true;

    var professionInput = makeSelect('اختر المهنة', professions, profile && profile.profession);
    professionInput.name = 'profession';
    professionInput.required = true;

    var phoneInput = document.createElement('input');
    phoneInput.type = 'tel';
    phoneInput.name = 'phone';
    phoneInput.autocomplete = 'tel';
    phoneInput.inputMode = 'tel';
    phoneInput.value = profile && profile.phone ? profile.phone : '';

    form.appendChild(field('الاسم الثنائي', nameInput));
    form.appendChild(field('المحافظة', provinceInput));
    form.appendChild(field('المهنة', professionInput));
    form.appendChild(field('رقم الهاتف (اختياري)', phoneInput));

    var photoButton = document.createElement('button');
    photoButton.className = 'site-profile-secondary';
    photoButton.type = 'button';
    photoButton.textContent = profile && (profilePhotoSource(profile) || profilePhotoKey(profile)) ? 'تغيير الصورة الشخصية' : 'إضافة صورة شخصية';
    photoButton.addEventListener('click', function () { hiddenPhotoPicker.click(); });
    form.appendChild(photoButton);

    var message = document.createElement('p');
    message.className = 'site-profile-message';
    message.setAttribute('role', 'status');
    message.setAttribute('data-photo-status', '');
    form.appendChild(message);

    var submit = document.createElement('button');
    submit.className = 'site-profile-primary';
    submit.type = 'submit';
    submit.textContent = profile ? 'حفظ التعديلات' : 'حفظ ومتابعة';
    form.appendChild(submit);

    var cancel = document.createElement('button');
    cancel.className = 'site-profile-secondary';
    cancel.type = 'button';
    cancel.textContent = 'إلغاء';
    cancel.addEventListener('click', function () {
      if (profile) {
        currentScreen = 'details';
        renderScreen();
      } else closeLayer();
    });
    form.appendChild(cancel);

    form.addEventListener('submit', function (event) {
      event.preventDefault();
      var nameValue = nameInput.value.trim().replace(/\s+/g, ' ');
      if (nameValue.split(' ').length !== 2) {
        nameInput.setCustomValidity('يرجى كتابة الاسم من جزأين فقط.');
        nameInput.reportValidity();
        return;
      }
      nameInput.setCustomValidity('');
      if (!form.reportValidity()) return;

      var next = {
        name: nameValue,
        province: provinceInput.value,
        profession: professionInput.value,
        phone: phoneInput.value.trim(),
        color: profile && profile.color ? profile.color : colorFor(nameValue)
      };
      var legacyPhoto = profile && typeof profile.photo === 'string'
        && profile.photo.indexOf('data:image/') === 0 ? profile.photo : '';
      var photoPromise = pendingPhoto
        ? Promise.resolve(pendingPhoto.photoKey)
        : profile && profilePhotoKey(profile)
          ? Promise.resolve(profilePhotoKey(profile))
          : legacyPhoto
            ? (profilePhotoMigration || Promise.resolve()).then(function (photoKey) {
              return photoKey || uploadProfilePhoto(legacyPhoto);
            })
            : Promise.resolve('');
      submit.disabled = true;
      photoPromise.then(function (photoKey) {
        if (photoKey) next.photoKey = photoKey;
        if (!saveProfile(next)) {
          message.textContent = 'تعذر حفظ البيانات على هذا الجهاز. تحقق من إعدادات المتصفح وحاول مجددًا.';
          return;
        }
        pendingPhoto = null;
        currentScreen = 'details';
        renderScreen();
      }).catch(function (error) {
        console.error('Could not upload the member profile photo.', error);
        message.textContent = 'تعذر رفع الصورة. تحقق من الاتصال ثم حاول مجددًا.';
      }).finally(function () {
        submit.disabled = false;
      });
    });

    content.appendChild(form);
    nameInput.focus();
  }

  function renderDetails() {
    if (!profile) {
      currentScreen = 'form';
      renderForm();
      return;
    }
    var photo = document.createElement('div');
    photo.className = 'site-profile-photo';
    var photoKey = profilePhotoKey(profile);
    var photoSource = profilePhotoSource(profile);
    if (photoSource) {
      var image = document.createElement('img');
      image.src = photoSource;
      image.alt = 'الصورة الشخصية';
      photo.appendChild(image);
    } else if (photoKey) {
      var remoteImage = document.createElement('img');
      remoteImage.alt = 'الصورة الشخصية';
      photo.appendChild(remoteImage);
      resolveProfilePhotoUrl().then(function (url) {
        remoteImage.src = url;
      }).catch(function (error) {
        console.error('Could not load the member profile photo.', error);
        remoteImage.remove();
      });
    } else {
      var placeholder = document.createElement('span');
      placeholder.className = 'site-profile-photo-placeholder';
      placeholder.textContent = profile.name.trim().charAt(0) || '?';
      placeholder.setAttribute('aria-hidden', 'true');
      photo.appendChild(placeholder);
    }
    var photoButton = document.createElement('button');
    photoButton.className = 'site-profile-secondary';
    photoButton.type = 'button';
    photoButton.textContent = (photoSource || photoKey) ? 'تغيير الصورة الشخصية' : 'إضافة صورة شخصية';
    photoButton.addEventListener('click', function () { hiddenPhotoPicker.click(); });
    photo.appendChild(photoButton);
    var photoStatus = document.createElement('p');
    photoStatus.className = 'site-profile-message';
    photoStatus.setAttribute('role', 'status');
    photoStatus.setAttribute('data-photo-status', '');
    photo.appendChild(photoStatus);
    content.appendChild(photo);

    var details = document.createElement('div');
    details.className = 'site-profile-details';
    [
      ['الاسم الثنائي', profile.name],
      ['المحافظة', profile.province],
      ['المهنة', profile.profession],
      ['رقم الهاتف', profile.phone]
    ].forEach(function (item) {
      if (!item[1]) return;
      var row = document.createElement('div');
      row.className = 'site-profile-detail';
      var label = document.createElement('strong');
      label.textContent = item[0];
      var value = document.createElement('span');
      value.textContent = item[1];
      row.appendChild(label);
      row.appendChild(value);
      details.appendChild(row);
    });
    content.appendChild(details);

    var editButton = document.createElement('button');
    editButton.className = 'site-profile-primary';
    editButton.type = 'button';
    editButton.textContent = 'تعديل الملف الشخصي';
    editButton.addEventListener('click', function () {
      currentScreen = 'form';
      renderScreen();
    });
    content.appendChild(editButton);
  }

  function loadImage(file) {
    return new Promise(function (resolve, reject) {
      var objectUrl = URL.createObjectURL(file);
      var image = new Image();
      image.onload = function () {
        URL.revokeObjectURL(objectUrl);
        resolve(image);
      };
      image.onerror = function () {
        URL.revokeObjectURL(objectUrl);
        reject(new Error('تعذر فتح الصورة المختارة.'));
      };
      image.src = objectUrl;
    });
  }

  function compressImage(file) {
    return loadImage(file).then(function (image) {
      var maxDimension = 512;
      var scale = Math.min(1, maxDimension / Math.max(image.naturalWidth, image.naturalHeight));
      var canvas = document.createElement('canvas');
      canvas.width = Math.max(1, Math.round(image.naturalWidth * scale));
      canvas.height = Math.max(1, Math.round(image.naturalHeight * scale));
      var context = canvas.getContext('2d');
      if (!context) throw new Error('تعذر تجهيز الصورة في هذا المتصفح.');
      context.drawImage(image, 0, 0, canvas.width, canvas.height);
      var quality = 0.84;
      var dataUrl = canvas.toDataURL('image/jpeg', quality);
      while (dataUrl.length * 0.75 > MAX_STORED_IMAGE_BYTES && quality > 0.42) {
        quality -= 0.1;
        dataUrl = canvas.toDataURL('image/jpeg', quality);
      }
      if (dataUrl.length * 0.75 > MAX_STORED_IMAGE_BYTES) {
        throw new Error('حجم الصورة بعد ضغطها ما زال كبيرًا. اختر صورة أصغر.');
      }
      return { photo: dataUrl };
    });
  }

  hiddenPhotoPicker.addEventListener('change', function () {
    var file = hiddenPhotoPicker.files && hiddenPhotoPicker.files[0];
    hiddenPhotoPicker.value = '';
    if (!file) return;
    if (file.type.indexOf('image/') !== 0) {
      setPhotoStatus('يرجى اختيار ملف صورة صالح.');
      return;
    }
    if (file.size > MAX_IMAGE_BYTES) {
      setPhotoStatus('حجم الصورة أكبر من 25 ميغابايت.');
      return;
    }
    setPhotoStatus('جارٍ تجهيز الصورة...');
    compressImage(file).then(function (prepared) {
      setPhotoStatus('جارٍ رفع الصورة...');
      return uploadProfilePhoto(prepared.photo);
    }).then(function (photoKey) {
      if (profile) {
        var updated = Object.assign({}, profile, { photoKey: photoKey });
        delete updated.photo;
        delete updated.avatar;
        if (!saveProfile(updated)) {
          setPhotoStatus('تعذر حفظ الصورة على هذا الجهاز. تحقق من مساحة التخزين وحاول مجددًا.');
          return;
        }
        if (layer.classList.contains('open')) renderScreen();
      } else {
        pendingPhoto = { photoKey: photoKey };
        if (layer.classList.contains('open') && currentScreen === 'form') renderScreen();
        setPhotoStatus('');
        return;
      }
      setPhotoStatus('');
    }).catch(function (error) {
      console.error('Could not upload the member profile photo.', error);
      setPhotoStatus('تعذر رفع الصورة. تحقق من الاتصال ثم حاول مجددًا.');
    });
  });

  var photoButton = document.getElementById('drawer-photo-button');
  if (photoButton) photoButton.addEventListener('click', function () { hiddenPhotoPicker.click(); });
  var avatar = document.getElementById('drawer-profile-avatar');
  var avatarPlaceholder = document.getElementById('drawer-profile-placeholder');
  [avatar, avatarPlaceholder].forEach(function (element) {
    if (element) element.addEventListener('click', function () { hiddenPhotoPicker.click(); });
  });

  var registerButton = document.getElementById('drawer-register');
  if (registerButton) registerButton.addEventListener('click', function () { openLayer('form'); });
  var drawerProfile = document.getElementById('drawer-profile');
  if (drawerProfile) drawerProfile.addEventListener('click', function () { openLayer('details'); });
  var editButton = document.getElementById('drawer-edit-profile');
  if (editButton) editButton.addEventListener('click', function () { openLayer('form'); });
  var logoutButton = document.getElementById('drawer-logout');
  if (logoutButton) {
    logoutButton.addEventListener('click', function () {
      try {
        localStorage.removeItem(PROFILE_KEY);
      } catch (error) {
        console.error('Could not remove the saved member profile.', error);
        return;
      }
      profile = null;
      pendingPhoto = null;
      window.siteUserProfile = null;
      renderDrawer();
      emitProfileUpdate();
      closeLayer();
    });
  }

  layer.querySelector('[data-profile-back]').addEventListener('click', function () {
    if (currentScreen === 'form' && profile) {
      currentScreen = 'details';
      renderScreen();
    } else closeLayer();
  });
  document.addEventListener('keydown', function (event) {
    if (event.key !== 'Escape') return;
    if (registrationNotice.classList.contains('open')) closeRegistrationNotice();
    else if (layer.classList.contains('open')) closeLayer();
  });

  window.openSiteProfile = function () {
    openLayer(profile ? 'details' : 'form');
  };
  window.requireSiteProfile = function () {
    if (profile) return true;
    showRegistrationNotice();
    return false;
  };

  window.addEventListener('storage', function (event) {
    if (event.key !== PROFILE_KEY) return;
    profile = readProfile();
    window.siteUserProfile = profile;
    renderDrawer();
    emitProfileUpdate();
  });
  var profilePhotoMigration = null;
  if (profile && !profilePhotoKey(profile) && !profile.photoUrl && typeof profile.photo === 'string'
    && profile.photo.indexOf('data:image/') === 0) {
    var savedPhoto = profile.photo;
    profilePhotoMigration = uploadProfilePhoto(savedPhoto).then(function (photoKey) {
      if (!profile || profile.photo !== savedPhoto) return photoKey;
      var migratedProfile = Object.assign({}, profile, { photoKey: photoKey });
      delete migratedProfile.photo;
      delete migratedProfile.avatar;
      if (!saveProfile(migratedProfile)) {
        throw new Error('Could not save the migrated profile photo key.');
      }
      return photoKey;
    }).catch(function (error) {
      console.error('Could not migrate the member profile photo to the media store.', error);
      setPhotoStatus('تعذر ترحيل الصورة القديمة. تحقق من الاتصال ثم حاول مجددًا.');
      return '';
    });
  }
  // مزامنة الأعضاء الموجودين مسبقاً مع Firebase عند تحميل الصفحة
  if (profile) {
    syncMemberToFirebase(profile);
  }
  renderDrawer();
}());
