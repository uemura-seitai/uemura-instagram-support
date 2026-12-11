(() => {
  'use strict';
  const cfg = window.SUPABASE_CONFIG || {};
  const statusKey = 'uemura-instagram-support-status-v1';
  const pendingKey = 'uemura-instagram-support-status-sync-pending-v1';
  const backupKey = 'uemura-instagram-support-status-pre-sync-backup-v1';
  const conflictBackupKey = 'uemura-instagram-support-status-conflict-backup-v1';
  const syncedKey = 'uemura-instagram-support-status-synced-user-v1';
  const themeIds = Array.from({length:30}, (_, i) => String(i + 1).padStart(2, '0'));
  const $ = id => document.getElementById(id);
  let client = null, session = null, localSnapshot = {}, remoteRows = new Map(), pending = {};
  let app = null, initialDecisionRequired = false, serial = Promise.resolve(), lastError = '';

  try {
    const raw = localStorage.getItem(statusKey);
    if (raw !== null && localStorage.getItem(backupKey) === null) localStorage.setItem(backupKey, raw);
    const parsed = JSON.parse(raw || '{}');
    localSnapshot = Object.fromEntries(themeIds.map(id => {
      const item = parsed[id] || {};
      return [id, {textbook:item.textbook === true, acupoint:item.acupoint === true}];
    }));
    const savedPending = JSON.parse(localStorage.getItem(pendingKey) || '{}');
    if (savedPending && typeof savedPending === 'object' && !Array.isArray(savedPending)) pending = savedPending;
  } catch (_) {
    localSnapshot = Object.fromEntries(themeIds.map(id => [id, {textbook:false, acupoint:false}]));
  }

  function defaults() { return Object.fromEntries(themeIds.map(id => [id, {textbook:false, acupoint:false}])); }
  function copyState(value) {
    return Object.fromEntries(themeIds.map(id => [id, {
      textbook:value?.[id]?.textbook === true,
      acupoint:value?.[id]?.acupoint === true
    }]));
  }
  function setMessage(message, kind = '') {
    const node = $('syncMessage');
    if (!node) return;
    node.textContent = message;
    node.classList.toggle('error', kind === 'error');
    node.classList.toggle('pending', kind === 'pending');
    const state = $('syncState');
    if (state) state.textContent = kind === 'error' ? '未同期' : kind === 'pending' ? '同期中・確認待ち' : signedInForOwner() ? '同期済み' : 'この端末に保存中';
  }
  function signedInForOwner() { return !!session?.user?.id && session.user.id.toLowerCase() === String(cfg.ownerUserId || '').toLowerCase(); }
  function isAdopted() { try { return localStorage.getItem(syncedKey) === session?.user?.id; } catch (_) { return false; } }
  function savePending() { try { localStorage.setItem(pendingKey, JSON.stringify(pending)); return true; } catch (_) { setMessage('未同期の変更を端末に保存できません。空き容量を確認してください。', 'error'); return false; } }
  function archivePendingSnapshot(snapshot) {
    try {
      const prior = JSON.parse(localStorage.getItem(conflictBackupKey) || '[]');
      const archive = Array.isArray(prior) ? prior : Object.keys(prior || {}).length ? [{archivedAt:'previous-format', entries:prior}] : [];
      archive.push({archivedAt:new Date().toISOString(), userId:session?.user?.id || null, entries:snapshot});
      localStorage.setItem(conflictBackupKey, JSON.stringify(archive));
      return true;
    } catch (_) {
      setMessage('保留変更を安全に退避できません。端末データを保持して競合を残しています。', 'error');
      return false;
    }
  }
  function markAdopted() { localStorage.setItem(syncedKey, session.user.id); initialDecisionRequired = false; }
  function renderControls() {
    const loggedIn = signedInForOwner();
    const form = $('syncLoginForm'), controls = $('syncAccountControls');
    if (form) form.hidden = loggedIn;
    if (controls) controls.hidden = !loggedIn;
    if ($('syncAccountName')) $('syncAccountName').textContent = loggedIn ? `ログイン中：${session.user.email || '院長アカウント'}` : '';
    const chooseInitial = loggedIn && initialDecisionRequired;
    if ($('migrateStatus')) $('migrateStatus').hidden = !chooseInitial;
    if ($('adoptCloudStatus')) $('adoptCloudStatus').hidden = !chooseInitial;
    const pendingValues = Object.values(pending);
    const hasPending = loggedIn && pendingValues.length > 0;
    if ($('retryStatusSync')) $('retryStatusSync').hidden = !hasPending || pendingValues.some(item => item.conflict === true);
    if ($('reapplyStatusSync')) $('reapplyStatusSync').hidden = !hasPending || !pendingValues.some(item => item.conflict === true);
    if ($('useCloudStatus')) $('useCloudStatus').hidden = !hasPending || !pendingValues.some(item => item.conflict === true);
    if (app?.renderList) app.renderList();
  }
  function rowState(rows) {
    const result = defaults();
    remoteRows = new Map();
    (rows || []).forEach(row => {
      if (!themeIds.includes(row.theme_id)) return;
      remoteRows.set(row.theme_id, row);
      result[row.theme_id] = {textbook:row.textbook_done === true, acupoint:row.acupoint_done === true};
    });
    return result;
  }
  function overlayPending(state) {
    Object.entries(pending).forEach(([key, item]) => {
      const [themeId, kind] = key.split(':');
      if (state[themeId] && (kind === 'textbook' || kind === 'acupoint')) state[themeId][kind] = item.done === true;
    });
    return state;
  }
  function unionState(first, second) {
    const result = defaults();
    themeIds.forEach(id => {
      result[id].textbook = first[id]?.textbook === true || second[id]?.textbook === true;
      result[id].acupoint = first[id]?.acupoint === true || second[id]?.acupoint === true;
    });
    return result;
  }
  async function getRows() {
    const {data, error} = await client.from('post_creation_status').select('theme_id,textbook_done,acupoint_done,updated_at').eq('user_id', session.user.id);
    if (error) throw error;
    return data || [];
  }
  function pendingSummary() {
    const n = Object.keys(pending).length;
    return n ? `${n}件の変更が未同期です。通信を確認してください。` : '';
  }
  async function refresh({quiet = false} = {}) {
    if (!signedInForOwner() || !client) return;
    try {
      const rows = await getRows();
      const cloud = rowState(rows), local = app.getCompletion();
      lastError = '';
      if (!isAdopted()) {
        initialDecisionRequired = true;
        app.applyCompletion(unionState(local, cloud), false);
        setMessage('初回同期です。スマホ側の既存状況を守るため、作成済み状況のクラウド統合か、クラウド状態の適用を選んでください。', 'pending');
      } else {
        initialDecisionRequired = false;
        let removedResolvedPending = false, archiveFailed = false;
        Object.entries(pending).forEach(([key, item]) => {
          const [id, kind] = key.split(':');
          const row = remoteRows.get(id), field = kind === 'textbook' ? 'textbook_done' : 'acupoint_done';
          const cloudValue = row?.[field] === true;
          if (cloudValue === (item.done === true)) {
            delete pending[key];
            removedResolvedPending = true;
          } else if (item.conflict === true && item.expectedValue === undefined && item.expectedUpdatedAt && row?.updated_at === item.expectedUpdatedAt) {
            if (archivePendingSnapshot({[key]:item})) {
              delete pending[key];
              removedResolvedPending = true;
            } else archiveFailed = true;
          }
        });
        if (removedResolvedPending) savePending();
        app.applyCompletion(overlayPending(cloud), true);
        if (archiveFailed) setMessage('古い保留変更を退避できません。クラウドと端末の状態を保持して競合を残しています。', 'error');
        else if (Object.values(pending).some(item => item.conflict === true)) setMessage('同じ項目が別端末で変更されました。保留変更は保持されています。', 'pending');
        else if (pendingSummary()) setMessage(pendingSummary(), 'pending');
        else setMessage('同期済みです。');
        if (Object.keys(pending).length) await retryPending({quiet:true});
      }
      renderControls();
    } catch (error) {
      lastError = error?.message || '通信エラー';
      setMessage(`Supabaseと同期できません。端末の作成状況は保持しています。${quiet ? '' : ` (${lastError})`}`, 'error');
      renderControls();
    }
  }
  function queueRefresh() {
    serial = serial.then(() => refresh()).catch(error => setMessage(`同期できませんでした。端末データは保持しています。${error?.message ? ` (${error.message})` : ''}`, 'error'));
    return serial;
  }
  function checkOwner(nextSession) {
    if (nextSession?.user?.id && nextSession.user.id.toLowerCase() !== String(cfg.ownerUserId || '').toLowerCase()) {
      session = null;
      setMessage('このアカウントは院長専用アカウントではありません。作成状況にはアクセスできません。', 'error');
      renderControls();
      void client.auth.signOut({scope:'local'});
      return false;
    }
    session = nextSession;
    initialDecisionRequired = !!session && !isAdopted();
    renderControls();
    if (session) {
      localSnapshot = copyState(app?.getCompletion?.() || localSnapshot);
      void queueRefresh();
    } else {
      setMessage('ログアウト中です。この端末内の作成状況は残ります。', '');
    }
    return true;
  }
  async function migrateLocal() {
    if (!signedInForOwner() || !initialDecisionRequired) return;
    const source = app.getCompletion(), payload = {};
    themeIds.forEach(id => {
      if (source[id]?.textbook || source[id]?.acupoint) payload[id] = {textbook_done:source[id].textbook === true, acupoint_done:source[id].acupoint === true};
    });
    const button = $('migrateStatus');
    if (button) button.disabled = true;
    setMessage('この端末の作成済み項目をクラウドへ統合しています。端末保存データはまだ消去しません。', 'pending');
    try {
      const {error} = await client.rpc('merge_local_post_status', {p_status:payload});
      if (error) throw error;
      const rows = await getRows(), cloud = rowState(rows);
      markAdopted();
      app.applyCompletion(cloud, true);
      setMessage('この端末の作成状況をクラウドへ統合し、同期を確認しました。端末内のバックアップも保持しています。');
      renderControls();
    } catch (error) {
      setMessage(`移行できませんでした。端末内データは保持しています。SQL設定・通信を確認してください。${error?.message ? ` (${error.message})` : ''}`, 'error');
    } finally { if (button) button.disabled = false; }
  }
  async function adoptCloud() {
    if (!signedInForOwner() || !initialDecisionRequired) return;
    if (!window.confirm('クラウドの状態をこの端末へ適用します。現在の端末データは別のバックアップとして残ります。続けますか？')) return;
    try {
      const rows = await getRows(), cloud = rowState(rows);
      markAdopted();
      app.applyCompletion(cloud, true);
      setMessage('クラウドの作成状況をこの端末へ適用しました。端末内の旧データはバックアップに残しています。');
      renderControls();
    } catch (error) { setMessage(`クラウド状態を取得できません。端末データは保持しています。${error?.message ? ` (${error.message})` : ''}`, 'error'); }
  }
  async function sendChange(key, item, retryUnchangedField = true) {
    const [themeId, kind] = key.split(':');
    const field = kind === 'textbook' ? 'textbook_done' : 'acupoint_done';
    if (pending[key] && pending[key] !== item) return true;
    if (item.expectedValue === undefined) item.expectedValue = !item.done;
    const {data, error} = await client.rpc('set_post_creation_status', {
      p_theme_id:themeId, p_status_kind:kind, p_is_done:item.done === true,
      p_expected_updated_at:item.expectedUpdatedAt || null
    });
    if (error) throw error;
    const row = Array.isArray(data) ? data[0] : data;
    if (!row || row.applied !== true) {
      if (row) {
        remoteRows.set(themeId, row);
        if (pending[key] && pending[key] !== item) {
          const latest = pending[key];
          if (row[field] === latest.done) delete pending[key];
          else {
            latest.expectedUpdatedAt = row.updated_at;
            latest.expectedValue = row[field] === true;
            latest.conflict = false;
          }
          savePending();
          renderControls();
          return false;
        }
        if (row[field] === item.done) {
          if (pending[key] === item) delete pending[key];
          savePending();
          renderControls();
          return true;
        }
        if (retryUnchangedField && row[field] === item.expectedValue) {
          item.expectedUpdatedAt = row.updated_at;
          if (pending[key] === item) savePending();
          return sendChange(key, item, false);
        }
      }
      item.conflict = true;
      pending[key] = item;
      savePending();
      renderControls();
      setMessage('同じ項目が別端末で更新され、競合しました。端末変更は保留されています。確認して再適用するか、クラウド状態を採用してください。', 'pending');
      return false;
    }
    remoteRows.set(themeId, row);
    if (pending[key] === item) delete pending[key];
    else if (pending[key]) {
      pending[key].expectedUpdatedAt = row.updated_at;
      pending[key].expectedValue = row[field] === true;
    }
    if (!savePending()) {
      renderControls();
      return;
    }
    renderControls();
    if (!Object.keys(pending).length) setMessage('同期済みです。');
    return true;
  }
  async function retryPending({quiet = false} = {}) {
    if (!signedInForOwner() || initialDecisionRequired) return;
    for (const [key, item] of Object.entries(pending)) {
      if (item.conflict === true) continue;
      try { if (!(await sendChange(key, item))) return; }
      catch (error) {
        if (!quiet) setMessage(`未同期の変更を送信できません。端末に保留しています。${error?.message ? ` (${error.message})` : ''}`, 'error');
        return;
      }
    }
  }
  async function reapplyPending() {
    if (!signedInForOwner()) return;
    if (!window.confirm('競合した端末側の変更を、現在のクラウド状態に対して再適用しますか？')) return;
    try {
      const rows = await getRows(); rowState(rows);
      Object.keys(pending).forEach(key => { pending[key].conflict = false; });
      for (const [key, item] of Object.entries(pending)) {
        const [themeId, kind] = key.split(':');
        const row = remoteRows.get(themeId), field = kind === 'textbook' ? 'textbook_done' : 'acupoint_done';
        item.expectedUpdatedAt = row?.updated_at || null;
        item.expectedValue = row?.[field] === true;
        if (!(await sendChange(key, item))) return;
      }
      setMessage('保留していた端末変更をクラウドへ反映しました。');
    } catch (error) { setMessage(`再適用できません。保留データは保持しています。${error?.message ? ` (${error.message})` : ''}`, 'error'); }
  }
  async function preferCloud() {
    if (!signedInForOwner()) return;
    if (!window.confirm('保留中の端末変更を同期対象から外し、クラウド状態を適用します。端末バックアップは残ります。続けますか？')) return;
    try {
      const rows = await getRows(), cloud = rowState(rows);
      if (!archivePendingSnapshot(pending)) return;
      pending = {}; savePending();
      markAdopted(); app.applyCompletion(cloud, true);
      setMessage('クラウド状態を適用しました。保存済み端末バックアップは残しています。');
      renderControls();
    } catch (error) { setMessage(`クラウド状態を取得できません。保留データは保持しています。${error?.message ? ` (${error.message})` : ''}`, 'error'); }
  }
  function bind() {
    $('syncLoginForm')?.addEventListener('submit', async event => {
      event.preventDefault();
      if (!client) { setMessage('Supabaseクライアントを読み込めません。ページを再読み込みしてください。', 'error'); return; }
      const submit = $('syncLoginForm').querySelector('button[type="submit"]');
      if (submit) submit.disabled = true;
      setMessage('ログインしています…', 'pending');
      try {
        const {data, error} = await client.auth.signInWithPassword({email:$('syncEmail').value.trim(), password:$('syncPassword').value});
        if (error) throw error;
        $('syncPassword').value = '';
        checkOwner(data.session);
      } catch (error) { setMessage(`ログインできません。メールアドレス・パスワードとSupabase Auth設定を確認してください。${error?.message ? ` (${error.message})` : ''}`, 'error'); }
      finally { if (submit) submit.disabled = false; }
    });
    $('syncLogout')?.addEventListener('click', async () => {
      try { await client.auth.signOut(); } catch (_) { checkOwner(null); }
    });
    $('migrateStatus')?.addEventListener('click', migrateLocal);
    $('adoptCloudStatus')?.addEventListener('click', adoptCloud);
    $('retryStatusSync')?.addEventListener('click', () => void retryPending());
    $('reapplyStatusSync')?.addEventListener('click', reapplyPending);
    $('useCloudStatus')?.addEventListener('click', preferCloud);
    document.addEventListener('visibilitychange', () => { if (!document.hidden) void queueRefresh(); });
    window.addEventListener('focus', () => void queueRefresh());
    window.addEventListener('online', () => void queueRefresh());
    window.setInterval(() => { if (!document.hidden && signedInForOwner()) void queueRefresh(); }, 30000);
  }

  const api = {
    init(callbacks) {
      app = callbacks;
      bind();
      if (!cfg.url || !cfg.publishableKey || !window.supabase?.createClient) {
        setMessage('Supabase接続設定またはクライアントを読み込めません。');
        return;
      }
      try {
        client = window.supabase.createClient(cfg.url, cfg.publishableKey, {auth:{persistSession:true,autoRefreshToken:true,detectSessionInUrl:false}});
        client.auth.onAuthStateChange((_event, nextSession) => { queueMicrotask(() => checkOwner(nextSession)); });
        client.auth.getSession().then(({data,error}) => {
          if (error) throw error;
          checkOwner(data.session);
        }).catch(error => setMessage(`ログイン状態を確認できません。端末内の作成状況は保持しています。${error?.message ? ` (${error.message})` : ''}`, 'error'));
      } catch (error) { setMessage(`Supabaseを初期化できません。${error?.message ? ` (${error.message})` : ''}`, 'error'); }
    },
    canEdit() { return !signedInForOwner() || !initialDecisionRequired; },
    statusChanged(themeId, statusKind, isDone) {
      if (!signedInForOwner()) return;
      if (initialDecisionRequired) {
        setMessage('先に初回のクラウド統合またはクラウド状態の適用を選んでください。', 'pending');
        return;
      }
      const key = `${themeId}:${statusKind}`;
      const row = remoteRows.get(themeId), field = statusKind === 'textbook' ? 'textbook_done' : 'acupoint_done';
      pending[key] = {done:isDone === true, expectedUpdatedAt:row?.updated_at || null, expectedValue:row?.[field] === true, conflict:false};
      if (!savePending()) { renderControls(); return; }
      setMessage('作成状況を保存し、Supabaseへ同期しています…', 'pending');
      renderControls();
      serial = serial.then(() => retryPending()).catch(error => setMessage(`未同期の変更を送信できません。端末に保留しています。${error?.message ? ` (${error.message})` : ''}`, 'error'));
    }
  };
  window.postStatusSync = api;
})();
