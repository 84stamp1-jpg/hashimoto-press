// ================================================================
// 橋本工業　ポータル：上段をすっきりさせる v1
// 置き場所：kintone システム管理 →「JavaScript / CSSでカスタマイズ」
//           （アプリではなく、ポータル用のカスタマイズに入れる）
//
// 中身：ポータルのいちばん上にある「色鉛筆の写真」と「ポータル」の帯を消す。
//       お知らせと表が、画面のすぐ上から始まるようになる。
//       2026-12-15 社長「上段のレイアウトをもっとシンプルにしたい」→「写真も帯も全部消す」
//
// ★消さないもの：画面いちばん上の<b>黄色いkintoneのヘッダー</b>（ホーム・通知・
//   歯車・全体検索が並んでいる帯）。これはkintone全体の操作に要るので残す。
//   色だけ変えたいときは、JavaScriptではなく
//   <b>kintoneシステム管理 →「デザインのカスタマイズ」</b>から変えられる。
//
// ★元に戻すとき：このファイルをポータルのカスタマイズから外すだけでよい。
//   kintone側の設定は何も変えていないので、外せば写真も帯も元どおり出る。
// 2026-12-15 作成
// ================================================================
(function() {
  'use strict';

  var MARK = 'hk-look-hidden';

  // 消す相手の見つけ方。
  // kintoneはクラス名が版で変わることがあるので、決め打ちにせず
  // 「クラス名に portal-head / portal-cover を含む」ものを拾う。
  var CAND = [
    '[class*="portal-head"]',
    '[class*="portal-cover"]'
  ];

  function hideTop() {
    var hit = 0;
    CAND.forEach(function(sel) {
      var list;
      try { list = document.querySelectorAll(sel); }
      catch (e) { return; }
      Array.prototype.forEach.call(list, function(el) {
        if (el.classList.contains(MARK)) { return; }
        // ★消しすぎないための歯止め。
        //   ①画面の上のほう（上から300px以内）にあること
        //   ②ある程度の高さがあること（文字1行だけの部品を消さない）
        //   どちらも満たすものだけを消す。
        var r = el.getBoundingClientRect();
        if (r.top > 300) { return; }
        if (r.height < 24) { return; }
        el.classList.add(MARK);
        el.style.display = 'none';
        hit += 1;
      });
    });
    return hit;
  }

  kintone.events.on('portal.show', function(event) {
    // 画面ができあがるのを少し待ってから消す（最大5秒さがす）。
    var tries = 0;
    (function tick() {
      if (hideTop() > 0) { return; }
      tries += 1;
      if (tries > 25) { return; }       // 見つからなければ何もしない
      window.setTimeout(tick, 200);
    })();
    return event;
  });

})();
