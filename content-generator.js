/* Theme-specific copy generator.  Only structure/labels are shared. */
(function () {
  const $ = id => document.getElementById(id);
  const field = (label, value) => ({label, value});
  const page = (title, fields) => ({title, fields:fields.map(([label, value]) => field(label, value))});
  const pending = () => '生成未完了（要再生成）';
  const pendingPages = () => Array.from({length:10}, (_, i) => page(i ? `ページ${String(i + 1).padStart(2, '0')}：${pending()}` : pending(), [['状態', pending()]]));
  const clinicPage = p => page('うえむら整体院について', [
    ['院紹介キャッチ', '一晩寝たら 全回復する身体作り'], ['説明文', `${p.clinicConcern}など、毎日の体調のご相談を受けています。`],
    ['院情報カード', '大阪府吹田市｜JR吹田駅から徒歩13分｜完全予約制｜完全個室'], ['相談導線', 'ご相談は公式LINE／Instagram DM／電話'], ['無料体験案内', '30分無料体験は、基本的に毎週土曜日']
  ]);

  // A Theme title is a headline, often a reader question.  It must not be
  // pasted wholesale into a sentence such as "…ありませんか？と感じる時に".
  function themeLead(theme) {
    const source = String(theme || '').trim();
    const withoutQuestion = source
      .replace(/[「『]/g, '').replace(/[」』]/g, '')
      .replace(/(?:そんな|こんな).{0,24}(?:経験|日|こと).{0,12}(?:ありませんか|ですか|でしょうか)[？?！!。…]*$/u, '')
      .replace(/(?:ありませんか|ですか|でしょうか)[？?！!。]*$/u, '')
      .trim();
    return (withoutQuestion || source).replace(/[。？?！!]+$/u, '').trim();
  }
  function subjectFor(theme) { return themeLead(theme).replace(/[「」『』]/g, '').trim() || '今の体調'; }
  function normalizedSymptomLabel(label) {
    const wording = {
      'ため息が増える':'ため息', 'やる気が出ない':'意欲の低下', '考えすぎ':'考えごと',
      '食欲不振':'食欲の低下', '浅い呼吸':'呼吸の浅さ'
    };
    return wording[label] || label;
  }
  function normalizeGeneratedText(value) {
    return String(value || '')
      .replace(/ため息が増えるが出る時間や場面/g, 'ため息が増える時間や場面')
      .replace(/気づくとため息が出るが強い/g, 'ため息が頻繁に出る')
      .replace(/呼吸が浅い感じがするが強い/g, '呼吸の浅さが強く気になる')
      .replace(/胸まわりがつまる感じがあるが強い/g, '胸まわりの圧迫感が強い')
      .replace(/ため息が増えるの変化を記録し/g, 'ため息の頻度や体調の変化を記録し')
      .replace(/ため息が増えるの出る場面/g, 'ため息が出やすい場面')
      .replace(/(.+?が増える)が出る時間や場面/g, '$1時間や場面')
      .replace(/気づくと(.+?)が出るが強い/g, '$1が頻繁に出る')
      .replace(/(.+?)が浅い感じがするが強い/g, '$1の浅さが強く気になる')
      .replace(/(.+?)がつまる感じがあるが強い/g, '$1の圧迫感が強い')
      .replace(/(.+?)が増えるの変化を記録し/g, '$1の頻度や体調の変化を記録し')
      .replace(/(.+?)が増えるの出る場面/g, '$1が出やすい場面');
  }

  function profileFor(theme) {
    if (/眠りが浅い|睡眠の悩み|ぐっすり眠りたい/.test(theme)) return {
      label:'眠りの浅さ', clinicConcern:'眠りが浅い・夜中に目が覚める・朝の疲れ',
      signs:['夜中に何度も目が覚める','寝たはずなのに朝すっきりしない','明け方に目が覚めて再び眠りにくい','日中に眠気や集中しにくさがある','寝る前に考えごとが止まりにくい','布団に入っても体が緊張している'],
      knowledge:['眠りは、深い眠りと浅い眠りを繰り返す自然な仕組みです。','途中で目が覚める回数や、翌朝の回復感にも目を向けてみましょう。','寝る直前まで緊張が続くと、心身が休息へ切り替わりにくいことがあります。','生活リズム、光、カフェイン、体の不調など複数のことが重なる場合があります。','眠れないことを責めず、続く期間や日中への影響を記録することが助けになります。'],
      medical:['強い胸痛がある時は直ちに救急要請','急に強い息苦しさが出た時は直ちに救急要請','睡眠中に息が止まる・大きないびきがある','強い日中の眠気で運転や仕事に支障がある','不眠が続き生活に支障がある','薬の開始後に眠りが大きく変わった'],
      myths:['眠れない夜は早く寝ようと布団に長くいる','寝酒をすれば眠りの質もよくなる','休日に寝だめすれば十分に取り戻せる','眠れないのは意志が弱いからだ','眠気覚ましのカフェインは夜でも問題ない'],
      factors:['就寝・起床時刻が日によって大きく違う','夕方以降のカフェインや飲酒が影響している','寝る前まで明るい画面や強い光を見ている','痛み、鼻づまり、頻尿など体の不調がある','心配ごとや緊張で体がゆるみにくい'],
      selfCare:['起きる時刻を毎日なるべくそろえる','朝にカーテンを開けて光を浴びる','寝る1時間前から照明と画面を少し暗くする','ぬるめの入浴やゆっくりした呼吸で緊張をほどく','眠れない時は時計を何度も見ない'],
      recommended:['朝食をとり体内時計を整える','夕食は就寝の2〜3時間前までにする','たんぱく質を毎食に少し添える','温かい飲み物をゆっくり楽しむ','日中に無理のない範囲で体を動かす'],
      avoid:['夕方以降のカフェインのとりすぎ','寝る直前の飲酒','就寝直前の重い食事','夜遅くまでの強い光とスマホ','休日だけ極端に遅くまで寝る'],
      summary:['眠りの浅さは翌朝の回復感と日中の様子も大切','起床時刻・光・食事のリズムを整える','寝る前は体を休息へ切り替える','続く不眠や強い眠気は医療機関へ相談する','自分を責めず、できることから見直す']
    };
    const pair = (window.PAIR_MASTER || []).find(item => item.theme === theme);
    const label = normalizedSymptomLabel(pair?.symptom_label || subjectFor(theme));
    return {
      label, clinicConcern:label,
      signs:[`${label}が朝から気になる`,'休んでもすっきりしにくい','日中の集中が続きにくい','体の緊張に気づくことがある','生活リズムが乱れやすい','気分までゆらぎやすい'],
      knowledge:[`${label}は、毎日の生活や心身の状態の影響を受けることがあります。`,'ひとつの原因だけでなく、いくつかの要因が重なる場合があります。','症状の出る時間やきっかけを見つけると、対策を選びやすくなります。','急な変化や強い症状は、自己判断せず相談することが大切です。','小さな変化から、無理のない範囲で整えていきましょう。'],
      medical:['強い胸痛がある時は直ちに救急要請','急に強い息苦しさが出た時は直ちに救急要請','症状が急に悪化した時は医療機関へ','症状が続き食事や睡眠に影響する時は受診','日常生活や仕事に支障が出た時は受診','不安や気分の落ち込みが強い時は相談'],
      myths:[`${label}は我慢すればよい`,'気合いだけで乗り切ればよい','休むことは甘えだ','生活習慣は関係ない','誰にも相談しなくてよい'],
      factors:['生活リズムが不規則になっている','緊張が続いて体がゆるみにくい','休息の時間が足りていない','食事や水分のとり方が乱れている','ひとりで抱え込みやすい'],
      selfCare:['朝に光を浴びて一日のリズムを整える','ゆっくり息を吐く時間をつくる','首や肩をやさしく動かす','休憩の予定を先に入れる','夜は画面を見る時間を少し減らす'],
      recommended:['主食を抜かずに食べる','たんぱく質を一品添える','温かい汁物を取り入れる','水分をこまめにとる','食事の時間をなるべく整える'], avoid:['冷たい飲み物ばかりにする','甘いものだけで済ませる','夜遅い食事を続ける','朝食を抜く','カフェインをとりすぎる'],
      summary:[`${label}は体からの小さなサインかもしれない`,'生活リズムを見直す','休息と呼吸を大切にする','無理を続けない','気になる時は相談する']
    };
  }
  function rawGeneratedPages(theme) {
    const p = profileFor(theme);
    return [
      page(theme, [['サブタイトル', `— ${p.label}と毎日の休息を見直す —`], ['下部説明文', `「${p.label}」が気になる時に、見直したいことや無理のない工夫をまとめました。`]]),
      page(`${p.label}で出やすいサイン`, [...p.signs.map((v,i)=>[`サイン${i+1}`,v]), ['下部まとめ','気になるサインが続く時は、いつ・どのように出るかを振り返ってみましょう。']]),
      page(`${p.label}で知っておきたいこと`, [...p.knowledge.map((v,i)=>[`説明${i+1}`,v]), ['下部まとめ','気のせいと片づけず、心身の変化をやさしく受け止めることが大切です。']]),
      page('こんな時は医療機関へ', [...p.medical.map((v,i)=>[`注意項目${i+1}`,v]), ['下部注意文','受診を迷う時は医療機関へ相談し、緊急時は救急要請を。']]),
      page(`${p.label}でよくある誤解`, [...p.myths.map((v,i)=>[`誤解${i+1}`,v]), ['下部まとめ','我慢や自己判断だけで抱えず、眠りや休息の質にも目を向けましょう。']]),
      page(`${p.label}につながる要因`, [...p.factors.map((v,i)=>[`要因${i+1}`,v]), ['下部まとめ','要因は人それぞれです。できるところから一つずつ見直してみましょう。']]),
      page('整える方法①（セルフケア）', [...p.selfCare.map((v,i)=>[`セルフケア${i+1}`,v]), ['下部まとめ','完璧を目指さず、続けやすいことを一つ選んでみましょう。']]),
      page('整える方法②（食事・生活）', [...p.recommended.map((v,i)=>[`おすすめ${i+1}`,v]), ...p.avoid.map((v,i)=>[`控えたい${i+1}`,v]), ['下部まとめ',`${p.label}が気になる時は、食事の時間と夜の過ごし方を整えることも助けになります。`]]),
      page('まとめ', [['導入文',`「${p.label}」が気になる時は、毎日の過ごし方も振り返ってみましょう。`], ...p.summary.map((v,i)=>[`ポイント${i+1}`,v]), ['結論カード',`${p.label}は一人で抱え込まず、生活を整えながら必要に応じて相談しましょう。`], ['下部まとめ','小さな一歩を続けながら、心と体を休ませていきましょう。']]),
      clinicPage(p)
    ];
  }
  const roleChecks = [
    page => /下部説明文/.test(page.fields.map(f=>f.label).join()),
    page => /サイン/.test(page.fields.map(f=>f.label).join()),
    page => /説明/.test(page.fields.map(f=>f.label).join()),
    page => /注意項目/.test(page.fields.map(f=>f.label).join()),
    page => /誤解/.test(page.fields.map(f=>f.label).join()),
    page => /要因/.test(page.fields.map(f=>f.label).join()),
    page => /セルフケア/.test(page.fields.map(f=>f.label).join()),
    page => /おすすめ.*控えたい/.test(page.fields.map(f=>f.label).join()),
    page => /ポイント/.test(page.fields.map(f=>f.label).join()),
    page => /院情報カード.*相談導線/.test(page.fields.map(f=>f.label).join())
  ];
  const prohibited = /(?:治る|完治する|必ず改善|絶対に改善|確実に改善)/;
  const awkwardQuestionConnection = /(?:ですか|ますか|ありませんか)[？?」』"]*と感じる(?:時|とき)/;
  function copy(value) { return String(value || '').replace(prohibited, '楽になることがあります'); }
  function pageHasClearProblem(page, index, theme) {
    const text = [page?.title, ...(page?.fields || []).map(field => field.value)].join('\n');
    return !page?.title || !(page?.fields || []).length || !roleChecks[index](page) || awkwardQuestionConnection.test(text) || prohibited.test(text) || text.includes('生成未完了') || (index !== 0 && text.includes(theme));
  }
  function proofreadGeneratedPages(theme, sourcePages) {
    const p = profileFor(theme), fresh = rawGeneratedPages(theme);
    const pages = sourcePages.map((candidate, index) => pageHasClearProblem(candidate, index, theme) ? fresh[index] : {title:candidate.title, fields:candidate.fields.map(field => ({...field}))});
    // This is a role-aware editorial pass, not a global string replacement.
    // It only operates on the newly generated in-memory copy; saved/manual copy
    // is never passed here by save, reload, handoff, or package creation.
    const first = pages[0];
    const intro = first.fields.find(field => field.label === '下部説明文');
    if (intro) intro.value = `「${p.label}」が気になる時に、見直したいことや無理のない工夫をまとめました。`;
    const summaryIntro = pages[8].fields.find(field => field.label === '導入文');
    if (summaryIntro) summaryIntro.value = `「${p.label}」が気になる時は、毎日の過ごし方も振り返ってみましょう。`;
    pages.forEach((page, index) => {
      page.title = normalizeGeneratedText(page.title);
      page.fields.forEach(field => { field.value = normalizeGeneratedText(copy(field.value)); });
      // A repeated full headline outside the cover is always regenerated from
      // that page's role, preserving the topic but eliminating stale context.
      if (index > 0 && [page.title, ...page.fields.map(field => field.value)].join('\n').includes(theme)) pages[index] = fresh[index];
    });
    return pages;
  }
  function generatedPages(theme) { return proofreadGeneratedPages(theme, rawGeneratedPages(theme)); }
  function captionFor(theme, p) { return `「${p.label}」が気になる時はありませんか？\n\n${p.label}の感じ方は人それぞれです。日々のサインや生活習慣を振り返るヒントをまとめました。\n\n強い症状や長引く変化がある時は、医療機関へご相談ください。\n\nうえむら整体院`; }
  function create(theme, options={}) { try { if (options.forceFailure) throw Error('forced generation failure'); if (!String(theme||'').trim()) throw Error('theme is required'); const p=profileFor(theme), pages=generatedPages(String(theme).trim()); if (pages.length!==10||pages.some(q=>!q.title||!q.fields.length||q.fields.some(f=>!f.value))) throw Error('incomplete generated pages'); return {ok:true,pages,caption:captionFor(theme,p),hashtags:'#うえむら整体院 #吹田市 #自律神経 #体調管理 #セルフケア',proofread:true}; } catch(error) { return {ok:false,error:error.message,pages:pendingPages(),caption:pending(),hashtags:''}; } }
  window.miniTextbookCopyGenerator={create,generatedPages,proofreadGeneratedPages,pendingPages,normalizeGeneratedText};
  function generate() { const theme=$('theme').value.trim(); if(!theme){toast('テーマを入力してください');$('theme').focus();return;} const post=posts[selected],result=create(theme); post.theme=theme;post.pages=result.pages;post.caption=result.caption;post.hashtags=result.hashtags;post.instagram={...(post.instagram||{}),post_type:'carousel'};post.status=result.ok?'作成中':'要再生成';render();$('instagramPostType').value='carousel';toast(result.ok?'投稿内容を新しいThemeから自動生成しました。確認・修正後に内容を保存してください':'生成に失敗しました。前Theme本文は使用せず、要再生成として保存してください'); }
  const generateButton=$('generateContent'); if (generateButton) generateButton.onclick=generate;
}());
