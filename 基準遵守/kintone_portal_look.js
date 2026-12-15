// ================================================================
// 橋本工業　ポータル：上段をすっきりさせる v2
// 置き場所：kintone システム管理 →「JavaScript / CSSでカスタマイズ」
//           （アプリではなく、ポータル用のカスタマイズに入れる）
//           ★4つの表より上に置くこと（先に場所を空けるため）。
//
// 中身：
//   ①ポータルのいちばん上にある「色鉛筆の写真」と「ポータル」の帯を消す。
//   ②「お知らせ」の欄ごと消す（2026-12-15 社長「お知らせはいらない」）。
//     お知らせに貼ってあった古い棒グラフ・円グラフ・金型メンテの一覧も、
//     これで画面から消える。お知らせの中身そのものは消していないので、
//     このファイルを外せばそのまま元どおり出る。
//
// ★消さないもの：画面いちばん上の黄色いkintoneのヘッダー（ホーム・通知・
//   歯車・全体検索が並んでいる帯）。これはkintone全体の操作に要るので残す。
//   色だけ変えたいときは、JavaScriptではなく
//   kintoneシステム管理 →「デザインのカスタマイズ」から変えられる。
//
// ★元に戻すとき：このファイルをポータルのカスタマイズから外すだけでよい。
//   kintone側の設定は何も変えていないので、外せば写真も帯もお知らせも元どおり。
//
// ★安全装置：お知らせを消したせいで4つの表（#hk-board）まで見えなくなった場合は、
//   自動でお知らせを出し直す。表が出ないより、二重に並ぶほうがまだ困らないため。
// 2026-12-15 作成
// 2026-12-15 v2：お知らせの欄も消すようにした
// ================================================================
(function() {
  'use strict';

  var MARK = 'hk-look-hidden';
  var hidden = [];                  // 消したものを控えておく（戻せるように）

  // 消す相手の見つけ方。
  // kintoneはクラス名が版で変わることがあるので、決め打ちにせず
  // 「クラス名に portal-head / portal-cover を含む」ものを拾う。
  var CAND = [
    '[class*="portal-head"]',
    '[class*="portal-cover"]'
  ];

  // お知らせの欄。これも版でクラス名が変わりうるので、含むもので拾う。
  var ANN = [
    '[class*="portal-announcement"]',
    '[class*="announcement"]'
  ];

  function hide(el) {
    if (el.classList.contains(MARK)) { return false; }
    el.classList.add(MARK);
    el.setAttribute('data-hk-display', el.style.display || '');
    el.style.display = 'none';
    hidden.push(el);
    return true;
  }

  function hideTop() {
    var hit = 0;
    CAND.forEach(function(sel) {
      var list;
      try { list = document.querySelectorAll(sel); }
      catch (e) { return; }
      Array.prototype.forEach.call(list, function(el) {
        // ★消しすぎないための歯止め。
        //   ①画面の上のほう（上から300px以内）にあること
        //   ②ある程度の高さがあること（文字1行だけの部品を消さない）
        //   どちらも満たすものだけを消す。
        var r = el.getBoundingClientRect();
        if (r.top > 300) { return; }
        if (r.height < 24) { return; }
        if (hide(el)) { hit += 1; }
      });
    });
    return hit;
  }

  // ★お知らせの欄を消す。
  //   歯止め：左右を並べている大枠（portal-body / bodyleft / bodyright）は消さない。
  //           4つの表（id が hk- で始まる箱）を中に抱えているものも消さない。
  function tooBig(el) {
    var c = ' ' + String(el.className || '') + ' ';
    if (c.indexOf('portal-body') >= 0 || c.indexOf('bodyleft') >= 0 ||
        c.indexOf('bodyright') >= 0 || c.indexOf('contentspace') >= 0) { return true; }
    if (el.querySelector('[id^="hk-"]')) { return true; }
    return false;
  }

  function hideAnn() {
    var hit = 0;
    ANN.forEach(function(sel) {
      var list;
      try { list = document.querySelectorAll(sel); }
      catch (e) { return; }
      Array.prototype.forEach.call(list, function(el) {
        if (el.classList.contains(MARK)) { return; }
        if (tooBig(el)) { return; }
        if (el.getBoundingClientRect().height < 24) { return; }
        // すでに消した箱の中にあるものは、重ねて消さない
        for (var i = 0; i < hidden.length; i++) {
          if (hidden[i].contains(el)) { return; }
        }
        if (hide(el)) { hit += 1; }
      });
    });

    // クラス名で見つからないとき：「お知らせ」という字から上へたどる
    if (hit === 0) {
      var all = document.querySelectorAll('h1,h2,h3,h4,span,div');
      for (var i = 0; i < all.length; i++) {
        var el = all[i];
        if (el.children.length !== 0) { continue; }
        if (String(el.textContent).replace(/\s/g, '') !== 'お知らせ') { continue; }
        var up = el;
        for (var n = 0; n < 6 && up.parentElement; n++) {
          up = up.parentElement;
          if (tooBig(up)) { break; }
          if (up.getBoundingClientRect().height > 60) {
            if (hide(up)) { hit += 1; }
            break;
          }
        }
        break;
      }
    }
    return hit;
  }

  // ★安全装置：表まで見えなくなっていたら、消したものを戻す
  function restoreAll() {
    hidden.forEach(function(el) {
      el.classList.remove(MARK);
      el.style.display = el.getAttribute('data-hk-display') || '';
    });
    hidden = [];
  }

  function verify() {
    var b = document.getElementById('hk-board');
    if (!b) { return; }                 // 表がまだ出ていないだけ
    if (b.offsetParent === null || b.getBoundingClientRect().height < 10) {
      restoreAll();
    }
  }

  kintone.events.on('portal.show', function(event) {
    // 画面ができあがるのを少し待ってから消す（最大5秒さがす）。
    var tries = 0;
    (function tick() {
      var n = hideTop() + hideAnn();
      tries += 1;
      if (n > 0 || tries > 25) {
        window.setTimeout(verify, 2000);   // 表が出そろったころに確かめる
        return;
      }
      window.setTimeout(tick, 200);
    })();
    return event;
  });

})();
