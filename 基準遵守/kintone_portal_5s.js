// ================================================================
// 橋本工業　ポータル：5S巡回チェックの状況 v5
// 置き場所：kintone システム管理 →「JavaScript / CSSでカスタマイズ」
//           （アプリではなく、ポータル用のカスタマイズに入れる）
//           kintone_portal_kigen.js の下に、もう1つ足す形。
// 中身：App75「5S巡回チェック」の未完了を読んで、
//       ①期限の信号（期限切れ／今週まで／来週以降／再発）
//       ②部署ごとの残り（濃い色＝期限切れ）
//       を、期限管理の表の下に出す。押すと絞り込んだ一覧が開く。
// ★まとめる欄：5Sは個人ではなく部署で持つ、という社長の判断（2026-12-15）。
//   「担当部署」（ユーザー選択。プロセス管理の作業者に渡すためユーザー選択にする）
//   があればそれで、無ければ今ある「部門・エリア」（コードはドロップダウン／
//   中身はプレス・組立などの部署名）でまとめる。
//   どちらも空のときだけ「記入者」で代用する。
//   ユーザー選択は画面にアカウント名（プレス など）を出し、絞り込みには
//   ログイン名（press など）を使う。この2つは別物なので取り違えないこと。
// 2026-12-15 作成
// 2026-12-15 v5：社長「お知らせはいらないので、作ったものを見やすく配置して」
//   → 右の「アプリ」の欄（幅が狭い）から、お知らせがあった広い欄へ移した。
//      4つの表は #hk-board という箱に入れて、幅が足りれば2列に並ぶ。
// ================================================================
(function() {
  'use strict';

  var APP_ID = 75;
  var DONE_STATE = '完了';                 // これ以外（指摘・処理中）が未完了
  var BOX_ID = 'hk-5s-panel';
  var MAX_BUSHO = 10;

  var FLD_DUE   = '対応期限';
  var FLD_KAISU = 'ラジオボタン';           // 指摘回数（初回／2回以上）
  var FLD_KINYU = 'ルックアップ';           // 記入者（社員マスタのルックアップ・予備）
  // 部署の欄。上から順に見て、1件でも値が入っているものを使う。
  //   担当部署     ＝コードを手で直した場合
  //   ユーザー選択 ＝2026-12-15に足した欄の既定コード（画面上の名前は「担当者」）
  //   ドロップダウン＝もとの「部門・エリア」（2026-12-15に削除済み。念のため残す）
  var CAND_BUSHO = ['担当部署', 'ユーザー選択', 'ドロップダウン'];

  var COL_OVER = '#dc3c3d';   // 期限切れ（赤）
  var COL_WEEK = '#d28e05';   // 今週まで（黄）
  var COL_LATE = '#257de0';   // 来週以降（青）
  var COL_SAI  = '#8e44ad';   // 再発（紫）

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
  function jp(s) {               // 2026-12-15 → 12月15日
    var p = String(s).split('-');
    return Number(p[1]) + '月' + Number(p[2]) + '日';
  }

  function openList(query) {
    window.location.href = '/k/' + APP_ID + '/?query=' + encodeURIComponent(query);
  }

  // ---------- まとめる欄を決める ----------
  // 部署の欄に1件でも値が入っていれば部署で、どちらも空なら記入者で代用する。
  function valueOf(cell) {
    if (!cell) { return ''; }
    var v = cell.value;
    if (!v) { return ''; }
    if (Object.prototype.toString.call(v) === '[object Array]') {
      if (!v.length) { return ''; }
      return v[0].name || v[0].code || '';
    }
    return String(v);
  }
  // 絞り込みに使う方の値。ユーザー選択はログイン名（code）で引く。
  function qvalueOf(cell) {
    if (!cell) { return ''; }
    var v = cell.value;
    if (!v) { return ''; }
    if (Object.prototype.toString.call(v) === '[object Array]') {
      if (!v.length) { return ''; }
      return v[0].code || v[0].name || '';
    }
    return String(v);
  }
  function bushoField(recs) {
    for (var c = 0; c < CAND_BUSHO.length; c++) {
      var code = CAND_BUSHO[c];
      for (var i = 0; i < recs.length; i++) {
        if (recs[i][code] && valueOf(recs[i][code])) {
          return { code: code, label: '部署', kara: true };
        }
      }
    }
    return { code: FLD_KINYU, label: '記入者', kara: false };
  }

  // ---------- 見た目（期限管理の表と同じ形） ----------
  function addStyle() {
    if (document.getElementById('hk-5s-style')) { return; }
    var s = document.createElement('style');
    s.id = 'hk-5s-style';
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
    var PF = bushoField(recs);

    var over = [], week = [], late = [], none = [], sai = [];
    var byBusho = {};

    recs.forEach(function(r) {
      var due = (r[FLD_DUE] && r[FLD_DUE].value) || '';
      var kind;
      if (!due)            { kind = 'none'; none.push(r); }
      else if (due < tStr) { kind = 'over'; over.push(r); }
      else if (due <= fStr){ kind = 'week'; week.push(r); }
      else                 { kind = 'late'; late.push(r); }

      if (r[FLD_KAISU] && r[FLD_KAISU].value === '2回以上') { sai.push(r); }

      var who = valueOf(r[PF.code]) || '（' + PF.label + 'なし）';
      if (!byBusho[who]) {
        // q＝絞り込みに使う値。画面に出す名前とは別のことがある（ユーザー選択）。
        byBusho[who] = { all: 0, over: 0, week: 0, q: qvalueOf(r[PF.code]) };
      }
      byBusho[who].all += 1;
      if (kind === 'over') { byBusho[who].over += 1; }
      if (kind === 'week') { byBusho[who].week += 1; }
    });

    var openQ = 'ステータス not in ("' + DONE_STATE + '")';

    box.innerHTML = '';

    var head = document.createElement('div');
    head.className = 'hk-ttl';
    head.appendChild(document.createTextNode('5S巡回の残り'));
    var sub = document.createElement('span');
    sub.className = 'hk-sub';
    sub.textContent = jp(tStr) + ' 時点　／　未完了 ' + recs.length + ' 件';
    head.appendChild(sub);
    box.appendChild(head);

    var tiles = document.createElement('div');
    tiles.className = 'hk-tiles';
    tiles.appendChild(tile('期限切れ', over.length, COL_OVER,
      openQ + ' and ' + FLD_DUE + ' < "' + tStr + '" order by ' + FLD_DUE + ' asc'));
    tiles.appendChild(tile('今週まで', week.length, COL_WEEK,
      openQ + ' and ' + FLD_DUE + ' >= "' + tStr + '" and ' + FLD_DUE + ' <= "' + fStr + '" order by ' + FLD_DUE + ' asc'));
    tiles.appendChild(tile('来週以降', late.length, COL_LATE,
      openQ + ' and ' + FLD_DUE + ' > "' + fStr + '" order by ' + FLD_DUE + ' asc'));
    tiles.appendChild(tile('2回以上', sai.length, COL_SAI,
      openQ + ' and ' + FLD_KAISU + ' in ("2回以上") order by ' + FLD_DUE + ' asc'));
    box.appendChild(tiles);

    var names = Object.keys(byBusho).sort(function(a, b) {
      if (byBusho[b].over !== byBusho[a].over) { return byBusho[b].over - byBusho[a].over; }
      return byBusho[b].all - byBusho[a].all;
    });

    var lead = document.createElement('p');
    lead.className = 'hk-lead';
    lead.textContent = names.length
      ? PF.label + 'ごとの残り（赤＝期限切れ、黄＝今週まで）'
      : '片付いています。未完了はありません。';
    box.appendChild(lead);

    var maxAll = 0;
    names.forEach(function(n) { if (byBusho[n].all > maxAll) { maxAll = byBusho[n].all; } });

    names.slice(0, MAX_BUSHO).forEach(function(n) {
      var v = byBusho[n];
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
        var q = (n.charAt(0) === '（')
          ? openQ + ' and ' + PF.code + (PF.kara ? ' in ("")' : ' = ""') + ' order by ' + FLD_DUE + ' asc'
          : openQ + ' and ' + PF.code + ' in ("' + v.q + '") order by ' + FLD_DUE + ' asc';
        openList(q);
      };
      box.appendChild(row);
    });

    var note = document.createElement('p');
    note.className = 'hk-note';
    var txt = '棒や数字を押すと、その中身だけを絞り込んだ一覧が開きます。'
            + '　※「2回以上」は再発した指摘で、左の3つにも入っています。';
    if (names.length > MAX_BUSHO) { txt += '（多い順に' + MAX_BUSHO + 'つまで）'; }
    if (none.length) { txt += '　※ 対応期限が入っていないものが ' + none.length + ' 件あります。'; }
    if (PF.label === '記入者') { txt += '　※ 部署の欄に値が入ると、記入者ではなく部署でまとめます。'; }
    note.appendChild(document.createTextNode(txt + '　'));
    var all = document.createElement('span');
    all.className = 'hk-all';
    all.textContent = '未完了をすべて見る';
    all.onclick = function() {
      openList(openQ + ' order by ' + FLD_DUE + ' asc');
    };
    note.appendChild(all);
    box.appendChild(note);
  }

  function load(box) {
    // ★欄（fields）を指定しない＝担当者を足す前でも後でも、そのまま動く
    var q = 'ステータス not in ("' + DONE_STATE + '") order by ' + FLD_DUE + ' asc limit 500';
    kintone.api(kintone.api.url('/k/v1/records', true), 'GET', {
      app: APP_ID,
      query: q
    }).then(function(resp) {
      draw(box, resp.records);
    }, function(err) {
      box.textContent = '5S巡回チェックを読めませんでした（' +
        ((err && err.message) ? err.message : '権限か通信をご確認ください') + '）。';
      box.style.color = '#888';
    });
  }

  // ---------- 置き場所：お知らせの欄（画面の広いほう）に並べる ----------
  // ★2026-12-15 v2　社長「お知らせはいらないので、作ったものを見やすく配置して」
  //   右の「アプリ」の欄は幅が狭く、金額や部品番号が折り返していた。
  //   お知らせを消した広い左側に #hk-board という箱を1つだけ作り、
  //   4つの表をその中に並べる（幅が足りれば2列、狭ければ1列に自動で変わる）。
  //   並ぶ順はファイルの読み込み順に関わらず order で決める（この表は 2 番目）。
  var BOARD_ID = 'hk-board';
  var MY_ORDER = 2;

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
    box.textContent = '5S巡回チェックを読んでいます…';
    placeBox(box);
    load(box);
    return event;
  });

})();
