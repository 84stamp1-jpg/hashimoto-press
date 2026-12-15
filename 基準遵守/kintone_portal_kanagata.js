// ================================================================
// 橋本工業　ポータル：金型メンテの残り v1
// 置き場所：kintone システム管理 →「JavaScript / CSSでカスタマイズ」
//           （アプリではなく、ポータル用のカスタマイズに入れる）
// 中身：App6「★金型治具_メンテナンス管理」を読んで、
//       ①作業が残っているもの／完了日の入力漏れ／当初納期ぎれ の信号
//       ②どのステータスで止まっているか（横棒）
//       ③当初納期を過ぎたものを古い順に
//       を、右の「アプリ」の欄に出す。押すと絞り込んだ一覧が開く。
//
// ★なぜ作ったか（2026-12-15 社長「お知らせの一覧をもっと見やすくできますか」）
//   お知らせに貼ってあった一覧は38件のうち5件しか出ず、部品番号も切れていた。
//   ★このとき分かったこと：980件のうち「完了日が空」が33件あるが、
//     そのうち26件は<b>ステータスが「完了」</b>。つまり作業は終わっていて
//     完了日だけ入っていない。いちばん古いのは2023年10月5日の依頼で1,167日。
//     「1年半滞っている」のではなく「終わったのに記録が閉じていない」。
//   → 作業が残っているもの（38件）と、入力漏れ（26件）を<b>別の数</b>として出す。
//     一緒に数えると、どちらも正しく見えなくなるため。
// 2026-12-15 作成
// ================================================================
(function() {
  'use strict';

  var APP_ID = 6;
  var BOX_ID = 'hk-kanagata-panel';
  var DONE   = '完了';
  var MAX_BAR  = 6;              // ステータスの棒は多い順に6つまで
  var MAX_LIST = 5;              // 古いものの一覧は5件まで

  // フィールドコード（画面の名前と違うので、ここでまとめて持つ）
  var F_REQ  = '日付';           // 依頼日
  var F_WANT = '日付_0';         // 完了希望日(当初納期)
  var F_DONE = '日付_1';         // 完了日
  var F_PART = 'ルックアップ_1';  // 部品番号
  var F_ADJ  = '調整納期';        // 調整納期

  var COL_OPEN = '#dc3c3d';   // 作業が残っている（赤）
  var COL_MISS = '#d28e05';   // 入力漏れ（黄）
  var COL_LATE = '#257de0';   // 当初納期ぎれ（青）

  // ---------- 日付の道具 ----------
  function ymd(d) {
    return d.getFullYear() + '-' +
           ('0' + (d.getMonth() + 1)).slice(-2) + '-' +
           ('0' + d.getDate()).slice(-2);
  }
  function today0() {
    var d = new Date();
    d.setHours(0, 0, 0, 0);
    return d;
  }
  function jp(s) {               // 2026-12-15 → 12月15日
    var p = String(s).split('-');
    return Number(p[1]) + '月' + Number(p[2]) + '日';
  }
  // その日から今日までの日数
  function daysFrom(s, t) {
    if (!s) { return null; }
    var p = String(s).split('-');
    var d = new Date(Number(p[0]), Number(p[1]) - 1, Number(p[2]));
    d.setHours(0, 0, 0, 0);
    return Math.round((t - d) / 86400000);
  }

  // ---------- 一覧を絞り込んで開く ----------
  function openList(query) {
    window.location.href = '/k/' + APP_ID + '/?query=' + encodeURIComponent(query);
  }

  // ---------- 見た目 ----------
  function addStyle() {
    if (document.getElementById('hk-kanagata-style')) { return; }
    var s = document.createElement('style');
    s.id = 'hk-kanagata-style';
    s.textContent = [
      '#' + BOX_ID + '{background:#fff;border:1px solid #e3e7e8;border-radius:8px;',
      '  padding:12px 14px 14px;margin:0 0 12px;font-family:"メイリオ","Meiryo",sans-serif;color:#3f3f3f;}',
      '#' + BOX_ID + ' *{box-sizing:border-box;}',
      '#' + BOX_ID + ' .hk-ttl{font-size:15px;font-weight:bold;color:#3f3f3f;}',
      '#' + BOX_ID + ' .hk-sub{font-size:12px;color:#888;margin-left:8px;font-weight:normal;}',
      '#' + BOX_ID + ' .hk-tiles{display:flex;gap:10px;margin:12px 0 16px;flex-wrap:wrap;}',
      '#' + BOX_ID + ' .hk-tile{flex:1 1 130px;min-width:124px;background:#f5f7f8;border-radius:6px;',
      '  padding:10px 12px;cursor:pointer;border:1px solid transparent;}',
      '#' + BOX_ID + ' .hk-tile:hover{border-color:#c6cdd1;}',
      '#' + BOX_ID + ' .hk-tile .lb{font-size:12px;color:#777;display:block;margin-bottom:2px;}',
      '#' + BOX_ID + ' .hk-tile .nb{font-size:22px;font-weight:bold;}',
      '#' + BOX_ID + ' .hk-tile .un{font-size:12px;font-weight:normal;margin-left:2px;}',
      '#' + BOX_ID + ' .hk-lead{font-size:12px;color:#777;margin:0 0 8px;}',
      '#' + BOX_ID + ' .hk-row{display:flex;align-items:center;gap:10px;margin-bottom:6px;cursor:pointer;}',
      '#' + BOX_ID + ' .hk-row:hover .hk-nm{text-decoration:underline;}',
      '#' + BOX_ID + ' .hk-nm{width:104px;font-size:12px;color:#3f3f3f;flex:none;',
      '  white-space:nowrap;overflow:hidden;text-overflow:ellipsis;}',
      '#' + BOX_ID + ' .hk-bar{flex:1 1 auto;height:16px;background:#eef1f2;border-radius:3px;',
      '  overflow:hidden;display:flex;}',
      '#' + BOX_ID + ' .hk-bar span{display:block;height:100%;}',
      '#' + BOX_ID + ' .hk-ct{width:28px;text-align:right;font-size:13px;font-weight:bold;',
      '  color:#3f3f3f;flex:none;}',
      // 古いものの一覧
      '#' + BOX_ID + ' .hk-li{display:flex;align-items:baseline;gap:8px;padding:4px 0;',
      '  border-top:1px solid #f0f2f3;cursor:pointer;font-size:12px;}',
      '#' + BOX_ID + ' .hk-li:hover{background:#fafbfb;}',
      '#' + BOX_ID + ' .hk-li .dy{color:#c0392b;font-weight:bold;width:58px;flex:none;text-align:right;}',
      '#' + BOX_ID + ' .hk-li .pn{flex:1 1 auto;overflow:hidden;text-overflow:ellipsis;',
      '  white-space:nowrap;}',
      '#' + BOX_ID + ' .hk-li .st{color:#888;flex:none;font-size:11px;}',
      '#' + BOX_ID + ' .hk-note{font-size:11px;color:#999;margin:10px 0 0;}',
      '#' + BOX_ID + ' .hk-all{font-size:12px;color:#3498db;cursor:pointer;}',
      '#' + BOX_ID + ' .hk-all:hover{text-decoration:underline;}',
      '#' + BOX_ID + ' .hk-warn{font-size:12px;color:#c0392b;margin:10px 0 0;}'
    ].join('');
    document.head.appendChild(s);
  }

  function tile(label, count, color, query) {
    var d = document.createElement('div');
    d.className = 'hk-tile';
    var lb = document.createElement('span');
    lb.className = 'lb';
    lb.textContent = label;
    var nb = document.createElement('span');
    nb.className = 'nb';
    nb.style.color = count > 0 ? color : '#b4b2a9';
    nb.textContent = String(count);
    var un = document.createElement('span');
    un.className = 'un';
    un.textContent = ' 件';
    nb.appendChild(un);
    d.appendChild(lb);
    d.appendChild(nb);
    if (query) { d.onclick = function() { openList(query); }; }
    else { d.style.cursor = 'default'; }
    return d;
  }

  // ---------- 本体 ----------
  // open  … ステータスが「完了」でないもの＝作業が残っている
  // miss  … ステータスは「完了」なのに完了日が空＝入力漏れ
  function draw(box, open, missCount) {
    var t = today0();
    var tStr = ymd(t);

    // 当初納期（完了希望日）を過ぎているもの。入っていなければ遅れとは数えない。
    var late = open.filter(function(r) {
      var w = r[F_WANT] && r[F_WANT].value;
      return w && w < tStr;
    });

    var byState = {};
    open.forEach(function(r) {
      var st = (r['ステータス'] && r['ステータス'].value) || '（なし）';
      byState[st] = (byState[st] || 0) + 1;
    });

    var openQ = 'ステータス not in ("' + DONE + '")';
    var missQ = 'ステータス in ("' + DONE + '") and ' + F_DONE + ' = ""';

    box.innerHTML = '';

    var head = document.createElement('div');
    head.className = 'hk-ttl';
    head.appendChild(document.createTextNode('金型メンテの残り'));
    var sub = document.createElement('span');
    sub.className = 'hk-sub';
    sub.textContent = jp(tStr) + ' 時点';
    head.appendChild(sub);
    box.appendChild(head);

    var tiles = document.createElement('div');
    tiles.className = 'hk-tiles';
    tiles.appendChild(tile('作業が残っている', open.length, COL_OPEN,
      openQ + ' order by ' + F_WANT + ' asc'));
    tiles.appendChild(tile('完了日の入力漏れ', missCount, COL_MISS,
      missQ + ' order by ' + F_REQ + ' asc'));
    tiles.appendChild(tile('当初納期ぎれ', late.length, COL_LATE,
      openQ + ' and ' + F_WANT + ' < "' + tStr + '" order by ' + F_WANT + ' asc'));
    box.appendChild(tiles);

    // ★入力漏れは、ほうっておくと「何年も滞っている」ように見えてしまう
    if (missCount > 0) {
      var w = document.createElement('p');
      w.className = 'hk-warn';
      w.textContent = '※ 入力漏れ ' + missCount + ' 件は、ステータスが「完了」なのに完了日が空です。' +
                      '作業は終わっているので、残りの仕事とは別に数えています。';
      box.appendChild(w);
    }

    // ---- どのステータスで止まっているか ----
    var states = Object.keys(byState).sort(function(a, b) { return byState[b] - byState[a]; });
    var lead = document.createElement('p');
    lead.className = 'hk-lead';
    lead.style.marginTop = '14px';
    lead.textContent = states.length
      ? 'どこで止まっているか'
      : '作業が残っているものはありません。';
    box.appendChild(lead);

    var maxN = states.length ? byState[states[0]] : 0;
    states.slice(0, MAX_BAR).forEach(function(st) {
      var row = document.createElement('div');
      row.className = 'hk-row';

      var nm = document.createElement('div');
      nm.className = 'hk-nm';
      nm.textContent = st;
      nm.title = st;

      var bar = document.createElement('div');
      bar.className = 'hk-bar';
      var seg = document.createElement('span');
      seg.style.width = (maxN ? (byState[st] / maxN) * 100 : 0) + '%';
      seg.style.background = COL_OPEN;
      bar.appendChild(seg);

      var ct = document.createElement('div');
      ct.className = 'hk-ct';
      ct.textContent = byState[st];

      row.appendChild(nm);
      row.appendChild(bar);
      row.appendChild(ct);
      row.onclick = function() {
        openList('ステータス in ("' + st + '") order by ' + F_WANT + ' asc');
      };
      box.appendChild(row);
    });

    // ---- 当初納期を過ぎたものを古い順に ----
    if (late.length) {
      var lead2 = document.createElement('p');
      lead2.className = 'hk-lead';
      lead2.style.marginTop = '14px';
      lead2.textContent = '当初納期を過ぎているもの（古い順）';
      box.appendChild(lead2);

      late.sort(function(a, b) {
        return String(a[F_WANT].value).localeCompare(String(b[F_WANT].value));
      });
      late.slice(0, MAX_LIST).forEach(function(r) {
        var li = document.createElement('div');
        li.className = 'hk-li';

        var dy = document.createElement('span');
        dy.className = 'dy';
        var d = daysFrom(r[F_WANT].value, t);
        dy.textContent = (d === null ? '' : d + '日');

        var pn = document.createElement('span');
        pn.className = 'pn';
        pn.textContent = (r[F_PART] && r[F_PART].value) || '（部品番号なし）';
        pn.title = pn.textContent;

        var st = document.createElement('span');
        st.className = 'st';
        st.textContent = (r['ステータス'] && r['ステータス'].value) || '';

        li.appendChild(dy);
        li.appendChild(pn);
        li.appendChild(st);
        li.onclick = function() {
          openList(F_PART + ' in ("' + (r[F_PART] && r[F_PART].value || '') + '")');
        };
        box.appendChild(li);
      });
    }

    var note = document.createElement('p');
    note.className = 'hk-note';
    var txt = '数字や棒を押すと、その中身だけを絞り込んだ一覧が開きます。';
    if (late.length > MAX_LIST) {
      txt += '（当初納期ぎれは古い順に' + MAX_LIST + '件まで）';
    }
    note.appendChild(document.createTextNode(txt + '　'));
    var all = document.createElement('span');
    all.className = 'hk-all';
    all.textContent = '残りをすべて見る';
    all.onclick = function() { openList(openQ + ' order by ' + F_WANT + ' asc'); };
    note.appendChild(all);
    box.appendChild(note);
  }

  function load(box) {
    var fail = function(err) {
      box.textContent = '金型メンテナンス管理を読めませんでした（' +
        ((err && err.message) ? err.message : '権限か通信をご確認ください') + '）。';
      box.style.color = '#888';
    };
    // ①作業が残っているもの
    kintone.api(kintone.api.url('/k/v1/records', true), 'GET', {
      app: APP_ID,
      query: 'ステータス not in ("' + DONE + '") limit 500',
      fields: ['レコード番号', 'ステータス', F_REQ, F_WANT, F_DONE, F_PART, F_ADJ]
    }).then(function(r1) {
      // ②完了日の入力漏れ（件数だけ）
      kintone.api(kintone.api.url('/k/v1/records', true), 'GET', {
        app: APP_ID,
        query: 'ステータス in ("' + DONE + '") and ' + F_DONE + ' = "" limit 500',
        fields: ['レコード番号']
      }).then(function(r2) {
        draw(box, r1.records, r2.records.length);
      }, function() {
        draw(box, r1.records, 0);     // 読めなくても本体は出す
      });
    }, fail);
  }

  // ---------- 置き場所を探す ----------
  function rightColumn() {
    var hit = document.querySelector('.ocean-portal-bodyright') ||
              document.querySelector('[class*="portal-bodyright"]') ||
              document.querySelector('[class*="bodyright"]');
    if (hit) { return hit; }

    var all = document.querySelectorAll('h1,h2,h3,h4,span,div');
    for (var i = 0; i < all.length; i++) {
      var el = all[i];
      if (el.children.length !== 0) { continue; }
      if (String(el.textContent).replace(/\s/g, '') !== 'アプリ') { continue; }
      var up = el;
      for (var n = 0; n < 8 && up.parentElement; n++) {
        var p = up.parentElement;
        if (p.children.length >= 2 && up.offsetWidth > 200 &&
            p.offsetWidth - up.offsetWidth > 150) {
          return up;
        }
        up = p;
      }
    }
    return null;
  }

  function placeBox(box) {
    var tries = 0;
    (function tick() {
      var col = rightColumn();
      if (col) {
        // ★いちばん下に並べる（期限管理 → 5S → 不良品報告 → 金型メンテ の順）
        var last = col.querySelector('#hk-furyo-panel') ||
                   col.querySelector('#hk-5s-panel') ||
                   col.querySelector('#hk-kigen-panel');
        if (last && last.nextSibling) { col.insertBefore(box, last.nextSibling); }
        else if (last) { col.appendChild(box); }
        else { col.insertBefore(box, col.firstChild); }
        return;
      }
      tries += 1;
      if (tries > 25) {
        var sp = kintone.portal.getContentSpaceElement();
        if (sp) {
          box.style.maxWidth = '760px';
          sp.appendChild(box);
        }
        return;
      }
      window.setTimeout(tick, 200);
    })();
  }

  kintone.events.on('portal.show', function(event) {
    if (document.getElementById(BOX_ID)) { return event; }
    addStyle();
    var box = document.createElement('div');
    box.id = BOX_ID;
    box.textContent = '金型メンテナンス管理を読んでいます…';
    placeBox(box);
    load(box);
    return event;
  });

})();
