(function () {
  'use strict';
  var KEY = 'union-theme';
  var MANUAL_KEY = 'union-theme-manual'; // هل اختار المستخدم يدوياً؟
  var root = document.documentElement;

  function savedManual() {
    try { return localStorage.getItem(MANUAL_KEY) === '1'; } catch (e) { return false; }
  }

  function savedTheme() {
    try { return localStorage.getItem(KEY); } catch (e) { return null; }
  }

  // الثيم التلقائي حسب الوقت: 6 صباحاً → نهاري، 6 مساءً → ليلي
  function autoTheme() {
    var h = new Date().getHours();
    return (h >= 6 && h < 18) ? 'light' : 'dark';
  }

  function current() {
    // إذا اختار المستخدم يدوياً اتبع اختياره، وإلا التلقائي
    if (savedManual()) {
      var s = savedTheme();
      if (s === 'dark' || s === 'light') return s;
    }
    return autoTheme();
  }

  function apply(theme) {
    root.setAttribute('data-theme', theme);
    var meta = document.querySelector('meta[name="color-scheme"]');
    if (meta) meta.setAttribute('content', theme === 'dark' ? 'dark' : 'light');
    var isDark = theme === 'dark';
    // أيقونة وعنوان كل أزرار التبديل
    document.querySelectorAll('[data-theme-toggle]').forEach(function (btn) {
      btn.setAttribute('aria-label', isDark ? 'تفعيل الوضع النهاري' : 'تفعيل الوضع الليلي');
      // أيقونة الزر نفسه
      var icon = btn.querySelector('.drawer-link-icon');
      if (icon) {
        icon.textContent = isDark ? '☀️' : '🌙';
      } else {
        btn.textContent = isDark ? '☀️' : '🌙';
      }
    });
    // نص الزر في القائمة
    var label = document.getElementById('drawer-theme-label');
    if (label) label.textContent = isDark ? 'الوضع النهاري' : 'الوضع الليلي';
  }

  function toggle() {
    var current_theme = root.getAttribute('data-theme') || 'light';
    var next = current_theme === 'dark' ? 'light' : 'dark';
    try {
      localStorage.setItem(KEY, next);
      localStorage.setItem(MANUAL_KEY, '1'); // علّم أن المستخدم اختار يدوياً
    } catch (e) {}
    apply(next);
  }

  // تطبيق فوري بدون وميض
  apply(current());

  document.addEventListener('DOMContentLoaded', function () {
    apply(current());
    document.querySelectorAll('[data-theme-toggle]').forEach(function (btn) {
      btn.addEventListener('click', toggle);
    });
  });

  // مزامنة بين التبويبات
  window.addEventListener('storage', function (e) {
    if (e.key === KEY || e.key === MANUAL_KEY) apply(current());
  });

  // فحص كل دقيقة للتبديل التلقائي (فقط إذا لم يختر المستخدم يدوياً)
  setInterval(function () {
    if (!savedManual()) apply(autoTheme());
  }, 60000);

  // عند بداية الساعة 6 صباحاً أو 6 مساءً — تبديل دقيق
  (function scheduleAutoSwitch() {
    var now = new Date();
    var h = now.getHours(), m = now.getMinutes(), s = now.getSeconds();
    // احسب الوقت المتبقي لأقرب تبديل (6:00 أو 18:00)
    var nextSwitch;
    if (h < 6) {
      nextSwitch = new Date(now); nextSwitch.setHours(6, 0, 0, 0);
    } else if (h < 18) {
      nextSwitch = new Date(now); nextSwitch.setHours(18, 0, 0, 0);
    } else {
      nextSwitch = new Date(now); nextSwitch.setDate(now.getDate() + 1); nextSwitch.setHours(6, 0, 0, 0);
    }
    var delay = nextSwitch - now;
    setTimeout(function () {
      if (!savedManual()) apply(autoTheme());
      // ثم كل 12 ساعة
      setInterval(function () {
        if (!savedManual()) apply(autoTheme());
      }, 12 * 60 * 60 * 1000);
    }, delay);
  }());

  window.toggleDarkMode = toggle;
}());
