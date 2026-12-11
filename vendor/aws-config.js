// إعدادات الواجهة الأمامية العامة — لا تحتوي أي مفاتيح سرية.
// الرفع والرسائل تتم عبر الخلفية (AWS Lambda) التي توقّع الروابط مؤقتاً.
window.UNION_CONFIG = {
  apiBase: "https://ezo5tcljjh.execute-api.eu-north-1.amazonaws.com",
  pollMs: 3000,        // وتيرة تحديث الدردشة
  presenceMs: 45000,   // وتيرة تحديث الحضور
  contentPollMs: 4000, // وتيرة تحديث المحتوى المركزي (الأخبار والشريط والأرشيف)
  chatId: "public"     // معرف الدردشة العامة
};
