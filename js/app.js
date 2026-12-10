// 大宝的安心小港湾 v2.0 — 恢复期三档日轻记录 · 5 分钟防恐慌启动 · 温柔急救箱 · 复诊节律图
(() => {
  'use strict';

  const DATA = window.HARBOR_DATA;
  const KEY_RECORDS = 'dabao_harbor_records_v1';
  const KEY_VAULT = 'dabao_harbor_vault_v1';
  const KEY_CAPSULES = 'dabao_harbor_capsules_v1';
  const KEY_PLAN = 'dabao_harbor_plan_v1';
  const KEY_PREFS = 'dabao_harbor_prefs_v1';
  const KEY_WEEKLY = 'dabao_harbor_weekly_v1';

  const state = {
    view: 'today',
    theme: 'day', // 'day' | 'night'
    partnerName: '男朋友',
    partnerPhone: '',
    medMemo: '',

    todayDraft: {
      restDay: false,
      tier: 'normal', // 'low' | 'normal' | 'high'
      mood: 'calm',
      energyScore: 6,
      sleep: 7.5,
      wakeOnTime: false,
      med: 'recovery',
      lawMin: 0,
      sideEffects: [],
      anchors: {},
      note: ''
    },

    records: {},
    vault: [],
    customCapsules: [],
    favCapsules: [],
    currentCapsule: '',
    rescueCapsule: '',
    safetyPlan: { ...DATA.DEFAULT_SAFETY_PLAN },
    weeklySeal: null, // { weekKey, oneChange, sealedAt }

    // 急救与 5 分钟防恐慌启动状态
    rescueTab: 'low', // 'low' | 'start5' | 'high'
    tinyDone: {},
    groundDone: {},
    breathMode: 'box',
    breathRunning: false,
    breathSound: true,
    breathTimer: null,
    breathPhaseIdx: 0,
    breathSecLeft: 0,

    start5Running: false,
    start5RemainSec: 300,
    start5Timer: null,
    dreadBefore: 7,
    dreadAfter: 3,

    reportRange: 14,
    lastReportPng: ''
  };

  // ==================== 基础工具 ====================
  function getTodayKey() {
    const d = new Date();
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
  }

  function getWeekKey() {
    const d = new Date();
    const day = d.getDay() || 7;
    const mon = new Date(d);
    mon.setDate(d.getDate() - day + 1);
    return `${mon.getFullYear()}-W${String(mon.getMonth() + 1).padStart(2, '0')}${String(mon.getDate()).padStart(2, '0')}`;
  }

  function formatDateCN(dateKey) {
    const d = dateKey ? new Date(dateKey + 'T12:00:00') : new Date();
    const days = ['星期日', '星期一', '星期二', '星期三', '星期四', '星期五', '星期六'];
    return `${d.getFullYear()}年${d.getMonth() + 1}月${d.getDate()}日 · ${days[d.getDay()]}`;
  }

  function escapeHtml(str) {
    return String(str || '')
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;');
  }

  function showToast(msg) {
    const box = document.getElementById('toast-container');
    if (!box) return;
    const el = document.createElement('div');
    el.className = 'toast';
    el.textContent = msg;
    box.appendChild(el);
    setTimeout(() => {
      el.style.opacity = '0';
      el.style.transition = 'opacity 0.3s ease';
      setTimeout(() => el.remove(), 320);
    }, 2500);
  }

  async function copyTextSafe(text) {
    const str = String(text || '');
    if (!str) return false;
    if (navigator.clipboard && window.isSecureContext) {
      try {
        await navigator.clipboard.writeText(str);
        return true;
      } catch (_) {}
    }
    try {
      const ta = document.createElement('textarea');
      ta.value = str;
      ta.setAttribute('readonly', '');
      ta.style.cssText = 'position:fixed;top:-9999px;left:-9999px;opacity:0;';
      document.body.appendChild(ta);
      ta.focus();
      ta.select();
      ta.setSelectionRange(0, str.length);
      const ok = document.execCommand('copy');
      ta.blur();
      document.body.removeChild(ta);
      if (window.getSelection) {
        try { window.getSelection().removeAllRanges(); } catch (_) {}
      }
      return Boolean(ok);
    } catch (_) {
      return false;
    }
  }

  let audioCtx = null;
  function playSoftBreathTone(freq) {
    if (!state.breathSound) return;
    try {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return;
      if (!audioCtx) audioCtx = new AC();
      if (audioCtx.state === 'suspended') audioCtx.resume().catch(() => {});
      const now = audioCtx.currentTime;
      const osc = audioCtx.createOscillator();
      const gain = audioCtx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(freq, now);
      gain.gain.setValueAtTime(0.0001, now);
      gain.gain.exponentialRampToValueAtTime(0.026, now + 0.12);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.72);
      osc.connect(gain);
      gain.connect(audioCtx.destination);
      osc.start(now);
      osc.stop(now + 0.78);
    } catch (_) {}
  }

  // ==================== 本地存储 ====================
  function loadAll() {
    try {
      const prefs = JSON.parse(localStorage.getItem(KEY_PREFS) || '{}');
      if (prefs.theme === 'night' || prefs.theme === 'day') state.theme = prefs.theme;
      if (prefs.partnerName) state.partnerName = prefs.partnerName;
      if (typeof prefs.partnerPhone === 'string') state.partnerPhone = prefs.partnerPhone;
      if (typeof prefs.medMemo === 'string') state.medMemo = prefs.medMemo;
    } catch (_) {}

    try {
      const recs = JSON.parse(localStorage.getItem(KEY_RECORDS) || '{}');
      if (recs && typeof recs === 'object') state.records = recs;
    } catch (_) {}

    try {
      const v = JSON.parse(localStorage.getItem(KEY_VAULT) || '[]');
      if (Array.isArray(v)) state.vault = v;
    } catch (_) {}

    try {
      const caps = JSON.parse(localStorage.getItem(KEY_CAPSULES) || '{}');
      if (Array.isArray(caps.custom)) state.customCapsules = caps.custom;
      if (Array.isArray(caps.favs)) state.favCapsules = caps.favs;
    } catch (_) {}

    try {
      const plan = JSON.parse(localStorage.getItem(KEY_PLAN) || 'null');
      if (plan && typeof plan === 'object') state.safetyPlan = { ...DATA.DEFAULT_SAFETY_PLAN, ...plan };
    } catch (_) {}

    try {
      const wk = JSON.parse(localStorage.getItem(KEY_WEEKLY) || 'null');
      if (wk && wk.weekKey === getWeekKey()) state.weeklySeal = wk;
    } catch (_) {}

    const todayKey = getTodayKey();
    if (state.records[todayKey]) {
      const r = state.records[todayKey];
      state.todayDraft = {
        restDay: !!r.restDay,
        tier: r.tier || 'normal',
        mood: r.mood || 'calm',
        energyScore: typeof r.energyScore === 'number' ? r.energyScore : 6,
        sleep: typeof r.sleep === 'number' ? r.sleep : 7.5,
        wakeOnTime: !!r.wakeOnTime,
        med: r.med || 'recovery',
        lawMin: typeof r.lawMin === 'number' ? r.lawMin : 0,
        sideEffects: Array.isArray(r.sideEffects) ? [...r.sideEffects] : [],
        anchors: r.anchors ? { ...r.anchors } : {},
        note: r.note || ''
      };
    }
  }

  function savePrefs() {
    try {
      localStorage.setItem(KEY_PREFS, JSON.stringify({
        theme: state.theme,
        partnerName: state.partnerName,
        partnerPhone: state.partnerPhone,
        medMemo: state.medMemo
      }));
    } catch (_) {}
  }
  function saveRecords() { try { localStorage.setItem(KEY_RECORDS, JSON.stringify(state.records)); } catch (_) {} }
  function saveVault() { try { localStorage.setItem(KEY_VAULT, JSON.stringify(state.vault)); } catch (_) {} }
  function saveCapsules() { try { localStorage.setItem(KEY_CAPSULES, JSON.stringify({ custom: state.customCapsules, favs: state.favCapsules })); } catch (_) {} }
  function savePlan() { try { localStorage.setItem(KEY_PLAN, JSON.stringify(state.safetyPlan)); } catch (_) {} }
  function saveWeekly() { try { localStorage.setItem(KEY_WEEKLY, JSON.stringify(state.weeklySeal)); } catch (_) {} }

  // ==================== 主题与导航 ====================
  function applyTheme() {
    const isNight = state.theme === 'night';
    document.documentElement.classList.remove('boot-night');
    document.body.classList.toggle('theme-night', isNight);
    const icon = document.getElementById('theme-icon');
    if (icon) icon.textContent = isNight ? '☀' : '☾';
    const meta = document.querySelector('meta[name="theme-color"]');
    if (meta) meta.setAttribute('content', isNight ? '#11191d' : '#f7f4ee');
    if (state.view === 'report') renderReportView();
  }

  function switchView(viewName) {
    state.view = viewName;
    if (viewName !== 'rescue') {
      if (state.breathRunning) stopBreathing();
      if (state.start5Running) stopStart5Timer(false);
    }
    document.querySelectorAll('.nav-tab').forEach(tab => {
      tab.classList.toggle('active', tab.dataset.view === viewName);
    });
    document.querySelectorAll('.view-section').forEach(sec => {
      const on = sec.id === `view-${viewName}`;
      sec.hidden = !on;
      sec.classList.toggle('active', on);
    });
    if (viewName === 'today') renderTodayView();
    if (viewName === 'rescue') renderRescueView();
    if (viewName === 'notes') renderNotesView();
    if (viewName === 'report') renderReportView();
    if (viewName === 'safety') renderSafetyView();
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }

  function syncPartnerEchoes() {
    const name = state.partnerName || '男朋友';
    document.querySelectorAll('.partner-name-echo').forEach(el => { el.textContent = name; });
  }

  // ==================== 视图 1：今日港湾 ====================
  function getGreetingByHour() {
    const h = new Date().getHours();
    if (h >= 5 && h < 11) return ['早安大宝，稳稳醒来就好', '普通日法考 2 小时就是 100 分，先好好吃顿早饭再说。'];
    if (h >= 11 && h < 14) return ['午安大宝，记得好好吃顿热乎饭', '上午辛苦了，允许自己午休放空充充电。'];
    if (h >= 14 && h < 19) return ['下午好大宝，今天节奏舒服吗', '不管今天是低能量日还是普通日，系统都在稳稳托着你。'];
    if (h >= 19 && h < 23) return ['晚上好大宝，慢慢把今天收尾吧', '学完就心安理得合上书，今晚记得按时关灯休息哦。'];
    return ['夜深了大宝，睡不着也没关系', '不要看时间焦虑，去「温柔急救」跟着光圈慢呼吸一会儿，我在陪你。'];
  }

  function renderGentleAlert() {
    const box = document.getElementById('gentle-alert');
    if (!box) return;
    const d = state.todayDraft;
    if (d.restDay) { box.hidden = true; return; }
    let msg = '';
    if (d.sleep <= 5 && (d.mood === 'high1' || d.mood === 'mixed' || d.tier === 'high' || d.energyScore >= 8)) {
      msg = `🌙 48 小时温柔护航提醒：昨晚睡得很少（${d.sleep} 小时）同时感觉精力偏高或思绪偏快。按你定好的 48 小时规则，今天先按「普通日」节奏走、不加量不熬夜，有新点子先锁进「寄存箱」哦。`;
    } else if (d.mood === 'low2' || d.tier === 'low') {
      msg = '🌧 低能量日温柔抱抱：今天只需 5～20 分钟最熟悉的法考材料即算保底，插画、写作、其他目标全部免责。连 5 分钟都不想看时，点上方「无系统日」安心休息也完全没问题。';
    } else if (d.mood === 'mixed') {
      msg = '🌪 辛苦啦：心里沉重又停不下来时别逼自己硬想，去「温柔急救」做 1 分钟慢呼吸把大脑切到静音吧。';
    } else if (state.medMemo) {
      msg = `🌿 轻柔备忘：${state.medMemo}`;
    }
    if (msg) {
      box.textContent = msg;
      box.hidden = false;
    } else {
      box.hidden = true;
    }
  }

  function renderLawFeedback() {
    const min = Number(state.todayDraft.lawMin) || 0;
    const tier = state.todayDraft.tier || 'normal';
    document.getElementById('law-min-display').textContent = min >= 60
      ? `${min} 分钟（${(min / 60).toFixed(min % 60 === 0 ? 0 : 1)} 小时）`
      : `${min} 分钟`;
    const inp = document.getElementById('law-min-input');
    if (inp && document.activeElement !== inp) inp.value = min ? String(min) : '';

    document.querySelectorAll('.law-chip').forEach(b => {
      b.classList.toggle('selected', Number(b.dataset.lmin) === min);
    });

    const banner = document.getElementById('law-praise-banner');
    if (!banner) return;
    let txt = '';
    if (min >= 240) {
      txt = '🌿 已达到 4 小时高能量封顶线！到点停止是最负责的自我保护，现在请痛痛快快合上书去运动、画画或休息吧。';
    } else if (tier === 'normal' && min >= 120) {
      txt = '✦ 普通日法考满 2 小时达成！今天已经是实打实的 100 分满分，禁止追加“其实还应该再学一点”哦，去享受生活吧 🌿';
    } else if (tier === 'low' && min >= 5) {
      txt = '🌱 低能量日保底已完成，系统没有归零！今天已经稳稳过关，请完全心安理得地去休息、吃饭和睡觉。';
    } else if (tier === 'high' && min >= 120) {
      txt = '✨ 状态很好，已经完成今日核心 2 小时！记得 4 小时封顶、不熬夜，也别趁兴奋宣布新大计划哦。';
    }
    if (txt) {
      banner.textContent = txt;
      banner.hidden = false;
    } else {
      banner.hidden = true;
    }
  }

  function renderTodayView() {
    syncPartnerEchoes();
    document.getElementById('today-date-str').textContent = formatDateCN();
    const [gTitle, gSub] = getGreetingByHour();
    document.getElementById('today-greeting').textContent = gTitle;
    document.getElementById('today-whisper').textContent = gSub;

    const todayKey = getTodayKey();
    document.getElementById('today-saved-badge').hidden = !state.records[todayKey];

    // 无系统日模式
    const isRest = !!state.todayDraft.restDay;
    const restBtn = document.getElementById('btn-rest-day');
    restBtn.classList.toggle('active', isRest);
    restBtn.textContent = isRest ? '☁ 今日无系统日中' : '☁ 开启今日无系统日';
    document.getElementById('rest-day-card').hidden = !isRest;
    document.getElementById('today-log-card').hidden = isRest;

    // 1. 三档日
    const tierGrid = document.getElementById('tier-grid');
    tierGrid.innerHTML = DATA.DAY_TIERS.map(t => `
      <button type="button" class="tier-btn ${state.todayDraft.tier === t.id ? 'selected' : ''}" data-tier="${t.id}">
        <span class="t-icon">${t.icon}</span>
        <span class="t-name">${t.label}</span>
        <span class="t-goal">${t.id === 'low' ? '5–20m 保底' : (t.id === 'normal' ? '2h=100分' : '封顶 4h')}</span>
      </button>
    `).join('');
    const curTier = DATA.DAY_TIERS.find(x => x.id === state.todayDraft.tier) || DATA.DAY_TIERS[1];
    document.getElementById('tier-hint-box').textContent = `${curTier.icon} ${curTier.label}：${curTier.hint}`;
    tierGrid.querySelectorAll('.tier-btn').forEach(btn => {
      btn.addEventListener('click', () => {
        state.todayDraft.tier = btn.dataset.tier;
        renderTodayView();
      });
    });

    // 2. 情绪 5 档
    const moodGrid = document.getElementById('mood-grid');
    moodGrid.innerHTML = DATA.MOODS.map(m => `
      <button type="button" class="mood-btn ${state.todayDraft.mood === m.id ? 'selected' : ''}" data-mood="${m.id}">
        <span class="m-icon">${m.icon}</span>
        <span class="m-label">${m.short}</span>
      </button>
    `).join('');
    moodGrid.querySelectorAll('.mood-btn').forEach(btn => {
      btn.addEventListener('click', () => {
        state.todayDraft.mood = btn.dataset.mood;
        if (state.todayDraft.mood === 'low2') state.todayDraft.tier = 'low';
        else if (state.todayDraft.mood === 'high1') state.todayDraft.tier = 'high';
        renderTodayView();
      });
    });
    const mObj = DATA.MOODS.find(x => x.id === state.todayDraft.mood);
    const fb = document.getElementById('mood-feedback');
    if (fb && mObj) {
      fb.textContent = `${mObj.icon} ${mObj.label}：${mObj.gentleNote}`;
      fb.hidden = false;
    }

    // 3. 能量评分 & 睡眠滑块
    document.getElementById('energy-score-slider').value = state.todayDraft.energyScore;
    document.getElementById('energy-score-display').textContent = `${state.todayDraft.energyScore} / 10`;
    document.getElementById('sleep-slider').value = state.todayDraft.sleep;
    document.getElementById('sleep-val-display').textContent = `${state.todayDraft.sleep} 小时`;

    // 4. 起床锚点 & 医嘱状态
    document.getElementById('btn-wake-anchor').classList.toggle('selected', !!state.todayDraft.wakeOnTime);
    document.querySelectorAll('.med-pill[data-med]').forEach(btn => {
      btn.classList.toggle('selected', state.todayDraft.med === btn.dataset.med);
    });

    // 5. 法考分钟快捷胶囊
    const lawWrap = document.getElementById('law-chips');
    lawWrap.innerHTML = DATA.LAW_QUICK_MINS.map(it => `
      <button type="button" class="law-chip ${Number(state.todayDraft.lawMin) === it.val ? 'selected' : ''}" data-lmin="${it.val}">${it.label}</button>
    `).join('');
    lawWrap.querySelectorAll('.law-chip').forEach(btn => {
      btn.addEventListener('click', () => {
        state.todayDraft.lawMin = Number(btn.dataset.lmin);
        renderLawFeedback();
      });
    });
    renderLawFeedback();

    // 6. 身体/波动小信号
    const seWrap = document.getElementById('side-effect-chips');
    seWrap.innerHTML = DATA.SIDE_EFFECT_TAGS.map(tag => `
      <button type="button" class="tag-chip ${state.todayDraft.sideEffects.includes(tag) ? 'selected' : ''}" data-se="${tag}">${tag}</button>
    `).join('');
    seWrap.querySelectorAll('.tag-chip').forEach(btn => {
      btn.addEventListener('click', () => {
        const tag = btn.dataset.se;
        const idx = state.todayDraft.sideEffects.indexOf(tag);
        if (idx >= 0) state.todayDraft.sideEffects.splice(idx, 1);
        else state.todayDraft.sideEffects.push(tag);
        btn.classList.toggle('selected');
      });
    });
    document.getElementById('today-note-input').value = state.todayDraft.note || '';

    // 7. 4 个基本盘星灯 & 信号灯
    renderAnchors();
    renderSignals();
    renderGentleAlert();
  }

  function renderAnchors() {
    const grid = document.getElementById('anchors-grid');
    let litCount = 0;
    grid.innerHTML = DATA.ANCHORS.map(a => {
      const lit = !!state.todayDraft.anchors[a.id];
      if (lit) litCount++;
      return `
        <button type="button" class="anchor-tile ${lit ? 'lit' : ''}" data-anchor="${a.id}">
          <span class="a-icon">${a.icon}</span>
          <span class="a-label">${a.label}</span>
        </button>
      `;
    }).join('');
    document.getElementById('anchor-count').textContent = `${litCount} / ${DATA.ANCHORS.length}`;
    grid.querySelectorAll('.anchor-tile').forEach(btn => {
      btn.addEventListener('click', () => {
        const id = btn.dataset.anchor;
        state.todayDraft.anchors[id] = !state.todayDraft.anchors[id];
        if (id === 'wake') {
          state.todayDraft.wakeOnTime = !!state.todayDraft.anchors.wake;
          document.getElementById('btn-wake-anchor').classList.toggle('selected', state.todayDraft.wakeOnTime);
        }
        renderAnchors();
        saveTodayRecord(true);
      });
    });
  }

  function renderSignals() {
    const sigWrap = document.getElementById('signals-list');
    sigWrap.innerHTML = DATA.PARTNER_SIGNALS.map((s, idx) => `
      <button type="button" class="signal-btn" data-sig-idx="${idx}">
        <span class="signal-tag">✦ ${escapeHtml(s.tag)} · 轻点复制</span>
        <span class="signal-text">${escapeHtml(s.text)}</span>
      </button>
    `).join('');
    sigWrap.querySelectorAll('.signal-btn').forEach(btn => {
      btn.addEventListener('click', async () => {
        const item = DATA.PARTNER_SIGNALS[Number(btn.dataset.sigIdx)];
        if (!item) return;
        const ok = await copyTextSafe(item.text);
        showToast(ok ? `已复制小信号，直接粘贴发微信给${state.partnerName || '男朋友'}就好 💌` : '请长按文字复制发送');
      });
    });
  }

  function saveTodayRecord(silent = false) {
    const todayKey = getTodayKey();
    const noteEl = document.getElementById('today-note-input');
    if (noteEl) state.todayDraft.note = noteEl.value.trim();
    state.records[todayKey] = {
      date: todayKey,
      restDay: !!state.todayDraft.restDay,
      tier: state.todayDraft.tier,
      mood: state.todayDraft.mood,
      energyScore: Number(state.todayDraft.energyScore),
      sleep: Number(state.todayDraft.sleep),
      wakeOnTime: !!state.todayDraft.wakeOnTime,
      med: state.todayDraft.med,
      lawMin: Number(state.todayDraft.lawMin) || 0,
      sideEffects: [...state.todayDraft.sideEffects],
      anchors: { ...state.todayDraft.anchors },
      note: state.todayDraft.note,
      updatedAt: Date.now()
    };
    saveRecords();
    document.getElementById('today-saved-badge').hidden = false;
    renderGentleAlert();
    if (!silent) showToast('已稳稳记下今天的三行记录，不评判、不内耗 🌿');
  }

  // ==================== 视图 2：温柔急救箱（低谷 / 5 分钟防恐慌启动 / 亢奋降速） ====================
  function getAllCapsules() {
    return [...state.customCapsules, ...DATA.DEFAULT_CAPSULES];
  }

  function pickRandomCapsule(prev) {
    const all = getAllCapsules();
    if (all.length <= 1) return all[0] || '';
    const pool = all.filter(x => x !== prev);
    return pool[Math.floor(Math.random() * pool.length)];
  }

  function renderRescueView() {
    document.querySelectorAll('.rescue-tab').forEach(btn => {
      btn.classList.toggle('active', btn.dataset.rescue === state.rescueTab);
    });
    document.getElementById('rescue-panel-low').hidden = state.rescueTab !== 'low';
    document.getElementById('rescue-panel-start5').hidden = state.rescueTab !== 'start5';
    document.getElementById('rescue-panel-high').hidden = state.rescueTab !== 'high';

    if (!state.rescueCapsule) state.rescueCapsule = pickRandomCapsule('');
    document.getElementById('rescue-capsule-text').textContent = state.rescueCapsule;

    renderTinySteps();
    renderStart5UI();
    renderVault();
    renderGrounding();
  }

  function renderTinySteps() {
    const list = document.getElementById('tiny-steps-list');
    list.innerHTML = DATA.TINY_STEPS.map(st => {
      const done = !!state.tinyDone[st.id];
      return `
        <div class="tiny-item ${done ? 'done' : ''}" data-tiny="${st.id}" role="button" tabindex="0">
          <span class="tiny-check">✓</span>
          <span class="tiny-title">${escapeHtml(st.title)}</span>
        </div>
      `;
    }).join('');
    list.querySelectorAll('.tiny-item').forEach(el => {
      el.addEventListener('click', () => {
        const id = el.dataset.tiny;
        state.tinyDone[id] = !state.tinyDone[id];
        renderTinySteps();
        if (state.tinyDone[id]) {
          const item = DATA.TINY_STEPS.find(x => x.id === id);
          const box = document.getElementById('tiny-praise-box');
          if (box && item) {
            box.textContent = `🌿 ${item.praise}`;
            box.hidden = false;
          }
        }
      });
    });
  }

  // 5 分钟防恐慌启动器
  function formatClock(sec) {
    const m = Math.floor(sec / 60);
    const s = sec % 60;
    return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
  }

  function renderStart5UI() {
    document.getElementById('dread-before-slider').value = state.dreadBefore;
    document.getElementById('dread-before-val').textContent = `${state.dreadBefore} / 10`;
    document.getElementById('dread-after-slider').value = state.dreadAfter;
    document.getElementById('dread-after-val').textContent = `${state.dreadAfter} / 10`;
    document.getElementById('start5-clock').textContent = formatClock(state.start5RemainSec);
    updateStart5ResultMsg();
  }

  function updateStart5ResultMsg() {
    const msgEl = document.getElementById('start5-result-msg');
    if (!msgEl) return;
    const diff = state.dreadBefore - state.dreadAfter;
    if (diff > 0) {
      msgEl.textContent = `🌿 真实证据：畏难分从 ${state.dreadBefore} 分降到了 ${state.dreadAfter} 分（下降了 ${diff} 分）！看，最难的只是启动前那一下。现在可以停，也可以顺着惯性继续，绝对禁止评价“还不够”！`;
    } else {
      msgEl.textContent = `🌿 就算畏难分还在 ${state.dreadAfter} 分，你依然在带着恐慌的情况下完成了 5 分钟启动——系统未归零，现在完全可以心安理得地停下来休息！`;
    }
  }

  function startStart5Timer() {
    if (state.start5RemainSec <= 0) state.start5RemainSec = 300;
    state.start5Running = true;
    document.getElementById('btn-start5-toggle').textContent = '⏸ 暂停倒计时';
    document.getElementById('start5-status').textContent = '正在稳稳完成这 5 分钟… 不要看倒计时焦虑，5 分钟后想停就停';
    clearInterval(state.start5Timer);
    state.start5Timer = setInterval(() => {
      state.start5RemainSec--;
      document.getElementById('start5-clock').textContent = formatClock(Math.max(0, state.start5RemainSec));
      if (state.start5RemainSec <= 0) {
        stopStart5Timer(true);
      }
    }, 1000);
  }

  function stopStart5Timer(completed = false) {
    state.start5Running = false;
    clearInterval(state.start5Timer);
    state.start5Timer = null;
    const btn = document.getElementById('btn-start5-toggle');
    if (btn) btn.textContent = completed ? '↻ 再来一个 5 分钟' : '▶ 继续 5 分钟启动';
    if (completed) {
      playSoftBreathTone(392.0);
      document.getElementById('start5-status').textContent = '✦ 5 分钟启动完成！你已经战胜了最难的启动阻力！';
      document.getElementById('start5-after-box').hidden = false;
      updateStart5ResultMsg();
      showToast('✦ 5 分钟启动实验完成！给自己打个结束后畏难分吧');
    }
  }

  function renderGrounding() {
    const list = document.getElementById('grounding-list');
    list.innerHTML = DATA.GROUNDING_STEPS.map(g => {
      const done = !!state.groundDone[g.num];
      return `
        <div class="ground-item ${done ? 'done' : ''}" data-gnum="${g.num}" role="button" tabindex="0">
          <span class="tiny-check">${done ? '✓' : g.num}</span>
          <div>
            <div class="tiny-title">${escapeHtml(g.title)}</div>
            <div class="ground-hint">${escapeHtml(g.hint)}</div>
          </div>
        </div>
      `;
    }).join('');
    list.querySelectorAll('.ground-item').forEach(el => {
      el.addEventListener('click', () => {
        const k = el.dataset.gnum;
        state.groundDone[k] = !state.groundDone[k];
        renderGrounding();
        if (DATA.GROUNDING_STEPS.every(x => state.groundDone[x.num])) {
          showToast('太棒了，你已经把自己稳稳接回当下啦 🍃');
        }
      });
    });
  }

  const BREATH_PLANS = {
    box: [
      { cls: 'inhale', label: '慢慢吸气', sec: 4, freq: 261.6 },
      { cls: 'hold', label: '轻柔屏息', sec: 4, freq: 329.6 },
      { cls: 'exhale', label: '缓缓呼出', sec: 4, freq: 220.0 },
      { cls: 'exhale', label: '静静放松', sec: 4, freq: 196.0 }
    ],
    478: [
      { cls: 'inhale', label: '用鼻慢慢吸气', sec: 4, freq: 261.6 },
      { cls: 'hold', label: '轻柔屏息', sec: 7, freq: 329.6 },
      { cls: 'exhale', label: '缓缓长长呼出', sec: 8, freq: 196.0 }
    ]
  };

  function startBreathing() {
    stopBreathing();
    state.breathRunning = true;
    state.breathPhaseIdx = 0;
    document.getElementById('btn-breath-toggle').textContent = '⏸ 暂停呼吸';
    runBreathPhase();
  }

  function runBreathPhase() {
    if (!state.breathRunning) return;
    const plan = BREATH_PLANS[state.breathMode] || BREATH_PLANS.box;
    const step = plan[state.breathPhaseIdx % plan.length];
    state.breathSecLeft = step.sec;
    const ring = document.getElementById('breath-ring');
    ring.className = `breath-ring-outer ${step.cls}`;
    ring.style.transitionDuration = `${Math.max(1.2, step.sec - 0.2)}s`;
    document.getElementById('breath-phase').textContent = step.label;
    document.getElementById('breath-sec').textContent = `${state.breathSecLeft} 秒`;
    playSoftBreathTone(step.freq);

    clearInterval(state.breathTimer);
    state.breathTimer = setInterval(() => {
      state.breathSecLeft--;
      if (state.breathSecLeft <= 0) {
        clearInterval(state.breathTimer);
        state.breathPhaseIdx++;
        runBreathPhase();
      } else {
        document.getElementById('breath-sec').textContent = `${state.breathSecLeft} 秒`;
      }
    }, 1000);
  }

  function stopBreathing() {
    state.breathRunning = false;
    clearInterval(state.breathTimer);
    state.breathTimer = null;
    const ring = document.getElementById('breath-ring');
    if (ring) ring.className = 'breath-ring-outer';
    const ph = document.getElementById('breath-phase');
    const sc = document.getElementById('breath-sec');
    const btn = document.getElementById('btn-breath-toggle');
    if (ph) ph.textContent = '准备好了吗';
    if (sc) sc.textContent = '轻点下方开始';
    if (btn) btn.textContent = '▶ 开始 1 分钟慢呼吸';
  }

  function renderVault() {
    const list = document.getElementById('vault-list');
    if (!state.vault.length) {
      list.innerHTML = `<div class="empty-hint">寄存箱空空的很安静～ 突然冲动想加新目标、网购或熬夜大干一场时，先锁在这里冷静 24～48 小时吧。</div>`;
      return;
    }
    const now = Date.now();
    const COOL_MS = 24 * 60 * 60 * 1000;
    list.innerHTML = state.vault.map(item => {
      const remain = COOL_MS - (now - item.createdAt);
      const ready = remain <= 0;
      const meta = ready
        ? '✓ 已满 24 小时冷静期！现在你还想做这件事吗？'
        : `🧊 冷静倒计时：还剩 ${Math.floor(remain / 3600000)} 小时 ${Math.max(1, Math.floor((remain % 3600000) / 60000))} 分钟（好点子不会跑）`;
      return `
        <div class="vault-item">
          <div class="vault-main">
            <div class="vault-text">${escapeHtml(item.text)}</div>
            <div class="vault-meta ${ready ? 'ready' : ''}">${meta}</div>
          </div>
          <button type="button" class="btn-mini subtle" data-vdel="${item.id}">${ready ? '和平释放' : '不想做了'}</button>
        </div>
      `;
    }).join('');
    list.querySelectorAll('[data-vdel]').forEach(btn => {
      btn.addEventListener('click', () => {
        state.vault = state.vault.filter(x => x.id !== btn.dataset.vdel);
        saveVault();
        renderVault();
        showToast('已从寄存箱轻轻放下，给自己点个赞 🌿');
      });
    });
  }

  // ==================== 视图 3：暖心胶囊罐 & 安全计划 ====================
  function renderNotesView() {
    syncPartnerEchoes();
    const all = getAllCapsules();
    document.getElementById('capsule-total').textContent = all.length;
    if (!state.currentCapsule) state.currentCapsule = pickRandomCapsule('');
    document.getElementById('jar-quote').textContent = state.currentCapsule;

    const isFav = state.favCapsules.includes(state.currentCapsule);
    const favBtn = document.getElementById('btn-fav-capsule');
    favBtn.textContent = isFav ? '♥ 已收藏这句' : '♡ 收藏这句';
    favBtn.classList.toggle('active', isFav);

    const favWrap = document.getElementById('fav-capsules-wrap');
    const favList = document.getElementById('fav-list');
    if (state.favCapsules.length > 0) {
      favWrap.hidden = false;
      favList.innerHTML = state.favCapsules.map((txt, idx) => `
        <div class="fav-item">
          <span>${escapeHtml(txt)}</span>
          <button type="button" class="btn-mini subtle" data-unfav="${idx}">移除</button>
        </div>
      `).join('');
      favList.querySelectorAll('[data-unfav]').forEach(btn => {
        btn.addEventListener('click', () => {
          state.favCapsules.splice(Number(btn.dataset.unfav), 1);
          saveCapsules();
          renderNotesView();
        });
      });
    } else {
      favWrap.hidden = true;
    }

    document.getElementById('plan-low-signs').value = state.safetyPlan.lowSigns || '';
    document.getElementById('plan-high-signs').value = state.safetyPlan.highSigns || '';
    document.getElementById('plan-partner-help').value = state.safetyPlan.partnerHelp || '';
    document.getElementById('plan-comfort-list').value = state.safetyPlan.comfortList || '';
  }

  // ==================== 视图 4：复诊节律图 & 防反刍周复盘 ====================
  function getRecentDates(days) {
    const out = [];
    const today = new Date();
    for (let i = days - 1; i >= 0; i--) {
      const d = new Date(today);
      d.setDate(today.getDate() - i);
      const key = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
      out.push({ key, label: `${d.getMonth() + 1}/${d.getDate()}` });
    }
    return out;
  }

  function computeReportMetrics(dates) {
    const entries = dates.map(d => state.records[d.key]).filter(Boolean);
    const active = entries.filter(r => !r.restDay);
    const count = active.length;
    const avgSleep = count ? (active.reduce((s, r) => s + (Number(r.sleep) || 0), 0) / count).toFixed(1) : '--';
    const avgEnergy = count ? (active.reduce((s, r) => s + (typeof r.energyScore === 'number' ? r.energyScore : 6), 0) / count).toFixed(1) : '--';
    const wakePct = count ? `${Math.round((active.filter(r => r.wakeOnTime).length / count) * 100)}%` : '--';
    const totalLawHrs = (active.reduce((s, r) => s + (Number(r.lawMin) || 0), 0) / 60).toFixed(1);
    const lowSleepDays = active.filter(r => typeof r.sleep === 'number' && r.sleep < 5.5).length;
    const moodCount = { low2: 0, low1: 0, calm: 0, high1: 0, mixed: 0 };
    const sideEffectFreq = {};
    const notes = [];
    active.forEach(r => {
      if (moodCount[r.mood] !== undefined) moodCount[r.mood]++;
      (r.sideEffects || []).forEach(se => { sideEffectFreq[se] = (sideEffectFreq[se] || 0) + 1; });
      if (r.note) notes.push(`${r.date.slice(5)}：${r.note}`);
    });
    return { entries, count, avgSleep, avgEnergy, wakePct, totalLawHrs, lowSleepDays, moodCount, sideEffectFreq, notes };
  }

  function drawRhythmChartOnCanvas(canvas, dates, isDark) {
    const ctx = canvas.getContext('2d');
    const W = canvas.width;
    const H = canvas.height;
    ctx.clearRect(0, 0, W, H);

    const bg = isDark ? '#141e22' : '#fcfaf5';
    const gridCol = isDark ? 'rgba(184,216,198,0.14)' : 'rgba(107,143,123,0.16)';
    const txtCol = isDark ? '#a9bab1' : '#5e6b64';
    const sageCol = isDark ? '#8bb29c' : '#5c826d';
    const lavCol = isDark ? '#b4a3c7' : '#8c78a3';
    const warnCol = '#cf8c72';
    const fontMain = '"PingFang SC", "Microsoft YaHei", sans-serif';

    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, W, H);

    const padL = 62, padR = 24;
    const plotW = W - padL - padR;

    const mTop = 34, mBot = 204;
    const moodLevels = [
      { val: 1, label: '偏高' },
      { val: 0, label: '平稳' },
      { val: -1, label: '偏低' },
      { val: -2, label: '低谷' }
    ];
    const moodToY = val => mTop + ((1 - val) / 3) * (mBot - mTop);

    ctx.font = `600 13px ${fontMain}`;
    ctx.fillStyle = sageCol;
    ctx.textAlign = 'left';
    ctx.fillText('情绪波动轨', padL, 20);

    ctx.font = `400 12px ${fontMain}`;
    ctx.textAlign = 'right';
    moodLevels.forEach(lv => {
      const y = moodToY(lv.val);
      ctx.strokeStyle = gridCol;
      ctx.lineWidth = lv.val === 0 ? 1.4 : 0.8;
      ctx.beginPath();
      ctx.moveTo(padL, y);
      ctx.lineTo(W - padR, y);
      ctx.stroke();
      ctx.fillStyle = txtCol;
      ctx.fillText(lv.label, padL - 10, y + 4);
    });

    const sTop = 252, sBot = 398;
    const sleepToY = h => sBot - (Math.min(14, Math.max(0, h)) / 14) * (sBot - sTop);

    ctx.font = `600 13px ${fontMain}`;
    ctx.fillStyle = sageCol;
    ctx.textAlign = 'left';
    ctx.fillText('每晚睡眠时长（小时）', padL, 238);

    const y9 = sleepToY(9), y7 = sleepToY(7);
    ctx.fillStyle = isDark ? 'rgba(139,178,156,0.14)' : 'rgba(107,143,123,0.13)';
    ctx.fillRect(padL, y9, plotW, y7 - y9);

    ctx.font = `400 12px ${fontMain}`;
    ctx.textAlign = 'right';
    [0, 5, 8, 12].forEach(hr => {
      const y = sleepToY(hr);
      ctx.strokeStyle = gridCol;
      ctx.lineWidth = 0.8;
      ctx.beginPath();
      ctx.moveTo(padL, y);
      ctx.lineTo(W - padR, y);
      ctx.stroke();
      ctx.fillStyle = txtCol;
      ctx.fillText(`${hr}h`, padL - 10, y + 4);
    });

    const n = dates.length;
    const stepX = plotW / Math.max(1, n);
    const barW = Math.max(6, Math.min(20, stepX * 0.56));
    const moodPts = [];

    dates.forEach((d, i) => {
      const cx = padL + stepX * (i + 0.5);
      const rec = state.records[d.key];
      const labelEvery = n > 18 ? 4 : 2;
      if (i % labelEvery === 0 || i === n - 1) {
        ctx.fillStyle = txtCol;
        ctx.font = `400 11px ${fontMain}`;
        ctx.textAlign = 'center';
        ctx.fillText(d.label, cx, H - 16);
      }
      if (!rec || rec.restDay) return;

      if (typeof rec.sleep === 'number') {
        const sy = sleepToY(rec.sleep);
        ctx.fillStyle = rec.sleep < 5.5 ? warnCol : (isDark ? 'rgba(139,178,156,0.72)' : 'rgba(107,143,123,0.68)');
        ctx.beginPath();
        ctx.roundRect(cx - barW / 2, sy, barW, sBot - sy, [4, 4, 0, 0]);
        ctx.fill();
      }
      const mObj = DATA.MOODS.find(x => x.id === rec.mood);
      if (mObj) {
        const yVal = rec.mood === 'mixed' ? -0.35 : mObj.score;
        moodPts.push({ x: cx, y: moodToY(yVal), mood: rec.mood, color: mObj.color });
      }
    });

    if (moodPts.length >= 2) {
      ctx.strokeStyle = sageCol;
      ctx.lineWidth = 2.4;
      ctx.beginPath();
      moodPts.forEach((pt, idx) => {
        if (idx === 0) ctx.moveTo(pt.x, pt.y);
        else ctx.lineTo(pt.x, pt.y);
      });
      ctx.stroke();
    }

    moodPts.forEach(pt => {
      ctx.save();
      if (pt.mood === 'mixed') {
        ctx.translate(pt.x, pt.y);
        ctx.rotate(Math.PI / 4);
        ctx.fillStyle = lavCol;
        ctx.fillRect(-5.5, -5.5, 11, 11);
      } else {
        ctx.fillStyle = pt.color;
        ctx.beginPath();
        ctx.arc(pt.x, pt.y, 5.2, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = bg;
        ctx.lineWidth = 1.6;
        ctx.stroke();
      }
      ctx.restore();
    });

    if (moodPts.length === 0) {
      ctx.fillStyle = txtCol;
      ctx.font = `400 14px ${fontMain}`;
      ctx.textAlign = 'center';
      ctx.fillText('在「今日港湾」记下第一天状态后，这里就会自动画出情绪与睡眠趋势 🌿', W / 2, (mTop + mBot) / 2);
    }
  }

  function renderReportView() {
    document.querySelectorAll('.range-pills .btn-mini').forEach(b => {
      b.classList.toggle('active', Number(b.dataset.range) === state.reportRange);
    });

    const dates = getRecentDates(state.reportRange);
    const stats = computeReportMetrics(dates);

    document.getElementById('report-stats-grid').innerHTML = `
      <div class="stat-box"><span class="stat-num">${stats.avgEnergy} / 10</span><span class="stat-lbl">平均能量评分</span></div>
      <div class="stat-box"><span class="stat-num">${stats.avgSleep} h</span><span class="stat-lbl">平均每晚睡眠</span></div>
      <div class="stat-box"><span class="stat-num">${stats.wakePct}</span><span class="stat-lbl">7:30起床达标</span></div>
      <div class="stat-box"><span class="stat-num">${stats.totalLawHrs} h</span><span class="stat-lbl">法考累计(${stats.count}天)</span></div>
    `;

    drawRhythmChartOnCanvas(document.getElementById('rhythm-canvas'), dates, state.theme === 'night');

    const seList = Object.entries(stats.sideEffectFreq)
      .sort((a, b) => b[1] - a[1])
      .map(([k, v]) => `${k}（${v}天）`)
      .join('、');
    const moodSummary = DATA.MOODS.map(m => `${m.short} ${stats.moodCount[m.id]}天`).join(' · ');

    document.getElementById('doctor-notes-box').innerHTML = `
      <strong>🩺 近 ${state.reportRange} 天复诊趋势摘要（只看趋势，不看某天发挥）：</strong><br />
      • 情绪分布：${moodSummary}（睡眠 &lt; 5.5h：${stats.lowSleepDays} 天）<br />
      • 睡眠/情绪小信号：${seList || '近期未记录明显异常波动信号'}<br />
      • 近期事实备注：${stats.notes.length ? escapeHtml(stats.notes.slice(-3).join(' ｜ ')) : '暂无文字备注'}
    `;

    // 周复盘关闭仪式状态
    const sealEcho = document.getElementById('weekly-seal-echo');
    const wkInp = document.getElementById('weekly-one-change');
    if (state.weeklySeal && state.weeklySeal.weekKey === getWeekKey()) {
      wkInp.value = state.weeklySeal.oneChange || '';
      sealEcho.textContent = '✓ 本周已复盘盖章，未解决的问题已记录，本周不再重审。';
    } else {
      sealEcho.textContent = '';
    }

    const histWrap = document.getElementById('history-list');
    const allSorted = Object.values(state.records).sort((a, b) => b.date.localeCompare(a.date));
    if (!allSorted.length) {
      histWrap.innerHTML = `<div class="empty-hint">还没有历史记录哦，先去「🌿 今日港湾」记下今天的三行事实吧～</div>`;
      return;
    }

    const tierMap = { low: '🌧 低能量日', normal: '🌿 普通日', high: '✨ 高能量日' };
    histWrap.innerHTML = allSorted.slice(0, 30).map(r => {
      if (r.restDay) {
        return `
          <div class="history-item">
            <div class="history-top">
              <span class="history-date">${formatDateCN(r.date)}</span>
              <button type="button" class="btn-mini subtle" data-hdel="${r.date}">删除</button>
            </div>
            <div class="history-badges"><span class="h-badge">☁ 无系统日 · 安心享受生活</span></div>
          </div>
        `;
      }
      const m = DATA.MOODS.find(x => x.id === r.mood) || DATA.MOODS[2];
      const seTxt = (r.sideEffects || []).length ? `信号：${r.sideEffects.join('、')}` : '';
      return `
        <div class="history-item">
          <div class="history-top">
            <span class="history-date">${formatDateCN(r.date)}</span>
            <button type="button" class="btn-mini subtle" data-hdel="${r.date}">删除</button>
          </div>
          <div class="history-badges">
            ${tierMap[r.tier] ? `<span class="h-badge">${tierMap[r.tier]}</span>` : ''}
            <span class="h-badge">${m.icon} ${m.label}</span>
            <span class="h-badge">能量 ${r.energyScore ?? 6}/10</span>
            <span class="h-badge">🌙 睡 ${r.sleep}h</span>
            ${r.wakeOnTime ? `<span class="h-badge">☀ 7:30达标</span>` : ''}
            ${r.lawMin ? `<span class="h-badge">📚 法考 ${r.lawMin}m</span>` : ''}
            ${seTxt ? `<span class="h-badge">${escapeHtml(seTxt)}</span>` : ''}
          </div>
          ${r.note ? `<div class="history-note">📝 ${escapeHtml(r.note)}</div>` : ''}
        </div>
      `;
    }).join('');

    histWrap.querySelectorAll('[data-hdel]').forEach(btn => {
      btn.addEventListener('click', () => {
        delete state.records[btn.dataset.hdel];
        saveRecords();
        renderReportView();
        showToast('已删除该日记录');
      });
    });
  }

  function exportDoctorReportImage() {
    const dates = getRecentDates(state.reportRange);
    const stats = computeReportMetrics(dates);

    const W = 900;
    const notesToShow = stats.notes.slice(-6);
    const H = 990 + notesToShow.length * 32;
    const canvas = document.createElement('canvas');
    canvas.width = W;
    canvas.height = H;
    const ctx = canvas.getContext('2d');
    const fontMain = '"PingFang SC", "Microsoft YaHei", sans-serif';

    ctx.fillStyle = '#f7f4ee';
    ctx.fillRect(0, 0, W, H);
    ctx.strokeStyle = '#6b8f7b';
    ctx.lineWidth = 2;
    ctx.strokeRect(24, 24, W - 48, H - 48);

    ctx.fillStyle = '#466957';
    ctx.font = `600 32px ${fontMain}`;
    ctx.textAlign = 'center';
    ctx.fillText(`恢复期情绪与睡眠复诊参考图（近 ${state.reportRange} 天）`, W / 2, 86);

    ctx.fillStyle = '#59655f';
    ctx.font = `400 18px ${fontMain}`;
    ctx.fillText(`大宝的安心小港湾 · 统计区间：${dates[0].key} 至 ${dates[dates.length - 1].key}`, W / 2, 122);

    const cards = [
      [`${stats.avgEnergy} / 10`, '平均能量总分'],
      [`${stats.avgSleep} 小时`, '平均每晚睡眠'],
      [stats.wakePct, '7:30 起床锚点达标'],
      [`${stats.lowSleepDays} 天`, '睡眠 < 5.5h 天数']
    ];
    cards.forEach(([num, lbl], i) => {
      const cw = 186, gap = 16;
      const sx = 54 + i * (cw + gap);
      ctx.fillStyle = '#fffdfa';
      ctx.strokeStyle = '#d8dfd8';
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      ctx.roundRect(sx, 150, cw, 82, 12);
      ctx.fill();
      ctx.stroke();

      ctx.fillStyle = '#466957';
      ctx.font = `700 25px ${fontMain}`;
      ctx.textAlign = 'center';
      ctx.fillText(num, sx + cw / 2, 192);
      ctx.fillStyle = '#73827a';
      ctx.font = `400 15px ${fontMain}`;
      ctx.fillText(lbl, sx + cw / 2, 218);
    });

    const chartCanvas = document.createElement('canvas');
    chartCanvas.width = 792;
    chartCanvas.height = 450;
    drawRhythmChartOnCanvas(chartCanvas, dates, false);
    ctx.drawImage(chartCanvas, 54, 256);
    ctx.strokeStyle = '#d8dfd8';
    ctx.strokeRect(54, 256, 792, 450);

    let y = 748;
    ctx.textAlign = 'left';
    ctx.fillStyle = '#466957';
    ctx.font = `600 20px ${fontMain}`;
    ctx.fillText('一、情绪分布、作息与波动信号汇总', 54, y);
    y += 34;

    ctx.fillStyle = '#2c3430';
    ctx.font = `400 17px ${fontMain}`;
    ctx.fillText(DATA.MOODS.map(m => `${m.label}：${stats.moodCount[m.id]}天`).join('  |  '), 54, y);
    y += 32;

    const seLine = Object.entries(stats.sideEffectFreq)
      .sort((a, b) => b[1] - a[1])
      .map(([k, v]) => `${k}(${v}天)`).join('、') || '近期未记录明显异常波动信号';
    ctx.fillText(`睡眠/情绪信号：${seLine}  ·  法考累计：${stats.totalLawHrs} 小时`, 54, y);
    y += 46;

    ctx.fillStyle = '#466957';
    ctx.font = `600 20px ${fontMain}`;
    ctx.fillText('二、近期日常事实备注（供医生参考）', 54, y);
    y += 32;

    ctx.fillStyle = '#45514b';
    ctx.font = `400 16px ${fontMain}`;
    if (!notesToShow.length) {
      ctx.fillText('暂无文字备注。', 54, y);
    } else {
      notesToShow.forEach(line => {
        ctx.fillText(`• ${line.length > 46 ? line.slice(0, 46) + '…' : line}`, 54, y);
        y += 30;
      });
    }

    ctx.textAlign = 'center';
    ctx.fillStyle = '#87938c';
    ctx.font = `400 14px ${fontMain}`;
    ctx.fillText('本图由「大宝的安心小港湾」本地生成，仅作复诊沟通参考，请遵精神科医嘱治疗', W / 2, H - 46);

    state.lastReportPng = canvas.toDataURL('image/png');
    document.getElementById('report-preview-img').src = state.lastReportPng;
    document.getElementById('report-modal').hidden = false;
  }

  // ==================== 视图 5：安全角落 & 设置 ====================
  function renderSafetyView() {
    const name = state.partnerName || '男朋友';
    const phone = (state.partnerPhone || '').trim();
    document.getElementById('partner-call-title').textContent = `呼叫首选陪伴人（${name}）`;
    const btn = document.getElementById('btn-call-partner');
    const desc = document.getElementById('partner-call-desc');
    if (phone) {
      desc.textContent = `点击立刻拨打 ${phone}，难受时不用犹豫`;
      btn.textContent = `📞 拨打给${name}`;
      btn.href = `tel:${phone.replace(/[^0-9+*#]/g, '')}`;
    } else {
      desc.textContent = '在下方填好他的手机号后，难受时点这里 1 秒就能拨通';
      btn.textContent = '先去填号码';
      btn.href = '#partner-settings';
    }

    document.getElementById('set-partner-name').value = state.partnerName || '';
    document.getElementById('set-partner-phone').value = state.partnerPhone || '';
    document.getElementById('set-med-memo').value = state.medMemo || '';
  }

  function exportJsonBackup() {
    const payload = {
      app: 'dabao-safe-harbor',
      version: '2.0',
      exportedAt: new Date().toISOString(),
      prefs: { theme: state.theme, partnerName: state.partnerName, partnerPhone: state.partnerPhone, medMemo: state.medMemo },
      records: state.records,
      vault: state.vault,
      customCapsules: state.customCapsules,
      favCapsules: state.favCapsules,
      safetyPlan: state.safetyPlan,
      weeklySeal: state.weeklySeal
    };
    const blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `大宝安心小港湾备份_${getTodayKey()}.json`;
    a.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
    showToast(`已导出完整备份（含 ${Object.keys(state.records).length} 天记录）🌿`);
  }

  function importJsonBackup(file) {
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      try {
        const data = JSON.parse(String(reader.result || '{}'));
        if (data.records && typeof data.records === 'object') { state.records = { ...data.records, ...state.records }; saveRecords(); }
        if (Array.isArray(data.vault)) {
          const ids = new Set(state.vault.map(x => x.id));
          state.vault = [...data.vault.filter(x => x && !ids.has(x.id)), ...state.vault];
          saveVault();
        }
        if (Array.isArray(data.customCapsules)) state.customCapsules = Array.from(new Set([...data.customCapsules, ...state.customCapsules]));
        if (Array.isArray(data.favCapsules)) state.favCapsules = Array.from(new Set([...data.favCapsules, ...state.favCapsules]));
        saveCapsules();
        if (data.safetyPlan && typeof data.safetyPlan === 'object') { state.safetyPlan = { ...state.safetyPlan, ...data.safetyPlan }; savePlan(); }
        if (data.prefs) {
          if (data.prefs.partnerName) state.partnerName = data.prefs.partnerName;
          if (data.prefs.partnerPhone) state.partnerPhone = data.prefs.partnerPhone;
          if (data.prefs.medMemo) state.medMemo = data.prefs.medMemo;
          savePrefs();
        }
        renderSafetyView();
        syncPartnerEchoes();
        showToast('备份已成功合并恢复 🌿');
      } catch (_) {
        showToast('备份文件格式不对，请确认文件完整');
      }
    };
    reader.readAsText(file, 'utf-8');
  }

  // ==================== 事件绑定 ====================
  function bindEvents() {
    document.getElementById('brand-home').addEventListener('click', () => switchView('today'));
    document.getElementById('btn-quick-safety').addEventListener('click', () => switchView('safety'));

    document.getElementById('btn-toggle-theme').addEventListener('click', () => {
      state.theme = state.theme === 'night' ? 'day' : 'night';
      savePrefs();
      applyTheme();
      showToast(state.theme === 'night' ? '已切换至深海微光护眼夜色 ☾' : '已切换至暖燕麦柔和日间 ☀');
    });

    document.querySelectorAll('.nav-tab').forEach(tab => {
      tab.addEventListener('click', () => switchView(tab.dataset.view));
    });

    // 无系统日切换
    const toggleRestDay = forceVal => {
      state.todayDraft.restDay = typeof forceVal === 'boolean' ? forceVal : !state.todayDraft.restDay;
      saveTodayRecord(true);
      renderTodayView();
      showToast(state.todayDraft.restDay ? '已开启今日无系统日，安心享受生活吧 ☁' : '已切回轻记录模式 🌿');
    };
    document.getElementById('btn-rest-day').addEventListener('click', () => toggleRestDay());
    document.getElementById('btn-exit-rest-day').addEventListener('click', () => toggleRestDay(false));

    // 能量总分 & 睡眠滑块
    document.getElementById('energy-score-slider').addEventListener('input', e => {
      state.todayDraft.energyScore = Number(e.target.value);
      document.getElementById('energy-score-display').textContent = `${state.todayDraft.energyScore} / 10`;
      renderGentleAlert();
    });
    document.getElementById('sleep-slider').addEventListener('input', e => {
      state.todayDraft.sleep = Number(e.target.value);
      document.getElementById('sleep-val-display').textContent = `${state.todayDraft.sleep} 小时`;
      renderGentleAlert();
    });

    // 起床锚点 & 医嘱状态
    document.getElementById('btn-wake-anchor').addEventListener('click', () => {
      state.todayDraft.wakeOnTime = !state.todayDraft.wakeOnTime;
      state.todayDraft.anchors.wake = state.todayDraft.wakeOnTime;
      document.getElementById('btn-wake-anchor').classList.toggle('selected', state.todayDraft.wakeOnTime);
      renderAnchors();
    });
    document.querySelectorAll('.med-pill[data-med]').forEach(btn => {
      btn.addEventListener('click', () => {
        state.todayDraft.med = btn.dataset.med;
        document.querySelectorAll('.med-pill[data-med]').forEach(b => b.classList.toggle('selected', b === btn));
      });
    });

    // 法考分钟输入
    document.getElementById('law-min-input').addEventListener('input', e => {
      const v = Math.max(0, Math.min(360, Number(e.target.value) || 0));
      state.todayDraft.lawMin = v;
      renderLawFeedback();
    });

    document.getElementById('btn-jump-start5').addEventListener('click', () => {
      state.rescueTab = 'start5';
      switchView('rescue');
    });
    document.getElementById('btn-save-today').addEventListener('click', () => saveTodayRecord(false));
    document.getElementById('btn-jump-rescue').addEventListener('click', () => {
      state.rescueTab = (state.todayDraft.mood === 'high1' || state.todayDraft.mood === 'mixed' || state.todayDraft.tier === 'high') ? 'high' : 'low';
      switchView('rescue');
    });

    // 温柔急救箱
    document.querySelectorAll('.rescue-tab').forEach(btn => {
      btn.addEventListener('click', () => {
        state.rescueTab = btn.dataset.rescue;
        if (state.rescueTab !== 'high' && state.breathRunning) stopBreathing();
        if (state.rescueTab !== 'start5' && state.start5Running) stopStart5Timer(false);
        renderRescueView();
      });
    });

    document.getElementById('btn-rescue-next-capsule').addEventListener('click', () => {
      state.rescueCapsule = pickRandomCapsule(state.rescueCapsule);
      document.getElementById('rescue-capsule-text').textContent = state.rescueCapsule;
    });

    document.getElementById('btn-reset-tiny').addEventListener('click', () => {
      state.tinyDone = {};
      document.getElementById('tiny-praise-box').hidden = true;
      renderTinySteps();
    });

    // 5 分钟防恐慌启动事件
    document.getElementById('dread-before-slider').addEventListener('input', e => {
      state.dreadBefore = Number(e.target.value);
      document.getElementById('dread-before-val').textContent = `${state.dreadBefore} / 10`;
      updateStart5ResultMsg();
    });
    document.getElementById('dread-after-slider').addEventListener('input', e => {
      state.dreadAfter = Number(e.target.value);
      document.getElementById('dread-after-val').textContent = `${state.dreadAfter} / 10`;
      updateStart5ResultMsg();
    });
    document.getElementById('btn-start5-toggle').addEventListener('click', () => {
      if (state.start5Running) stopStart5Timer(false);
      else startStart5Timer();
    });
    document.getElementById('btn-start5-done').addEventListener('click', () => {
      state.start5RemainSec = 0;
      document.getElementById('start5-clock').textContent = '00:00';
      stopStart5Timer(true);
    });
    document.getElementById('btn-log-start5').addEventListener('click', () => {
      state.todayDraft.restDay = false;
      state.todayDraft.lawMin = Math.min(360, (Number(state.todayDraft.lawMin) || 0) + 5);
      saveTodayRecord(true);
      showToast(`已把这 5 分钟稳稳记进今日法考（累计 ${state.todayDraft.lawMin} 分钟）🌿`);
    });

    document.getElementById('btn-reset-ground').addEventListener('click', () => {
      state.groundDone = {};
      renderGrounding();
    });

    document.querySelectorAll('.breath-mode-pills .btn-mini').forEach(btn => {
      btn.addEventListener('click', () => {
        state.breathMode = btn.dataset.bmode;
        document.querySelectorAll('.breath-mode-pills .btn-mini').forEach(b => b.classList.toggle('active', b === btn));
        if (state.breathRunning) startBreathing();
      });
    });

    document.getElementById('btn-breath-toggle').addEventListener('click', () => {
      if (state.breathRunning) stopBreathing();
      else startBreathing();
    });

    document.getElementById('btn-breath-sound').addEventListener('click', () => {
      state.breathSound = !state.breathSound;
      document.getElementById('btn-breath-sound').textContent = state.breathSound ? '🔈 潮汐提示音：开' : '🔇 潮汐提示音：关';
    });

    // 寄存箱
    const addVault = () => {
      const inp = document.getElementById('vault-input');
      const txt = inp.value.trim();
      if (!txt) { showToast('先写下那个冲动的念头再寄存吧 🧊'); return; }
      state.vault.unshift({ id: `v_${Date.now()}`, text: txt, createdAt: Date.now() });
      inp.value = '';
      saveVault();
      renderVault();
      showToast('已安全锁进冷静寄存箱，先安心休息吧 🌿');
    };
    document.getElementById('btn-add-vault').addEventListener('click', addVault);
    document.getElementById('vault-input').addEventListener('keydown', e => { if (e.key === 'Enter') { e.preventDefault(); addVault(); } });

    // 暖心胶囊罐 & 安全计划
    document.getElementById('btn-draw-capsule').addEventListener('click', () => {
      state.currentCapsule = pickRandomCapsule(state.currentCapsule);
      renderNotesView();
    });

    document.getElementById('btn-fav-capsule').addEventListener('click', () => {
      const cur = state.currentCapsule;
      if (!cur) return;
      const idx = state.favCapsules.indexOf(cur);
      if (idx >= 0) { state.favCapsules.splice(idx, 1); showToast('已取消收藏'); }
      else { state.favCapsules.unshift(cur); showToast('已收藏这句最安心的话 ♡'); }
      saveCapsules();
      renderNotesView();
    });

    document.getElementById('btn-add-capsule').addEventListener('click', () => {
      const inp = document.getElementById('new-capsule-input');
      const txt = inp.value.trim();
      if (!txt) { showToast('请先写一句温暖的话呀 💌'); return; }
      state.customCapsules.unshift(txt);
      state.currentCapsule = txt;
      inp.value = '';
      saveCapsules();
      renderNotesView();
      showToast('已悄悄放进大宝的暖心胶囊罐 💌');
    });

    document.getElementById('btn-save-plan').addEventListener('click', () => {
      state.safetyPlan = {
        lowSigns: document.getElementById('plan-low-signs').value.trim(),
        highSigns: document.getElementById('plan-high-signs').value.trim(),
        partnerHelp: document.getElementById('plan-partner-help').value.trim(),
        comfortList: document.getElementById('plan-comfort-list').value.trim()
      };
      savePlan();
      showToast('专属安全计划已稳稳保存 🌿');
    });

    // 复诊报表 & 周复盘关闭仪式
    document.querySelectorAll('.range-pills .btn-mini').forEach(btn => {
      btn.addEventListener('click', () => { state.reportRange = Number(btn.dataset.range); renderReportView(); });
    });
    document.getElementById('btn-export-report-img').addEventListener('click', exportDoctorReportImage);
    document.getElementById('btn-download-report').addEventListener('click', () => {
      if (!state.lastReportPng) return;
      if (/MicroMessenger/i.test(navigator.userAgent)) {
        showToast('微信内请直接长按上方参考图，即可保存到手机相册 🌿');
        return;
      }
      const a = document.createElement('a');
      a.href = state.lastReportPng;
      a.download = `大宝恢复期复诊节律图_${getTodayKey()}.png`;
      a.click();
      showToast('已开始保存复诊参考图 🌿');
    });

    document.getElementById('btn-weekly-seal').addEventListener('click', () => {
      state.weeklySeal = {
        weekKey: getWeekKey(),
        oneChange: document.getElementById('weekly-one-change').value.trim(),
        sealedAt: Date.now()
      };
      saveWeekly();
      renderReportView();
      showToast('✓ 本周已复盘盖章！现在允许自己彻底停下来去放松吧 🌿');
    });

    const reportModal = document.getElementById('report-modal');
    document.getElementById('close-report-modal').addEventListener('click', () => { reportModal.hidden = true; });
    reportModal.addEventListener('click', e => { if (e.target === reportModal) reportModal.hidden = true; });

    // 安全设置 & 备份
    document.getElementById('btn-save-settings').addEventListener('click', () => {
      state.partnerName = document.getElementById('set-partner-name').value.trim() || '男朋友';
      state.partnerPhone = document.getElementById('set-partner-phone').value.trim();
      state.medMemo = document.getElementById('set-med-memo').value.trim();
      savePrefs();
      renderSafetyView();
      syncPartnerEchoes();
      showToast('专属配置已保存 🌿');
    });

    document.getElementById('btn-export-json').addEventListener('click', exportJsonBackup);
    const importInp = document.getElementById('import-json-file');
    document.getElementById('btn-import-json').addEventListener('click', () => importInp.click());
    importInp.addEventListener('change', e => {
      const f = e.target.files?.[0];
      if (f) importJsonBackup(f);
      importInp.value = '';
    });
  }

  function initPWA() {
    if ('serviceWorker' in navigator && location.protocol.startsWith('http')) {
      navigator.serviceWorker.register('./sw.js').catch(() => {});
    }
  }

  function init() {
    loadAll();
    applyTheme();
    initPWA();
    bindEvents();
    renderTodayView();
  }

  document.addEventListener('DOMContentLoaded', init);
})();
