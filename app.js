(() => {
  'use strict';
  const themes = window.PAIR_MASTER;
  if (!Array.isArray(themes) || themes.length !== 30) throw new Error('テーママスターを読み込めません。');
  const $ = id => document.getElementById(id);
  const sections = [
    ['表紙', 'テーマに沿った短いサブタイトル、読者に寄り添う導入', 'サブタイトル・下部説明文'],
    ['読者に出やすいサイン・悩み', 'テーマに関連するサインを6項目、下部まとめ', 'サイン1〜6・下部まとめ'],
    ['一般的な情報', '一般向けの説明を5項目、下部まとめ', '説明1〜5・下部まとめ'],
    ['医療機関への受診目安', '相談を検討する目安を具体的に。危険な症状では受診を優先', '注意項目1〜6・下部注意文'],
    ['よくある誤解', '誤解を5項目、責めずに解きほぐす下部まとめ', '誤解1〜5・下部まとめ'],
    ['考えられる要因', '考えられる要因を5項目。断定せず、複数要因の可能性を示す', '要因1〜5・下部まとめ'],
    ['セルフケア', '無理のないセルフケアを5項目、下部まとめ', 'セルフケア1〜5・下部まとめ'],
    ['食事・生活習慣', 'おすすめ5項目、控えたい5項目、下部まとめ', 'おすすめ1〜5・控えたい1〜5・下部まとめ'],
    ['まとめ', '導入文、要点5項目、結論カード、下部まとめ', '導入文・ポイント1〜5・結論カード・下部まとめ'],
    ['うえむら整体院の紹介・相談導線', '院紹介キャッチ、説明文、院情報、相談導線、無料体験案内', '院紹介キャッチ・説明文・院情報カード・相談導線・無料体験案内']
  ];
  const prohibited = '医療上の断定や診断、治癒保証（「必ず治る」「完治する」等）、受診を遅らせる表現を使わない。医学的事実を創作しない。強い症状・危険な兆候では医療機関への相談を優先する。セルフケアを治療の代替として勧めない。';
  const design = '既存の固定テンプレートを使用する前提。全10枚、01→10の順序を維持。1080×1350px、1ページ1枚の縦型画像。白ベース、淡い生成り、やさしい緑、広い余白。各ページで番号、タイトル、本文、予約済みイラスト領域、下部ボックス、フッターの位置とデザインを変えない。テーマごとのレイアウト変更、独自装飾の追加、文字領域へのイラスト配置をしない。08の右側イラスト枠を維持。10ページ目の人物枠は既存の院長イラストのみを使い、新しい人物画像を生成・追加しない。文章が収まらない場合は短く書き直し、文字を極端に小さくしない。';
  const STATUS_KEY = 'uemura-instagram-support-status-v1';
  const CLINIC_THEME_KEY = 'uemura-instagram-support-clinic-theme-v1';
  const esc = s => String(s).replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
  let selected = 0;
  let completion = Object.fromEntries(themes.map(theme => [theme.pair_id, {textbook:false, acupoint:false}]));
  try {
    const saved = JSON.parse(localStorage.getItem(STATUS_KEY) || '{}');
    completion = Object.fromEntries(themes.map(theme => {
      const value = saved[theme.pair_id] || {};
      return [theme.pair_id, {textbook:value.textbook === true, acupoint:value.acupoint === true}];
    }));
  } catch (_) {}
  try { $('clinicTheme').value = localStorage.getItem(CLINIC_THEME_KEY) || ''; } catch (_) {}
  function textbookPrompt(theme, index) {
    const body = sections.map((item, i) => `${String(i + 1).padStart(2, '0')}｜${item[0]}\n役割：${item[1]}\n既存テンプレートの入力項目：${item[2]}`).join('\n\n');
    return `うえむら整体院のInstagram「ミニ教科書」投稿を、次のテーマで制作してください。\n\n【テーマ情報】\nテーマ番号：${String(index + 1).padStart(2, '0')}（Theme${String(index + 1).padStart(2, '0')}）\nタイトル：${theme.theme}\n症状ラベル：${theme.symptom_label}\n対応するツボ：${theme.acupoint}\n施設名は必ず「うえむら整体院」と表記してください。\n\n【依頼する成果物】\n1. 01〜10の各ページについて、画像に配置する完成原稿（タイトル・本文・短い補足）を作成。画像は10枚で、ページごとに分けてください。\n2. 各ページの画像生成用指示を作成。文字は日本語を正確にそのまま描画する指定を含め、文字化けや追加の文字を防いでください。\n3. 投稿キャプションを作成。\n4. ハッシュタグをちょうど5個作成。\n5. 最後に10ページ分の内容、キャプション、ハッシュタグを一覧で提示。\n\n【ページ構成（順番・役割を固定）】\n${body}\n\n【デザイン・画像ルール】\n${design}\n\n【医学的表現ルール】\n${prohibited}\n\n【文章ルール】\n読者を不安にさせず、やさしく自然な日本語で簡潔に書く。症状から病名を決めつけない。表紙以外でタイトル全文を繰り返さない。確実な根拠がない数値や医学情報を追加しない。出力後、10枚・ページ順・施設名・ハッシュタグ5個・禁止表現を自分で確認してから提示してください。`;
  }
  function reelPrompt(theme, mode) {
    const clinic = mode === 'clinic';
    return clinic
      ? `うえむら整体院のInstagram院紹介・施術風景リール用の投稿文を作成してください。\n\n投稿テーマ：${theme.theme || '（テーマ未入力）'}\n\nCanvaで動画を制作する運用です。動画の編集や解析の提案は不要です。入力したテーマをもとに、自然なキャプションとハッシュタグをちょうど5個作ってください。施設名は「うえむら整体院」と表記し、医療上の断定・診断・治癒保証は避けてください。院内情報など不明な事実は創作せず、確認が必要な箇所として示してください。`
      : `うえむら整体院のInstagram症状別ツボリール用の投稿文を作成してください。\n\nテーマ：${theme.theme}\n症状ラベル：${theme.symptom_label}\n対応するツボ：${theme.acupoint}\n\nCanvaで動画を制作する運用です。動画の編集や解析の提案は不要です。ツボの場所を誤解なく伝える短いテロップ案（冒頭の引き、場所、押し方、注意、締め）、自然なキャプション、ハッシュタグをちょうど5個作ってください。ツボの位置や効能を断定・誇張せず、治癒保証をしないでください。症状が強い場合や悪化する場合は医療機関への相談を優先する表現にしてください。施設名は「うえむら整体院」と表記してください。`;
  }
  function renderList(filter = '') {
    const query = filter.trim().toLocaleLowerCase();
    const completeCount = themes.filter(theme => completion[theme.pair_id].textbook && completion[theme.pair_id].acupoint).length;
    $('completedCount').textContent = `${completeCount}/30`;
    $('themeList').innerHTML = themes.map((theme, i) => ({theme, i})).filter(({theme, i}) => !query || `${String(i + 1).padStart(2, '0')} ${theme.theme} ${theme.symptom_label} ${theme.acupoint}`.toLocaleLowerCase().includes(query)).map(({theme, i}) => {
      const state = completion[theme.pair_id], done = Number(state.textbook) + Number(state.acupoint);
      const tone = done === 2 ? 'both-done' : done === 1 ? 'one-done' : 'none-done';
      return `<article class="theme-card ${tone}${i === selected ? ' selected' : ''}"><button class="theme-select" type="button" data-index="${i}" aria-current="${i === selected ? 'true' : 'false'}"><span class="theme-number">${String(i + 1).padStart(2, '0')}</span><span class="theme-title">${esc(theme.theme)}</span></button><div class="completion-controls"><label><input type="checkbox" data-complete="textbook" data-pair="${theme.pair_id}" ${state.textbook ? 'checked' : ''}><span aria-hidden="true">${state.textbook ? '✓' : '□'}</span> ミニ教科書 <small>${state.textbook ? '済' : '未'}</small></label><label><input type="checkbox" data-complete="acupoint" data-pair="${theme.pair_id}" ${state.acupoint ? 'checked' : ''}><span aria-hidden="true">${state.acupoint ? '✓' : '□'}</span> ツボリール <small>${state.acupoint ? '済' : '未'}</small></label></div></article>`;
    }).join('');
    $('themeList').querySelectorAll('.theme-select').forEach(button => button.addEventListener('click', () => { selected = Number(button.dataset.index); renderList($('themeSearch').value); renderSelection(); }));
    $('themeList').querySelectorAll('[data-complete]').forEach(input => input.addEventListener('change', () => {
      completion[input.dataset.pair][input.dataset.complete] = input.checked;
      try { localStorage.setItem(STATUS_KEY, JSON.stringify(completion)); } catch (_) {}
      renderList($('themeSearch').value);
    }));
  }
  function renderSelection() {
    const theme = themes[selected], number = String(selected + 1).padStart(2, '0');
    $('selectedNumber').textContent = `THEME ${number} · 投稿番号 ${number}`;
    $('selectedTitle').textContent = theme.theme;
    $('symptomTag').textContent = `症状：${theme.symptom_label}`;
    $('pointTag').textContent = `対応するツボ：${theme.acupoint}`;
    $('textbookPrompt').value = textbookPrompt(theme, selected);
    updateReelPrompt();
  }
  let mode = 'textbook';
  function updateReelPrompt() {
    const clinic = mode === 'clinic';
    $('appLayout').classList.toggle('clinic-mode', clinic);
    $('reelEyebrow').textContent = clinic ? 'CANVA CLINIC REEL' : 'CANVA ACUPOINT REEL';
    $('reelHeading').textContent = clinic ? '院紹介・施術風景リール' : '症状別ツボリール';
    $('reelHelp').textContent = clinic ? 'テーマを自由に入力してください。動画はCanvaで制作し、投稿文とハッシュタグはChatGPTで作成します。' : '対応するツボ情報を確認してから、動画はCanvaで制作してください。投稿文とハッシュタグはChatGPTで作成します。';
    $('selectedCard').hidden = clinic;
    $('clinicThemeField').hidden = !clinic;
    $('reelInfo').hidden = clinic;
    if (!clinic) {
      $('reelTheme').textContent = themes[selected].theme;
      $('reelPoint').textContent = themes[selected].acupoint;
    }
    $('reelPointRow').hidden = clinic;
    $('reelPrompt').value = reelPrompt(clinic ? {theme:$('clinicTheme').value.trim()} : themes[selected], mode);
  }
  function selectMode(next) {
    mode = next;
    document.querySelectorAll('.tab').forEach(button => { const active = button.dataset.mode === mode; button.classList.toggle('active', active); button.setAttribute('aria-selected', String(active)); });
    $('textbookPanel').hidden = mode !== 'textbook';
    $('reelPanel').hidden = mode === 'textbook';
    updateReelPrompt();
  }
  async function copy(text, statusId) {
    const status = $(statusId);
    try { await navigator.clipboard.writeText(text); status.textContent = 'コピーしました。'; }
    catch (_) { status.textContent = '自動コピーできませんでした。文章を選択してコピーしてください。'; const area = statusId === 'copyStatus' ? $('textbookPrompt') : $('reelPrompt'); area.focus(); area.select(); }
  }
  $('themeSearch').addEventListener('input', event => renderList(event.target.value));
  $('clinicTheme').addEventListener('input', event => {
    try { localStorage.setItem(CLINIC_THEME_KEY, event.target.value); } catch (_) {}
    if (mode === 'clinic') updateReelPrompt();
  });
  document.querySelectorAll('.tab').forEach(button => button.addEventListener('click', () => selectMode(button.dataset.mode)));
  $('copyTextbook').addEventListener('click', () => copy($('textbookPrompt').value, 'copyStatus'));
  $('copyTextbookBottom').addEventListener('click', () => copy($('textbookPrompt').value, 'copyStatus'));
  $('copyReel').addEventListener('click', () => copy($('reelPrompt').value, 'reelCopyStatus'));
  renderList(); renderSelection();
})();
