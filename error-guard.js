/* 自治会アプリ共通：通信エラーのときにエラー画面（/error.html）へ案内する
   <script src="/error-guard.js" data-cache="hanko"></script> のように <head> で読み込む。
   - 開いた直後（まだ一度も正常に読み込めていない間）に Apps Script との通信が失敗したら、エラー画面へ移動する
   - 一度でも正常に読み込めたあと（操作中）の失敗では移動しない。入力中の内容を失わないよう、各アプリの表示に任せる
   - 前回の内容をこの端末から表示している場合も移動しない
   - ログイン切れ・権限なしなど、Apps Script が理由を返したエラーは各アプリがこれまでどおり処理する */
(function () {
  var me = document.currentScript;
  var cacheKey = me && me.getAttribute("data-cache");
  var booted = false;
  var orig = window.fetch.bind(window);
  var isApi = function (url) { return /^https:\/\/script\.google(usercontent)?\.com\//.test(String(url)); };
  var hasCache = function () { try { return !!(cacheKey && localStorage.getItem("cache_" + cacheKey)); } catch (e) { return false; } };
  var go = function (code) {
    if (booted || hasCache()) return false;
    booted = true;
    location.replace("/error.html?code=" + code + "&from=" + encodeURIComponent(location.pathname + location.search));
    return true;
  };
  window.fetch = function (url, opt) {
    if (!isApi(url)) return orig(url, opt);
    return orig(url, opt).then(function (res) {
      if (booted) return res;
      if (res.status >= 400) { go(res.status >= 500 ? res.status : (res.status === 429 ? 429 : 500)); return res; }
      var ct = res.headers.get("content-type") || "";
      if (/text\/html/i.test(ct)) { go(500); return res; } // Apps Script の内部エラー（JSON ではなくエラーページが返る）
      res.clone().json().then(function (j) { if (j && j.ok) booted = true; }).catch(function () {});
      return res;
    }, function (err) {
      if (!booted) go(navigator.onLine === false ? 503 : 502); // 通信そのものができなかった
      throw err;
    });
  };
})();
