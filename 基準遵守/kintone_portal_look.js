// ================================================================
// 橋本工業　ポータル：画面の組み立て v3
// 置き場所：kintone システム管理 →「JavaScript / CSSでカスタマイズ」
//           （アプリではなく、ポータル用のカスタマイズに入れる）
//           ★4つの表より上に置くこと。
//
// 中身：ポータルの見た目をこの1本でまとめて受け持つ。
//   ①上の写真（色えんぴつ）と「ポータル」の帯を消す
//   ②「お知らせ」の欄を消す（2026-12-15 社長「お知らせはいらない」）
//   ③画面をこう組み直す（2026-12-16 社長の指示）
//        ┌─────────┬─────────┬────────┐
//        │ 指示・依頼の残り │ 不良品報告      │ アプリ   │
//        │ 5S巡回の残り    │ 金型メンテの残り │ （kintone）│
//        └─────────┴─────────┴────────┘
//      4つの表は左の2列に積み、kintoneの「アプリ」の欄はいちばん右へ移す。
//
// ★クラス名を当てにしない：2026-12-15の版は `portal-head` などクラス名で
//   探していたが、実機では写真が消えず、アプリの欄も下へ流れてしまった。
//   kintoneのクラス名は版で変わるので、v3では
//     ・写真＝画面の上のほうにある「背景画像つきで、中にリンクが1つも無い」帯
//     ・アプリの欄＝「アプリ」という字から親をたどって見つかる、幅が画面の半分未満の列
//   という<b>形</b>で探す。黄色いkintoneヘッダーはリンクだらけなので当たらない。
//
// ★消さないもの：画面いちばん上の黄色いkintoneのヘッダー（ホーム・通知・
//   歯車・全体検索が並んでいる帯）。kintone全体の操作に要るので残す。
//
// ★元に戻すとき：このファイルをポータルのカスタマイズから外すだけでよい。
//   kintone側の設定も、お知らせの中身も何も変えていない。
//
// ★安全装置：組み替えたせいで表（#hk-board）が見えなくなった場合は、
//   消したものを全部戻す。表が出ないより、元のままのほうがまだ困らないため。
//
// 2026-12-15 作成（v1 写真と帯を消す／v2 お知らせも消す）
// 2026-12-16 v3：3列に組み直し。アプリの欄をいちばん右へ移す。
//                クラス名ではなく形で探すように作り替え。
// ================================================================
(function() {
  'use strict';

  var MARK    = 'hk-look-hidden';
  var BOARD   = 'hk-board';
  var COL_A   = 'hk-col-a';     // 指示・依頼の残り／5S巡回の残り
  var COL_B   = 'hk-col-b';     // 不良品報告／金型メンテの残り
  var COL_C   = 'hk-col-c';     // kintoneの「アプリ」の欄
  var APP_W   = 300;            // アプリの欄の幅（実物を測って入れ直す）

  var hidden = [];              // 消したものの控え（戻せるように）
  var moved  = null;            // 動かしたアプリの欄（元の場所の控え）

  // ---------- 道具 ----------
  function hide(el) {
    if (!el || el.classList.contains(MARK)) { return false; }
    el.classList.add(MARK);
    el.setAttribute('data-hk-display', el.style.display || '');
    el.style.display = 'none';
    hidden.push(el);
    return true;
  }

  function contentSpace() {
    try { return kintone.portal.getContentSpaceElement(); }
    catch (e) { return null; }
  }

  function pageWidth() {
    return document.documentElement.clientWidth || 1200;
  }

  // ---------- ①写真と帯を消す ----------
  // 形で探す：画面の上のほう／横に広い／高さがそこそこ／背景画像か写真が入っている／
  //           中にリンクやボタンが1つも無い。
  // 黄色いkintoneヘッダーはリンクが並んでいるので、この条件には当たらない。
  function hideCover() {
    var hit = 0;
    var sp = contentSpace();
    var bd = document.getElementById(BOARD);
    var els = document.querySelectorAll('div,section,header,figure');
    for (var i = 0; i < els.length && i < 4000; i++) {
      var el = els[i];
      if (el.classList.contains(MARK)) { continue; }
      if (sp && el.contains(sp)) { continue; }
      if (bd && el.contains(bd)) { continue; }
      var r = el.getBoundingClientRect();
      if (r.top > 200 || r.height < 60 || r.height > 500) { continue; }
      if (r.width < pageWidth() * 0.5) { continue; }
      if (el.querySelector('a,input,button,select,textarea')) { continue; }
      var bg = '';
      try { bg = window.getComputedStyle(el).backgroundImage || ''; }
      catch (e) { bg = ''; }
      if (bg.indexOf('url(') < 0 && !el.querySelector('img')) { continue; }
      if (hide(el)) { hit += 1; }
    }
    return hit;
  }

  // ---------- ②お知らせを消す ----------
  function tooBig(el) {
    var sp = contentSpace();
    var bd = document.getElementById(BOARD);
    if (sp && el.contains(sp)) { return true; }
    if (bd && el.contains(bd)) { return true; }
    if (el.querySelector('[id^="hk-"]')) { return true; }
    if (el.getBoundingClientRect().width > pageWidth() * 0.9 &&
        el.getBoundingClientRect().height > 400) { return true; }
    return false;
  }

  function hideAnn() {
    var hit = 0;
    var list;
    try { list = document.querySelectorAll('[class*="announcement"],[id*="announcement"]'); }
    catch (e) { list = []; }
    Array.prototype.forEach.call(list, function(el) {
      if (el.classList.contains(MARK)) { return; }
      if (tooBig(el)) { return; }
      if (el.getBoundingClientRect().height < 24) { return; }
      for (var i = 0; i < hidden.length; i++) {
        if (hidden[i].contains(el)) { return; }
      }
      if (hide(el)) { hit += 1; }
    });

    if (hit === 0) {                 // 字から親をたどる
      var up = labelUp('お知らせ', 6, 0.95, ['アプリ', 'スペース', '未処理', '最近の更新']);
      if (up && hide(up)) { hit += 1; }
    }
    return hit;
  }

  // その箱の中に「◯◯」という字だけの部品が入っているか
  function hasWord(el, words) {
    var all = el.querySelectorAll('*');
    for (var i = 0; i < all.length && i < 3000; i++) {
      if (all[i].children.length !== 0) { continue; }
      var t = String(all[i].textContent).replace(/\s/g, '');
      for (var j = 0; j < words.length; j++) {
        if (t === words[j]) { return true; }
      }
    }
    return false;
  }

  // 「◯◯」という字だけが入っている部品を見つけ、そこから親をたどって
  // 「幅が画面の maxRate 未満でいちばん外側」の箱を返す。
  // stop に挙げた字（ほかの欄の見出し）を抱え込んだら、そこで止める。
  // ★これが無いと、お知らせを探したつもりで列ごと（ほかの欄まで）消してしまう。
  function labelUp(word, levels, maxRate, stop) {
    var bd = document.getElementById(BOARD);
    var sp = contentSpace();
    // ★見出しのタグは kintone の版でまちまち（div / span / b / h3 …）なので
    //   タグでは絞らず、「中に部品を持たない＝字だけの部品」で探す。
    var all = document.querySelectorAll('*');
    var label = null;
    for (var i = 0; i < all.length; i++) {
      var el = all[i];
      if (el.children.length !== 0) { continue; }
      if (String(el.textContent).replace(/\s/g, '') !== word) { continue; }
      if (bd && bd.contains(el)) { continue; }     // 自分で作った表は除く
      label = el;
      break;
    }
    if (!label) { return null; }

    var pick = null, up = label;
    for (var n = 0; n < levels && up.parentElement; n++) {
      up = up.parentElement;
      if (up === document.body || up === document.documentElement) { break; }
      if (bd && up.contains(bd)) { break; }
      if (sp && up.contains(sp)) { break; }
      // 幅の上限。画面が狭いときに列まではじかないよう、下限を460pxに置く。
      var lim = Math.max(pageWidth() * maxRate, maxRate < 0.9 ? 460 : 0);
      if (up.getBoundingClientRect().width > lim) { break; }
      if (stop && stop.length && hasWord(up, stop)) { break; }
      pick = up;
    }
    return pick;
  }

  // ---------- ③3列に組み直す ----------
  function addStyle() {
    if (document.getElementById('hk-board-style')) { return; }
    var s = document.createElement('style');
    s.id = 'hk-board-style';
    s.textContent = [
      '#' + BOARD + '{display:flex;gap:12px;align-items:flex-start;margin:0 0 16px;',
      '  flex-wrap:wrap;}',
      '#' + BOARD + ' > div{display:flex;flex-direction:column;gap:12px;min-width:0;}',
      '#' + COL_A + ',#' + BOARD + ' > #' + COL_B + '{flex:1 1 340px;}',
      '#' + COL_C + '{flex:0 0 ' + APP_W + 'px;}',
      '#' + BOARD + ' > div > div{margin:0;}'
    ].join('');
    document.head.appendChild(s);
  }

  function makeBoard() {
    var b = document.getElementById(BOARD);
    if (b) { return b; }
    var host = contentSpace() ||
               document.querySelector('#contents-body') ||
               document.body;
    if (!host) { return null; }
    addStyle();
    b = document.createElement('div');
    b.id = BOARD;
    ['a', 'b', 'c'].forEach(function(k) {
      var c = document.createElement('div');
      c.id = 'hk-col-' + k;
      b.appendChild(c);
    });
    host.insertBefore(b, host.firstChild);
    return b;
  }

  // kintoneの「アプリ」の欄を、いちばん右の列へ移す。
  // 見つからなければ何もしない（アプリの欄は今までの場所に残る）。
  function moveApps() {
    if (moved) { return true; }
    var b = makeBoard();
    if (!b) { return false; }
    var col = document.getElementById(COL_C);
    var app = labelUp('アプリ', 8, 0.5, ['お知らせ']);   // 幅が画面の半分未満＝列
    if (!col || !app || app.contains(b)) { return false; }

    var w = Math.round(app.getBoundingClientRect().width);
    if (w >= 240 && w <= 420) { col.style.flex = '0 0 ' + w + 'px'; }

    moved = { el: app, parent: app.parentNode, next: app.nextSibling };
    col.appendChild(app);
    return true;
  }

  // ---------- 表の置き場所（4つのファイルから呼ばれる） ----------
  //   order 1＝指示・依頼の残り、2＝5S巡回の残り → 左の列
  //   order 3＝不良品報告、    4＝金型メンテの残り → 真ん中の列
  window.hkLayout = {
    place: function(box, order) {
      var b = makeBoard();
      if (!b) { return false; }
      var col = document.getElementById(order <= 2 ? COL_A : COL_B);
      if (!col) { return false; }
      box.style.order = order;
      col.appendChild(box);
      return true;
    }
  };

  // ---------- 安全装置 ----------
  function restoreAll() {
    hidden.forEach(function(el) {
      el.classList.remove(MARK);
      el.style.display = el.getAttribute('data-hk-display') || '';
    });
    hidden = [];
    if (moved && moved.parent) {
      if (moved.next) { moved.parent.insertBefore(moved.el, moved.next); }
      else { moved.parent.appendChild(moved.el); }
      moved = null;
    }
  }

  function verify() {
    var b = document.getElementById(BOARD);
    if (!b) { return; }                      // 表がまだ出ていないだけ
    if (b.offsetParent === null || b.getBoundingClientRect().height < 10) {
      restoreAll();
    }
  }

  kintone.events.on('portal.show', function(event) {
    makeBoard();                              // 先に場所を作る
    var tries = 0;
    (function tick() {
      var n = hideCover() + hideAnn();
      var m = moveApps();
      tries += 1;
      if ((n > 0 && m) || tries > 25) {       // 5秒さがして終わり
        window.setTimeout(verify, 2000);
        return;
      }
      window.setTimeout(tick, 200);
    })();
    return event;
  });

})();
