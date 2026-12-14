// ================================================================
// 橋本工業　ポータル：期限管理アプリの状況 v1
// 置き場所：kintone システム管理 →「JavaScript / CSSでカスタマイズ」
//           （アプリではなく、ポータル用のカスタマイズに入れる）
// 中身：App77「期限管理アプリ」の未完了を読んで、
//       ①期限の信号（期限切れ／今週まで／来週以降／確認待ち）
//       ②担当者ごとの残り（濃い色＝期限切れ）
//       を、お知らせの下に出す。押すと絞り込んだ一覧が開く。
// 2026-12-15 作成
// 2026-12-15 v2：お知らせの上ではなく、右の「アプリ」の欄の上へ置くようにした
//               （社長「アプリのエリアの幅くらいに。お知らせの上には来ないように」）
// ================================================================
(function() {
  'use strict';

  var APP_ID = 77;
  var OPEN_STATES = ['未対応', '対応中'];      // まだ手が付いていない／対応中
  var WAIT_STATE  = '報告済み';                // 作業者は終わって、依頼者の確認待ち
  var BOX_ID = 'hk-kigen-panel';
  var MAX_PERSON = 10;                          // 担当者の棒は多い順に10人まで

  var COL_OVER = '#dc3c3d';   // 期限切れ（赤）
  var COL_WEEK = '#d28e05';   // 今週まで（黄）
  var COL_LATE = '#257de0';   // 来週以降（青）
  var COL_WAIT = '#888780';   // 確認待ち（灰）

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
  // 今週の金曜日（土日は休みなので、週の終わりは金曜）
  function thisFriday(t) {
    var to = 5 - t.getDay();      // 0=日 … 6=土
    if (to < 0) { to += 7; }      // 土曜日なら次の金曜
    var f = new Date(t);
    f.setDate(t.getDate() + to);
    return f;
  }
  function jp(s) {               // 2026-12-18 → 12月18日
    var p = String(s).split('-');
    return Number(p[1]) + '月' + Number(p[2]) + '日';
  }

  // ---------- 一覧を絞り込んで開く ----------
  function openList(query) {
    window.location.href = '/k/' + APP_ID + '/?query=' + encodeURIComponent(query);
  }
  function quoteList(arr) {
    return '("' + arr.join('","') + '")';
  }

  // ---------- 見た目 ----------
  function addStyle() {
    if (document.getElementById('hk-kigen-style')) { return; }
    var s = document.createElement('style');
    s.id = 'hk-kigen-style';
    s.textContent = [
      '#' + BOX_ID + '{background:#fff;border:1px solid #e3e7e8;border-radius:8px;',
      '  padding:12px 14px 14px;margin:0 0 12px;font-family:"メイリオ","Meiryo",sans-serif;color:#3f3f3f;}',
      '#' + BOX_ID + ' *{box-sizing:border-box;}',
      '#' + BOX_ID + ' .hk-ttl{font-size:15px;font-weight:bold;color:#3f3f3f;}',
      '#' + BOX_ID + ' .hk-sub{font-size:12px;color:#888;margin-left:8px;font-weight:normal;}',
      '#' + BOX_ID + ' .hk-tiles{display:flex;gap:10px;margin:12px 0 16px;flex-wrap:wrap;}',
      '#' + BOX_ID + ' .hk-tile{flex:1 1 120px;min-width:110px;background:#f5f7f8;border-radius:6px;',
      '  padding:10px 12px;cursor:pointer;border:1px solid transparent;}',
      '#' + BOX_ID + ' .hk-tile:hover{border-color:#c6cdd1;}',
      '#' + BOX_ID + ' .hk-tile .lb{font-size:12px;color:#777;display:block;margin-bottom:2px;}',
      '#' + BOX_ID + ' .hk-tile .nb{font-size:22px;font-weight:bold;}',
      '#' + BOX_ID + ' .hk-lead{font-size:12px;color:#777;margin:0 0 8px;}',
      '#' + BOX_ID + ' .hk-row{display:flex;align-items:center;gap:10px;margin-bottom:6px;cursor:pointer;}',
      '#' + BOX_ID + ' .hk-row:hover .hk-nm{text-decoration:underline;}',
      '#' + BOX_ID + ' .hk-nm{width:96px;font-size:13px;color:#3f3f3f;flex:none;',
      '  white-space:nowrap;overflow:hidden;text-overflow:ellipsis;}',
      '#' + BOX_ID + ' .hk-bar{flex:1 1 auto;height:16px;background:#eef1f2;border-radius:3px;',
      '  overflow:hidden;display:flex;}',
      '#' + BOX_ID + ' .hk-bar span{display:block;height:100%;}',
      '#' + BOX_ID + ' .hk-ct{width:28px;text-align:right;font-size:13px;font-weight:bold;color:#3f3f3f;flex:none;}',
      '#' + BOX_ID + ' .hk-note{font-size:11px;color:#999;margin:10px 0 0;}',
      '#' + BOX_ID + ' .hk-all{font-size:12px;color:#3498db;cursor:pointer;}',
      '#' + BOX_ID + ' .hk-all:hover{text-decoration:underline;}'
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
    nb.textContent = count + ' 件';
    d.appendChild(lb);
    d.appendChild(nb);
    d.onclick = function() { openList(query); };
    return d;
  }

  // ---------- 本体 ----------
  function draw(box, recs) {
    var t = today0();
    var tStr = ymd(t);
    var fStr = ymd(thisFriday(t));

    var over = [], week = [], late = [], none = [], wait = [];
    var byPerson = {};

    recs.forEach(function(r) {
      var st = r['ステータス'].value;
      if (st === WAIT_STATE) { wait.push(r); return; }

      var due = r['対応期限'].value;
      var kind;
      if (!due)            { kind = 'none'; none.push(r); }
      else if (due < tStr) { kind = 'over'; over.push(r); }
      else if (due <= fStr){ kind = 'week'; week.push(r); }
      else                 { kind = 'late'; late.push(r); }

      var who = (r['担当者'].value || '（担当者なし）');
      if (!byPerson[who]) { byPerson[who] = { all: 0, over: 0, week: 0 }; }
      byPerson[who].all += 1;
      if (kind === 'over') { byPerson[who].over += 1; }
      if (kind === 'week') { byPerson[who].week += 1; }
    });

    var openQ = 'ステータス in ' + quoteList(OPEN_STATES);

    box.innerHTML = '';

    var head = document.createElement('div');
    head.className = 'hk-ttl';
    head.appendChild(document.createTextNode('指示・依頼の残り'));
    var sub = document.createElement('span');
    sub.className = 'hk-sub';
    sub.textContent = jp(tStr) + ' 時点　／　未完了 ' + (recs.length) + ' 件';
    head.appendChild(sub);
    box.appendChild(head);

    var tiles = document.createElement('div');
    tiles.className = 'hk-tiles';
    tiles.appendChild(tile('期限切れ', over.length, COL_OVER,
      openQ + ' and 対応期限 < "' + tStr + '" order by 対応期限 asc'));
    tiles.appendChild(tile('今週まで', week.length, COL_WEEK,
      openQ + ' and 対応期限 >= "' + tStr + '" and 対応期限 <= "' + fStr + '" order by 対応期限 asc'));
    tiles.appendChild(tile('来週以降', late.length, COL_LATE,
      openQ + ' and 対応期限 > "' + fStr + '" order by 対応期限 asc'));
    tiles.appendChild(tile('確認待ち', wait.length, COL_WAIT,
      'ステータス in ("' + WAIT_STATE + '") order by 対応期限 asc'));
    box.appendChild(tiles);

    var names = Object.keys(byPerson).sort(function(a, b) {
      if (byPerson[b].over !== byPerson[a].over) { return byPerson[b].over - byPerson[a].over; }
      return byPerson[b].all - byPerson[a].all;
    });

    var lead = document.createElement('p');
    lead.className = 'hk-lead';
    lead.textContent = names.length
      ? '担当者ごとの残り（赤＝期限切れ、黄＝今週まで）'
      : '手が空いています。未完了はありません。';
    box.appendChild(lead);

    var maxAll = 0;
    names.forEach(function(n) { if (byPerson[n].all > maxAll) { maxAll = byPerson[n].all; } });

    names.slice(0, MAX_PERSON).forEach(function(n) {
      var v = byPerson[n];
      var row = document.createElement('div');
      row.className = 'hk-row';

      var nm = document.createElement('div');
      nm.className = 'hk-nm';
      nm.textContent = n;
      nm.title = n;

      var bar = document.createElement('div');
      bar.className = 'hk-bar';
      var full = maxAll ? (v.all / maxAll) * 100 : 0;
      [[v.over, COL_OVER], [v.week, COL_WEEK], [v.all - v.over - v.week, COL_LATE]]
        .forEach(function(p) {
          if (p[0] <= 0) { return; }
          var seg = document.createElement('span');
          seg.style.width = (full * (p[0] / v.all)) + '%';
          seg.style.background = p[1];
          seg.style.borderRight = '2px solid #fff';
          bar.appendChild(seg);
        });

      var ct = document.createElement('div');
      ct.className = 'hk-ct';
      ct.textContent = v.all;

      row.appendChild(nm);
      row.appendChild(bar);
      row.appendChild(ct);
      row.onclick = function() {
        var q = (n === '（担当者なし）')
          ? openQ + ' and 担当者 = "" order by 対応期限 asc'
          : openQ + ' and 担当者 in ("' + n + '") order by 対応期限 asc';
        openList(q);
      };
      box.appendChild(row);
    });

    var note = document.createElement('p');
    note.className = 'hk-note';
    var txt = '棒や数字を押すと、その中身だけを絞り込んだ一覧が開きます。';
    if (names.length > MAX_PERSON) { txt += '（多い順に' + MAX_PERSON + '人まで）'; }
    if (none.length) { txt += '　※ 対応期限が入っていないものが ' + none.length + ' 件あります。'; }
    note.appendChild(document.createTextNode(txt + '　'));
    var all = document.createElement('span');
    all.className = 'hk-all';
    all.textContent = '未完了をすべて見る';
    all.onclick = function() {
      openList('ステータス in ' + quoteList(OPEN_STATES.concat([WAIT_STATE])) + ' order by 対応期限 asc');
    };
    note.appendChild(all);
    box.appendChild(note);
  }

  function load(box) {
    var q = 'ステータス in ' + quoteList(OPEN_STATES.concat([WAIT_STATE])) +
            ' order by 対応期限 asc limit 500';
    kintone.api(kintone.api.url('/k/v1/records', true), 'GET', {
      app: APP_ID,
      query: q,
      fields: ['レコード番号', 'ステータス', '対応期限', '担当者', '種別', '件名']
    }).then(function(resp) {
      draw(box, resp.records);
    }, function(err) {
      box.textContent = '期限管理アプリを読めませんでした（' +
        ((err && err.message) ? err.message : '権限か通信をご確認ください') + '）。';
      box.style.color = '#888';
    });
  }

  // ---------- 置き場所を探す ----------
  // 右側の「アプリ」が並んでいる列を見つけて、その先頭へ入れる。
  // こうすると幅がアプリの欄と同じになり、お知らせの上に出ない。
  function rightColumn() {
    var hit = document.querySelector('.ocean-portal-bodyright') ||
              document.querySelector('[class*="portal-bodyright"]') ||
              document.querySelector('[class*="bodyright"]');
    if (hit) { return hit; }

    // クラス名が変わっていたときの備え：「アプリ」の見出しから上へたどる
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
          return up;            // up＝右の列、p＝左右を並べている箱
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
        col.insertBefore(box, col.firstChild);
        return;
      }
      tries += 1;
      if (tries > 25) {                       // 5秒さがして見つからなければ
        var sp = kintone.portal.getContentSpaceElement();
        if (sp) {
          box.style.maxWidth = '760px';       // せめて幅だけはアプリの欄に合わせる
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
    box.textContent = '期限管理アプリを読んでいます…';
    placeBox(box);
    load(box);
    return event;
  });

})();
