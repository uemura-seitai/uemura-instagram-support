(() => {
  'use strict';
  const themes = window.PAIR_MASTER;
  if (!Array.isArray(themes) || themes.length !== 30) throw new Error('テーママスターを読み込めません。');
  const $ = id => document.getElementById(id);
  const sections = [
    ['テーマタイトル', 'テーマタイトルと、内容が自然に伝わる短いサブタイトル・導入文', 'サブタイトル・下部説明文'],
    ['こんなサイン、ありませんか？', 'テーマに関連する具体的なサインを6項目、下部まとめ', 'サイン1〜6・下部まとめ'],
    ['一般的に知られていること', '症状ラベルに沿った一般向けの説明を5項目、下部まとめ', '説明1〜5・下部まとめ'],
    ['こんな時は受診を優先', '緊急性の高い症状とテーマに関連する受診目安を具体的に', '注意項目1〜6・下部注意文'],
    ['よくある誤解', '誤解を5項目、責めずに解きほぐす下部まとめ', '誤解1〜5・下部まとめ'],
    ['考えられる要因', '考えられる要因を5項目。断定せず、複数要因の可能性を示す', '要因1〜5・下部まとめ'],
    ['無理のないセルフケア', 'テーマに合うセルフケアを5項目、下部まとめ', 'セルフケア1〜5・下部まとめ'],
    ['食事・生活習慣の見直し', 'テーマに沿った工夫5項目、控えたい習慣5項目、下部まとめ', 'おすすめ1〜5・控えたい1〜5・下部まとめ'],
    ['まとめ', '導入文、要点5項目、結論カード、下部まとめ', '導入文・ポイント1〜5・結論カード・下部まとめ'],
    ['うえむら整体院にご相談ください', '院紹介キャッチ、説明文、院情報、相談導線、無料体験案内', '院紹介キャッチ・説明文・院情報カード・相談導線・無料体験案内']
  ];
  const prohibited = '医療上の断定や診断、治癒保証（「必ず治る」「完治する」等）、受診を遅らせる表現を使わない。医学的事実を創作しない。強い症状・危険な兆候では医療機関への相談を優先する。セルフケアを治療の代替として勧めない。';
  const design = '既存の固定テンプレートを使用する前提。全10枚、01→10の順序を維持。1080×1350px、1ページ1枚の縦型画像。白ベース、淡い生成り、やさしい緑、広い余白。各ページで番号、タイトル、本文、予約済みイラスト領域、下部ボックス、フッターの位置とデザインを変えない。テーマごとのレイアウト変更、独自装飾の追加、文字領域へのイラスト配置をしない。08の右側イラスト枠を維持。10ページ目の人物枠は既存の院長イラストのみを使い、新しい人物画像を生成・追加しない。確定済み文章を変更せず、文字領域内で配置・改行を調整する。文字を極端に小さくしない。';
  const STATUS_KEY = 'uemura-instagram-support-status-v1';
  const CLINIC_THEME_KEY = 'uemura-instagram-support-clinic-theme-v1';
  const PROMPT_EDITS_KEY = 'uemura-instagram-support-textbook-prompt-edits-v1';
  const CONTENT_KEY = 'uemura-instagram-support-textbook-copy-v1';
  const COPY_START = '【確定掲載文章データ開始】';
  const COPY_END = '【確定掲載文章データ終了】';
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
  let promptOverrides = {};
  try {
    const saved = JSON.parse(localStorage.getItem(PROMPT_EDITS_KEY) || '{}');
    promptOverrides = Object.fromEntries(themes.flatMap(theme => typeof saved[theme.pair_id] === 'string' ? [[theme.pair_id, saved[theme.pair_id]]] : []));
  } catch (_) {}
  let textbookCopies = {};
  try {
    const saved = JSON.parse(localStorage.getItem(CONTENT_KEY) || '{}');
    if (saved && typeof saved === 'object' && !Array.isArray(saved)) textbookCopies = saved;
  } catch (_) {}
  let activeCopy = null;
  function cloneCopy(result) {
    return {pages: JSON.parse(JSON.stringify(result.pages)), edited:false};
  }
  function isValidCopy(value, generated) {
    return value && Array.isArray(value.pages) && value.pages.length === 10 && value.pages.every((page, i) => page && typeof page.title === 'string' && Array.isArray(page.fields) && page.fields.length === generated.pages[i].fields.length && page.fields.every((field, j) => field && field.label === generated.pages[i].fields[j].label && typeof field.value === 'string'));
  }
  function persistCopies() {
    try { localStorage.setItem(CONTENT_KEY, JSON.stringify(textbookCopies)); return true; }
    catch (_) { $('copyStatus').textContent = '掲載文章をこの端末に保存できませんでした。ストレージの空き容量を確認してください。'; return false; }
  }
  function generateCopy(theme, replace = false) {
    const result = window.miniTextbookCopyGenerator.create(theme.theme);
    if (!result.ok || result.pages.length !== 10) throw new Error(result.error || '10ページ分の文章を生成できませんでした。');
    const old = textbookCopies[theme.pair_id];
    if (!replace && isValidCopy(old, result)) {
      if (old.edited !== true && typeof window.miniTextbookCopyGenerator.normalizeGeneratedText === 'function') {
        const corrected = JSON.parse(JSON.stringify(old));
        let changed = false;
        corrected.pages.forEach(page => {
          const title = window.miniTextbookCopyGenerator.normalizeGeneratedText(page.title);
          if (title !== page.title) { page.title = title; changed = true; }
          page.fields.forEach(field => {
            const value = window.miniTextbookCopyGenerator.normalizeGeneratedText(field.value);
            if (value !== field.value) { field.value = value; changed = true; }
          });
        });
        if (changed) {
          textbookCopies[theme.pair_id] = corrected;
          if (!persistCopies()) textbookCopies[theme.pair_id] = old;
          else return corrected;
        }
      }
      return old;
    }
    const next = cloneCopy(result);
    if (old && typeof old.caption === 'string') next.caption = old.caption;
    if (old && typeof old.hashtags === 'string') next.hashtags = old.hashtags;
    textbookCopies[theme.pair_id] = next;
    if (!persistCopies()) {
      if (old) textbookCopies[theme.pair_id] = old; else delete textbookCopies[theme.pair_id];
      throw new Error('保存できなかったため、生成内容を反映しませんでした。');
    }
    return next;
  }
  function renderCopyEditor() {
    const root = $('textbookPages');
    if (!activeCopy) { root.innerHTML = ''; return; }
    root.innerHTML = activeCopy.pages.map((page, pageIndex) => `<details class="copy-page" ${pageIndex === 0 ? 'open' : ''}><summary><span>${String(pageIndex + 1).padStart(2, '0')}｜</span><span data-page-summary="${pageIndex}">${esc(page.title)}</span></summary><div class="copy-page-fields"><label class="copy-field">ページ見出し<input type="text" data-page-title="${pageIndex}" value="${esc(page.title)}"></label>${page.fields.map((field, fieldIndex) => `<label class="copy-field">${esc(field.label)}<textarea data-page-field="${pageIndex}" data-field-index="${fieldIndex}" rows="${field.value.length > 100 ? 5 : 3}">${esc(field.value)}</textarea></label>`).join('')}</div></details>`).join('');
  }
  function confirmedCopyBlock(theme, content) {
    const data = {pages:content.pages.map((page, i) => ({page:String(i + 1).padStart(2, '0'), title:page.title, fields:page.fields.map(field => ({label:field.label, text:field.value}))}))};
    return `${COPY_START}\npages内の掲載文章は確定済みです。各画像の該当ページへ一字一句そのまま配置し、言い換え、要約、追加、削除、順序変更、表記修正を禁止します。文字が収まらない場合も文章を変更せず、既存デザインの文字領域内で配置・改行を調整してください。確定掲載文章だけを使って投稿キャプションを新しく作成し、テーマに関連するハッシュタグをちょうど5個作成してください。タイトル全文を機械的に繰り返さないでください。\n${JSON.stringify(data, null, 2)}\n${COPY_END}`;
  }
  function mergeConfirmedCopy(prompt, theme, content) {
    const block = confirmedCopyBlock(theme, content), start = prompt.indexOf(COPY_START), end = prompt.indexOf(COPY_END);
    if (start >= 0 && end >= start) return `${prompt.slice(0, start)}${block}${prompt.slice(end + COPY_END.length)}`;
    return `${prompt.trimEnd()}\n\n${block}`;
  }
  function refreshLegacyPrompt(prompt, reference) {
    let refreshed = prompt;
    const oldImageRequest = '文章案や画像生成用指示文だけを返して終了しないでください。画像生成機能を実際に使い、完成した投稿用画像データをこの会話に出力してください。01〜10をそれぞれ独立した画像として、番号順に生成してください。10枚の一覧画像、コラージュ、1枚に複数ページを並べた画像にはしないでください。各画像の完成サイズは1080×1350pxです。';
    const newImageRequest = '確定原稿を新たに作成・再作成せず、画像生成機能を使って完成画像を01〜10の順に各1枚、独立画像として生成してください。10枚の一覧画像やコラージュは禁止です。完成サイズは各1080×1350pxです。生成前に確定原稿の医学的・安全上の問題を確認し、問題があれば生成を止めて該当箇所を示してください。承認済み見本画像が参照できなければ生成を止め、見本画像の添付を依頼してください。投稿画像にアプリ画面・タブ・ボタンなどのUIを描かないでください。';
    refreshed = refreshed.replace(oldImageRequest, newImageRequest);
    refreshed = refreshed.replace('【最優先：実際の投稿用画像を生成】', '【最優先：確定原稿を使って実画像を生成】');
    const outputHeader = '【依頼する成果物】', nextHeader = '【ページ構成（順番・役割を固定）】';
    const outputStart = refreshed.indexOf(outputHeader), outputEnd = refreshed.indexOf(nextHeader, outputStart);
    if (outputStart >= 0 && outputEnd > outputStart) {
      const canonicalOutput = `${outputHeader}\n投稿キャプション、ハッシュタグ5個、01〜10の完成画像10枚だけを成果物とします。`;
      refreshed = `${refreshed.slice(0, outputStart)}${canonicalOutput}\n\n${refreshed.slice(outputEnd)}`;
    }
    refreshed = refreshed.replace('この会話で承認済み見本画像を参照できるか、画像生成を始める前に確認してください。見本が添付・参照できない場合は、その事実を明記してから、この指示書に記載した固定デザイン仕様に従って制作してください。見本を確認したと偽らないでください。', '画像生成前に見本画像を確認してください。参照できない場合は生成を止め、見本画像の添付を依頼してください。');
    refreshed = refreshed.replace('文章が収まらない場合は短く書き直し、文字を極端に小さくしない。', '確定文章は書き直さず、既存の文字領域内で配置や改行を調整する。文字を極端に小さくしない。');
    const headingReplacements = [
      ['01｜表紙','01｜テーマタイトル'], ['02｜読者に出やすいサイン・悩み','02｜こんなサイン、ありませんか？'], ['03｜一般的な情報','03｜一般的に知られていること'], ['04｜医療機関への受診目安','04｜こんな時は受診を優先'], ['07｜セルフケア','07｜無理のないセルフケア'], ['10｜うえむら整体院の紹介・相談導線','10｜うえむら整体院にご相談ください']
    ];
    headingReplacements.forEach(([before, after]) => { refreshed = refreshed.replace(before, after); });
    refreshed = refreshed.replace(/^08｜食事・生活習慣(?:の見直し)*$/gm, '08｜食事・生活習慣の見直し');
    refreshed = refreshed.replace('読者を不安にさせず、やさしく自然な日本語で簡潔に書く。症状から病名を決めつけない。表紙以外でタイトル全文を繰り返さない。確実な根拠がない数値や医学情報を追加しない。出力後、実画像10枚（01〜10、独立画像、各1080×1350px）・ページ順・施設名・ハッシュタグ5個・緊急受診案内・料金表現を確認してから提示してください。', '確定文章は言い換え、再作成、要約、追加、削除、表記修正をしない。症状から病名を決めつけず、確実な根拠がない数値や医学情報を追加しない。10ページ目の院長イラストは既存画像を変更・再生成せず使用する。生成後は画像10枚の順序、施設名、キャプション、ハッシュタグ5個、緊急受診案内、料金表現を確認する。');
    return refreshed;
  }
  function currentTextbookPrompt(theme, index) {
    const reference = textbookPrompt(theme, index);
    const savedPrompt = Object.prototype.hasOwnProperty.call(promptOverrides, theme.pair_id) ? promptOverrides[theme.pair_id] : reference;
    const base = refreshLegacyPrompt(savedPrompt, reference);
    const merged = mergeConfirmedCopy(base, theme, activeCopy);
    if (merged !== base) { promptOverrides[theme.pair_id] = merged; try { localStorage.setItem(PROMPT_EDITS_KEY, JSON.stringify(promptOverrides)); } catch (_) {} }
    return merged;
  }
  function textbookPrompt(theme, index) {
    const body = sections.map((item, i) => `${String(i + 1).padStart(2, '0')}｜${item[0]}\n役割：${item[1]}\n既存テンプレートの入力項目：${item[2]}`).join('\n\n');
    return `うえむら整体院のInstagram「ミニ教科書」投稿を、次のテーマで制作してください。

【テーマ情報】
テーマ番号：${String(index + 1).padStart(2, '0')}（Theme${String(index + 1).padStart(2, '0')}）
タイトル：${theme.theme}
症状ラベル：${theme.symptom_label}
対応するツボ：${theme.acupoint}
施設名は必ず「うえむら整体院」と表記してください。

【生成前に必ず確認】
最初に、確定原稿に医学的な誤りや安全上の問題、強い胸痛・急な強い息苦しさへの不適切な案内がないか確認してください。問題があれば画像を生成せず、該当箇所と理由を示して確認を求めてください。原稿の修正案を出しても、許可なく確定原稿を書き換えないでください。
次に、承認済みの既存見本画像と各ページのデザインを参照できるか確認してください。参照できる場合は、それらを最優先で踏襲してください。参照できない場合は、画像生成を始めず、見本画像の添付を依頼してください。見本を確認したと偽らないでください。

【最優先：確定原稿を使って実画像を生成】
文章案を新しく作成したり、確定原稿を再作成したりせず、下記の確定文章データを対応するページにそのまま配置してください。画像生成機能を実際に使い、完成した投稿用画像を01〜10の順に、それぞれ独立した画像として生成してください。10枚の一覧画像、コラージュ、1枚に複数ページを並べた画像にはしないでください。各画像の完成サイズは1080×1350pxです。
一度に10枚を生成できない場合は、01〜05、06〜10などに分け、全10枚の生成が終わるまで続けてください。生成できた画像枚数とページ番号を最後に照合し、10枚すべてが揃う前に完了扱いにしないでください。画像生成機能が利用できない場合に限り、実画像を生成できなかったことを明記し、生成済みと偽らないでください。

【依頼する成果物】
投稿キャプション、ハッシュタグ5個、01〜10の完成画像10枚だけを成果物とします。
ページごとの原稿一覧や画像生成用指示文は出力しないでください。アプリの操作画面、タブ、ボタン、スマートフォン画面、UIを投稿画像に描画しないでください。

【ページ構成（順番・役割を固定）】
${body}

【デザイン・画像ルール】
${design}

【見本画像の確認】
生成前に確認し、見本画像が添付・参照できない場合は停止して添付を依頼してください。固定デザイン仕様だけで見本の代用をしないでください。

【医学的表現ルール】
${prohibited} 強い胸痛、または急激に起きた強い息苦しさがある場合は、セルフケアや整体への相談を案内せず、直ちに緊急受診・救急要請を促してください。

【料金・無料体験の表記】
初回90分3,300円と無料体験は別の案内です。両者を同一メニューとして扱ったり、初回90分3,300円を無料と表現したり、無料体験を90分3,300円と表現したりしないでください。料金や無料体験の詳細を確認できない場合は、推測で補わず記載を省いてください。

【文章ルール】
確定原稿は言い換え、再作成、要約、追加、削除、表記修正をしない。症状から病名を決めつけない。表紙以外でタイトル全文を繰り返さない。確実な根拠がない数値や医学情報を追加しない。10ページ目の院長イラストは承認済み既存画像をそのまま使い、変更・再生成しない。すべての画像が揃った後、枚数・順序・施設名・キャプション・ハッシュタグ5個・緊急受診案内・料金表現を確認してください。`;
  }
  function reelPrompt(theme, mode) {
    const clinic = mode === 'clinic';
    return clinic
      ? `うえむら整体院のInstagram院紹介・施術風景リール用の投稿文を作成してください。\n\n投稿テーマ：${theme.theme}\n\nCanvaで動画を制作する運用です。動画の編集や解析の提案は不要です。入力したテーマをもとに、自然なキャプションとハッシュタグをちょうど5個作ってください。施設名は「うえむら整体院」と表記し、医療上の断定・診断・治癒保証は避けてください。院内情報など不明な事実は創作せず、確認が必要な箇所として示してください。`
      : `うえむら整体院のInstagram症状別ツボリール用の投稿文を作成してください。\n\nテーマ：${theme.theme}\n症状ラベル：${theme.symptom_label}\n対応するツボ：${theme.acupoint}\n\nCanvaで動画を制作する運用です。動画の編集や解析の提案は不要です。自然なキャプションとハッシュタグをちょうど5個作ってください。ツボの位置や効能を断定・誇張せず、治癒保証をしないでください。症状が強い場合や悪化する場合は医療機関への相談を優先する表現にしてください。施設名は「うえむら整体院」と表記してください。`;
  }
  function renderList(filter = '') {
    const query = filter.trim().toLocaleLowerCase();
    const completeCount = themes.filter(theme => completion[theme.pair_id].textbook && completion[theme.pair_id].acupoint).length;
    $('completedCount').textContent = `${completeCount}/30`;
    $('themeList').innerHTML = themes.map((theme, i) => ({theme, i})).filter(({theme, i}) => !query || `${String(i + 1).padStart(2, '0')} ${theme.theme} ${theme.symptom_label} ${theme.acupoint}`.toLocaleLowerCase().includes(query)).map(({theme, i}) => {
      const state = completion[theme.pair_id], done = Number(state.textbook) + Number(state.acupoint);
      const tone = done === 2 ? 'both-done' : done === 1 ? 'one-done' : 'none-done';
      const locked = window.postStatusSync && !window.postStatusSync.canEdit() ? 'disabled' : '';
      return `<article class="theme-card ${tone}${i === selected ? ' selected' : ''}"><button class="theme-select" type="button" data-index="${i}" aria-current="${i === selected ? 'true' : 'false'}"><span class="theme-number">${String(i + 1).padStart(2, '0')}</span><span class="theme-title">${esc(theme.theme)}</span></button><div class="completion-controls"><label><input type="checkbox" data-complete="textbook" data-pair="${theme.pair_id}" ${state.textbook ? 'checked' : ''} ${locked}>ミニ教科書 <small>${state.textbook ? '済' : '未'}</small></label><label><input type="checkbox" data-complete="acupoint" data-pair="${theme.pair_id}" ${state.acupoint ? 'checked' : ''} ${locked}>ツボリール <small>${state.acupoint ? '済' : '未'}</small></label></div></article>`;
    }).join('');
    $('themeList').querySelectorAll('.theme-select').forEach(button => button.addEventListener('click', () => { selected = Number(button.dataset.index); renderList($('themeSearch').value); renderSelection(); }));
    $('themeList').querySelectorAll('[data-complete]').forEach(input => input.addEventListener('change', () => {
      completion[input.dataset.pair][input.dataset.complete] = input.checked;
      try { localStorage.setItem(STATUS_KEY, JSON.stringify(completion)); } catch (_) {}
      window.postStatusSync?.statusChanged(input.dataset.pair, input.dataset.complete, input.checked);
      renderList($('themeSearch').value);
    }));
  }
  function renderSelection() {
    const theme = themes[selected], number = String(selected + 1).padStart(2, '0');
    $('selectedNumber').textContent = `THEME ${number} · 投稿番号 ${number}`;
    $('selectedTitle').textContent = theme.theme;
    $('symptomTag').textContent = `症状：${theme.symptom_label}`;
    $('pointTag').textContent = `対応するツボ：${theme.acupoint}`;
    try {
      activeCopy = generateCopy(theme);
      renderCopyEditor();
      $('copyStatus').textContent = '';
      $('textbookPrompt').value = currentTextbookPrompt(theme, selected);
    } catch (error) {
      activeCopy = null;
      renderCopyEditor();
      $('textbookPrompt').value = '';
      $('copyStatus').textContent = error.message;
    }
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
  $('textbookPrompt').addEventListener('input', event => {
    const pairId = themes[selected].pair_id;
    promptOverrides[pairId] = event.target.value;
    try { localStorage.setItem(PROMPT_EDITS_KEY, JSON.stringify(promptOverrides)); }
    catch (_) { $('copyStatus').textContent = '編集内容をこの端末に保存できませんでした。ストレージの空き容量を確認してください。'; }
  });
  $('textbookPages').addEventListener('input', event => {
    if (!activeCopy) return;
    const target = event.target, pageIndex = Number(target.dataset.pageTitle ?? target.dataset.pageField);
    if (target.dataset.pageTitle !== undefined) {
      activeCopy.pages[pageIndex].title = target.value;
      const summary = $('textbookPages').querySelector(`[data-page-summary="${pageIndex}"]`);
      if (summary) summary.textContent = target.value;
    } else if (target.dataset.pageField !== undefined) {
      activeCopy.pages[pageIndex].fields[Number(target.dataset.fieldIndex)].value = target.value;
    } else return;
    activeCopy.edited = true;
    textbookCopies[themes[selected].pair_id] = activeCopy;
    persistCopies();
    $('textbookPrompt').value = currentTextbookPrompt(themes[selected], selected);
  });
  $('regenerateCopy').addEventListener('click', () => {
    const theme = themes[selected], old = textbookCopies[theme.pair_id];
    if (old && old.edited && !window.confirm(`Theme${theme.pair_id}の編集済み掲載文章を新しい生成内容で置き換えます。よろしいですか？`)) return;
    try {
      activeCopy = generateCopy(theme, true);
      renderCopyEditor();
      $('textbookPrompt').value = currentTextbookPrompt(theme, selected);
      $('copyStatus').textContent = `Theme${theme.pair_id}の掲載文章を再生成しました。`;
    } catch (error) { $('copyStatus').textContent = error.message; }
  });
  $('resetTextbookPrompt').addEventListener('click', () => {
    const theme = themes[selected], previous = promptOverrides[theme.pair_id];
    delete promptOverrides[theme.pair_id];
    try { localStorage.setItem(PROMPT_EDITS_KEY, JSON.stringify(promptOverrides)); }
    catch (_) {
      if (previous !== undefined) promptOverrides[theme.pair_id] = previous;
      $('copyStatus').textContent = '元の指示書を保存できませんでした。編集内容は保持しています。';
      return;
    }
    $('textbookPrompt').value = currentTextbookPrompt(theme, selected);
    $('copyStatus').textContent = `Theme${theme.pair_id}の指示書を元の内容に戻しました。`;
  });
  $('clinicTheme').addEventListener('input', event => {
    try { localStorage.setItem(CLINIC_THEME_KEY, event.target.value); } catch (_) {}
    if (mode === 'clinic') updateReelPrompt();
  });
  document.querySelectorAll('.tab').forEach(button => button.addEventListener('click', () => selectMode(button.dataset.mode)));
  $('copyTextbook').addEventListener('click', () => copy($('textbookPrompt').value, 'copyStatus'));
  $('copyTextbookBottom').addEventListener('click', () => copy($('textbookPrompt').value, 'copyStatus'));
  $('copyReel').addEventListener('click', () => copy($('reelPrompt').value, 'reelCopyStatus'));
  function applySyncedCompletion(next, persist) {
    completion = Object.fromEntries(themes.map(theme => [theme.pair_id, {
      textbook:next?.[theme.pair_id]?.textbook === true,
      acupoint:next?.[theme.pair_id]?.acupoint === true
    }]));
    if (persist) { try { localStorage.setItem(STATUS_KEY, JSON.stringify(completion)); } catch (_) {} }
    renderList($('themeSearch').value);
  }
  renderList(); renderSelection();
  window.postStatusSync?.init({getCompletion:() => completion, applyCompletion:applySyncedCompletion, renderList:() => renderList($('themeSearch').value)});
})();
