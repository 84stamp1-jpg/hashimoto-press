// ================================================================
// 橋本工業　ポータル：不良品報告の状況 v2
// 置き場所：kintone システム管理 →「JavaScript / CSSでカスタマイズ」
//           （アプリではなく、ポータル用のカスタマイズに入れる）
// 中身：App31「★不良品報告」を読んで、
//       ①今月と今期の不良金額の信号
//       ②金額の多い品番（今期の上位5つ）
//       ③廃棄数量の多い不具合内容（今期の上位5つ）
//       を、右の「アプリ」の欄の上に出す。押すと絞り込んだ一覧が開く。
//
// ★なぜ作ったか（2026-12-15 社長「お知らせのグラフをもっと見やすくできますか」）
//   お知らせに貼ってあったkintoneの棒グラフは、部品番号が20件以上ならび、
//   先頭の1本だけが飛び出て残りが見えなかった。円グラフもラベルが切れていた。
//   → 上位5つの横棒にして、部品番号を横書きで読めるようにした。
//   ★このとき分かったこと：72期の不良金額 1,285,143円のうち
//     18185-MLZ-E910-M1-02 が 1,003,660円（78%）。グラフの1本が飛び出ていたのは
//     見た目の問題ではなく、本当に1品番へ集中していた。
//     その集中の度合いをタイルに出している。
// 2026-12-15 作成
// 2026-12-15 v2：社長「お知らせはいらないので、作ったものを見やすく配置して」
//   → 右の「アプリ」の欄（幅が狭い）から、お知らせがあった広い欄へ移した。
//      4つの表は #hk-board という箱に入れて、幅が足りれば2列に並ぶ。
// ================================================================
(function() {
  'use strict';

  var APP_ID = 31;
  var BOX_ID = 'hk-furyo-panel';
  var DONE   = '完了';           // これ以外は、まだ手が離れていない
  var MAX_BAR = 5;               // 棒は多い順に5つまで
  var MAX_FETCH = 2000;          // 読みすぎないための歯止め

  // フィールドコード（画面の名前と違うので、ここでまとめて持つ）
  var F_DATE  = '日付';          // 不具合発生日
  var F_PART  = 'ルックアップ_1'; // 部品番号
  var F_MONEY = '計算_0';        // 不良金額(合計)
  var F_TBL   = '廃棄';          // 廃棄のサブテーブル
  var F_KIND  = 'ドロップダウン_8'; // └ 廃棄内容（不具合の種類）
  var F_QTY   = '廃棄数量';       // └ 廃棄数量

  var COL_MONEY = '#dc3c3d';   // 金額（赤）
  var COL_QTY   = '#257de0';   // 数量（青）
  var COL_SUM   = '#d28e05';   // 今期の累計（黄）
  var COL_OPEN  = '#888780';   // 未完了（灰）

  // ---------- 日付と期の道具 ----------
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
  // 当社の期は9月から。71期＝2025-09〜2026-08、72期＝2026-09〜2027-08。
  function kiYear(t) {
    var y = t.getFullYear();
    if (t.getMonth() + 1 < 9) { y -= 1; }   // 1〜8月はまだ前の年に始まった期
    return y;
  }
  function kiStart(t) { return kiYear(t) + '-09-01'; }
  function kiNo(t)    { return kiYear(t) - 1954; }   // 2026年9月に始まる期＝72期
  function monthStart(t) {
    return t.getFullYear() + '-' + ('0' + (t.getMonth() + 1)).slice(-2) + '-01';
  }
  function jp(s) {               // 2026-12-15 → 12月15日
    var p = String(s).split('-');
    return Number(p[1]) + '月' + Number(p[2]) + '日';
  }
  function yen(n) {              // 221471 → 221,471
    return String(Math.round(n)).replace(/\B(?=(\d{3})+(?!\d))/g, ',');
  }

  // ---------- 一覧を絞り込んで開く ----------
  function openList(query) {
    window.location.href = '/k/' + APP_ID + '/?query=' + encodeURIComponent(query);
  }

  // ---------- 見た目 ----------
  function addStyle() {
    if (document.getElementById('hk-furyo-style')) { return; }
    var s = document.createElement('style');
    s.id = 'hk-furyo-style';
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
      '#' + BOX_ID + ' .hk-tile .nb{font-size:19px;font-weight:bold;}',
      '#' + BOX_ID + ' .hk-tile .un{font-size:12px;font-weight:normal;margin-left:2px;}',
      '#' + BOX_ID + ' .hk-lead{font-size:12px;color:#777;margin:0 0 8px;}',
      // ★v2：名前を棒の左に置くと、「ダコン・落下変形・キズ・汚損・サビ(取扱い)」の
      //   ような長い分類名が途中で切れてしまう。名前と数字を棒の上の行に出し、
      //   棒はその下に幅いっぱいで引く形にした。切れずに全部読める。
      '#' + BOX_ID + ' .hk-row{display:block;margin-bottom:9px;cursor:pointer;}',
      '#' + BOX_ID + ' .hk-row:hover .hk-nm{text-decoration:underline;}',
      '#' + BOX_ID + ' .hk-rtop{display:flex;align-items:baseline;gap:10px;margin-bottom:3px;}',
      '#' + BOX_ID + ' .hk-nm{flex:1 1 auto;min-width:0;font-size:12px;color:#3f3f3f;',
      '  white-space:nowrap;overflow:hidden;text-overflow:ellipsis;}',
      '#' + BOX_ID + ' .hk-bar{height:14px;background:#eef1f2;border-radius:3px;',
      '  overflow:hidden;display:flex;}',
      '#' + BOX_ID + ' .hk-bar span{display:block;height:100%;}',
      '#' + BOX_ID + ' .hk-ct{text-align:right;font-size:12px;font-weight:bold;',
      '  color:#3f3f3f;flex:none;white-space:nowrap;}',
      '#' + BOX_ID + ' .hk-note{font-size:11px;color:#999;margin:10px 0 0;}',
      '#' + BOX_ID + ' .hk-all{font-size:12px;color:#3498db;cursor:pointer;}',
      '#' + BOX_ID + ' .hk-all:hover{text-decoration:underline;}',
      '#' + BOX_ID + ' .hk-warn{font-size:12px;color:#c0392b;margin:10px 0 0;}'
    ].join('');
    document.head.appendChild(s);
  }

  function tile(label, text, unit, color, query) {
    var d = document.createElement('div');
    d.className = 'hk-tile';
    var lb = document.createElement('span');
    lb.className = 'lb';
    lb.textContent = label;
    var nb = document.createElement('span');
    nb.className = 'nb';
    nb.style.color = color;
    nb.textContent = text;
    if (unit) {
      var un = document.createElement('span');
      un.className = 'un';
      un.textContent = unit;
      nb.appendChild(un);
    }
    d.appendChild(lb);
    d.appendChild(nb);
    if (query) { d.onclick = function() { openList(query); }; }
    else { d.style.cursor = 'default'; }
    return d;
  }

  // 横棒を1行ぶん作る
  function barRow(name, value, max, color, text, query) {
    var row = document.createElement('div');
    row.className = 'hk-row';

    var nm = document.createElement('div');
    nm.className = 'hk-nm';
    nm.textContent = name;
    nm.title = name;

    var bar = document.createElement('div');
    bar.className = 'hk-bar';
    var seg = document.createElement('span');
    seg.style.width = (max ? (value / max) * 100 : 0) + '%';
    seg.style.background = color;
    bar.appendChild(seg);

    var ct = document.createElement('div');
    ct.className = 'hk-ct';
    ct.textContent = text;

    var top = document.createElement('div');
    top.className = 'hk-rtop';
    top.appendChild(nm);
    top.appendChild(ct);
    row.appendChild(top);
    row.appendChild(bar);
    if (query) { row.onclick = function() { openList(query); }; }
    else { row.style.cursor = 'default'; }
    return row;
  }

  function num(v) {
    var n = parseFloat(v);
    return isNaN(n) ? 0 : n;
  }

  // ---------- 本体 ----------
  function draw(box, recs, openCount) {
    var t = today0();
    var ks = kiStart(t);
    var ms = monthStart(t);

    var sumKi = 0, sumMon = 0, cntMon = 0;
    var byPart = {}, byKind = {};

    recs.forEach(function(r) {
      var m = num(r[F_MONEY] && r[F_MONEY].value);
      var d = (r[F_DATE] && r[F_DATE].value) || '';
      sumKi += m;
      if (d >= ms) { sumMon += m; cntMon += 1; }

      var p = (r[F_PART] && r[F_PART].value) || '（部品番号なし）';
      byPart[p] = (byPart[p] || 0) + m;

      var rows = (r[F_TBL] && r[F_TBL].value) || [];
      rows.forEach(function(row) {
        var c = row.value || {};
        var k = (c[F_KIND] && c[F_KIND].value) || '（未記入）';
        byKind[k] = (byKind[k] || 0) + num(c[F_QTY] && c[F_QTY].value);
      });
    });

    var kiQ = F_DATE + ' >= "' + ks + '"';
    var monQ = F_DATE + ' >= "' + ms + '"';

    box.innerHTML = '';

    var head = document.createElement('div');
    head.className = 'hk-ttl';
    head.appendChild(document.createTextNode('不良品報告'));
    var sub = document.createElement('span');
    sub.className = 'hk-sub';
    sub.textContent = jp(ymd(t)) + ' 時点　／　' + kiNo(t) + '期は ' + recs.length + ' 件';
    head.appendChild(sub);
    box.appendChild(head);

    // ---- タイル4枚 ----
    var parts = Object.keys(byPart).sort(function(a, b) { return byPart[b] - byPart[a]; });
    var topPart = parts.length ? parts[0] : '';
    var topRate = (sumKi > 0 && topPart) ? Math.round((byPart[topPart] / sumKi) * 100) : 0;

    var tiles = document.createElement('div');
    tiles.className = 'hk-tiles';
    tiles.appendChild(tile('今月の不良金額', yen(sumMon), ' 円', COL_MONEY,
      monQ + ' order by ' + F_DATE + ' desc'));
    tiles.appendChild(tile('今月の件数', String(cntMon), ' 件', COL_QTY,
      monQ + ' order by ' + F_DATE + ' desc'));
    tiles.appendChild(tile(kiNo(t) + '期の累計', yen(sumKi), ' 円', COL_SUM,
      kiQ + ' order by ' + F_DATE + ' desc'));
    tiles.appendChild(tile('完了していない', String(openCount), ' 件', COL_OPEN,
      'ステータス not in ("' + DONE + '") order by ' + F_DATE + ' desc'));
    box.appendChild(tiles);

    // ---- 金額の多い品番 ----
    var lead1 = document.createElement('p');
    lead1.className = 'hk-lead';
    lead1.textContent = kiNo(t) + '期（9月〜）の不良金額が多い品番';
    box.appendChild(lead1);

    var maxMoney = parts.length ? byPart[parts[0]] : 0;
    parts.slice(0, MAX_BAR).forEach(function(p) {
      box.appendChild(barRow(p, byPart[p], maxMoney, COL_MONEY, yen(byPart[p]) + ' 円',
        kiQ + ' and ' + F_PART + ' in ("' + p + '") order by ' + F_DATE + ' desc'));
    });

    // ★1品番への集中が強いときは、そのことを文で出す
    if (topRate >= 40) {
      var w = document.createElement('p');
      w.className = 'hk-warn';
      w.textContent = '※ ' + topPart + ' だけで ' + kiNo(t) + '期の不良金額の ' +
                      topRate + '%（' + yen(byPart[topPart]) + ' 円）を占めています。';
      box.appendChild(w);
    }

    // ---- 廃棄数量の多い不具合内容 ----
    var kinds = Object.keys(byKind).sort(function(a, b) { return byKind[b] - byKind[a]; });
    var lead2 = document.createElement('p');
    lead2.className = 'hk-lead';
    lead2.style.marginTop = '14px';
    lead2.textContent = kiNo(t) + '期の廃棄数量が多い不具合';
    box.appendChild(lead2);

    var maxQty = kinds.length ? byKind[kinds[0]] : 0;
    kinds.slice(0, MAX_BAR).forEach(function(k) {
      box.appendChild(barRow(k, byKind[k], maxQty, COL_QTY, yen(byKind[k]) + ' 個',
        kiQ + ' and ' + F_KIND + ' in ("' + k + '") order by ' + F_DATE + ' desc'));
    });

    var note = document.createElement('p');
    note.className = 'hk-note';
    note.appendChild(document.createTextNode(
      '棒や数字を押すと、その中身だけを絞り込んだ一覧が開きます。（多い順に' +
      MAX_BAR + 'つまで）　'));
    var all = document.createElement('span');
    all.className = 'hk-all';
    all.textContent = kiNo(t) + '期をすべて見る';
    all.onclick = function() { openList(kiQ + ' order by ' + F_DATE + ' desc'); };
    note.appendChild(all);
    box.appendChild(note);
  }

  // ---------- 読み込み ----------
  // 500件を超えるので、500件ずつ繰り返して読む。
  function fetchAll(query, fields, done, fail) {
    var out = [];
    (function step(offset) {
      kintone.api(kintone.api.url('/k/v1/records', true), 'GET', {
        app: APP_ID,
        query: query + ' limit 500 offset ' + offset,
        fields: fields
      }).then(function(resp) {
        out = out.concat(resp.records);
        if (resp.records.length === 500 && offset + 500 < MAX_FETCH) {
          step(offset + 500);
        } else {
          done(out);
        }
      }, fail);
    })(0);
  }

  function load(box) {
    var t = today0();
    var fail = function(err) {
      box.textContent = '不良品報告を読めませんでした（' +
        ((err && err.message) ? err.message : '権限か通信をご確認ください') + '）。';
      box.style.color = '#888';
    };
    // ①今期ぶん（金額と不具合の集計に使う）
    fetchAll(F_DATE + ' >= "' + kiStart(t) + '"',
      ['レコード番号', F_DATE, F_PART, F_MONEY, F_TBL],
      function(recs) {
        // ②まだ手が離れていないものの件数（期に関係なく全部）
        kintone.api(kintone.api.url('/k/v1/records', true), 'GET', {
          app: APP_ID,
          query: 'ステータス not in ("' + DONE + '") limit 500',
          fields: ['レコード番号']
        }).then(function(r2) {
          draw(box, recs, r2.records.length);
        }, function() {
          draw(box, recs, 0);     // 読めなくても本体は出す
        });
      }, fail);
  }

  // ---------- 置き場所：お知らせの欄（画面の広いほう）に並べる ----------
  // ★2026-12-15 v2　社長「お知らせはいらないので、作ったものを見やすく配置して」
  //   右の「アプリ」の欄は幅が狭く、金額や部品番号が折り返していた。
  //   お知らせを消した広い左側に #hk-board という箱を1つだけ作り、
  //   4つの表をその中に並べる（幅が足りれば2列、狭ければ1列に自動で変わる）。
  //   並ぶ順はファイルの読み込み順に関わらず order で決める（この表は 3 番目）。
  var BOARD_ID = 'hk-board';
  var MY_ORDER = 3;

  function boardStyle() {
    if (document.getElementById('hk-board-style')) { return; }
    var s = document.createElement('style');
    s.id = 'hk-board-style';
    s.textContent = [
      '#' + BOARD_ID + '{display:grid;gap:12px;align-items:start;margin:0 0 16px;',
      '  grid-template-columns:repeat(auto-fit,minmax(340px,1fr));}',
      '#' + BOARD_ID + ' > div{margin:0;}'
    ].join('');
    document.head.appendChild(s);
  }

  // 広いほうの欄（お知らせがあった側）。見つからなければコンテンツスペース、
  // それも無ければ右の「アプリ」の欄。どこに入っても1列で出るので崩れない。
  function wideColumn() {
    var hit = document.querySelector('.ocean-portal-bodyleft') ||
              document.querySelector('[class*="portal-bodyleft"]') ||
              document.querySelector('[class*="bodyleft"]');
    if (hit) { return hit; }
    try {
      var sp = kintone.portal.getContentSpaceElement();
      if (sp) { return sp; }
    } catch (e) { /* ポータル以外では使えない */ }
    return document.querySelector('.ocean-portal-bodyright') ||
           document.querySelector('[class*="portal-bodyright"]') ||
           document.querySelector('[class*="bodyright"]');
  }

  function board() {
    var b = document.getElementById(BOARD_ID);
    if (b) { return b; }
    var host = wideColumn();
    if (!host) { return null; }
    boardStyle();
    b = document.createElement('div');
    b.id = BOARD_ID;
    host.insertBefore(b, host.firstChild);
    return b;
  }

  function placeBox(box) {
    box.style.order = MY_ORDER;
    var tries = 0;
    (function tick() {
      var b = board();
      if (b) { b.appendChild(box); return; }
      tries += 1;
      if (tries > 25) {                       // 5秒さがして見つからなければ
        try {
          var sp = kintone.portal.getContentSpaceElement();
          if (sp) { box.style.maxWidth = '760px'; sp.appendChild(box); }
        } catch (e) { /* 何もしない */ }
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
    box.textContent = '不良品報告を読んでいます…';
    placeBox(box);
    load(box);
    return event;
  });

})();
