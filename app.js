/* global localStorage, document, window */

const STORAGE_KEYS = {
  plan: "mealWheel.plan.v1",
  itemsPrefix: "mealWheel.items.v1.",
  historyPrefix: "mealWheel.history.v1.",
  legacyItems: "mealWheel.items.v1",
  legacyHistory: "mealWheel.history.v1",
};

const PIN_LOCK = {
  enabled: true,
  pin: "1208",
  maxAttempts: 8,
};

const PLANS = [
  {
    id: "lunch",
    name: "中餐",
    defaultItems: [
      "袁记云吞",
      "砍肉粉",
      "华辉肠粉",
      "杨国福麻辣烫",
      "西南门麻辣香锅",
      "西园饭堂",
      "绿榕园饭堂",
      "噔噔面",
      "达美乐",
      "西南门吃面",
    ],
  },
  {
    id: "dinner",
    name: "晚餐",
    defaultItems: [
      "绿榕园饭堂",
      "西南门木桶饭",
      "北门木桶饭",
      "鸡翅煲",
      "外卖小龙虾",
      "芙蓉大馆",
      "脆鸡煲",
      "烧烤",
      "西园饭堂",
      "肯德基麦当当",
      "卢家麻麻",
      "北门鸡公煲",
      "达美乐",
      "寿司",
    ],
  },
  {
    id: "pretty",
    name: "漂亮饭",
    defaultItems: ["牛蛙 蛙来哒", "脆鸡煲", "自助", "椰子鸡", "泰国菜", "海鲜煲", "萨莉亚", "小龙虾", "潮发", "海底捞", "烧烤", "寿司"],
  },
];

const HISTORY_LIMIT = 30;

function safeJsonParse(raw, fallback) {
  try {
    return JSON.parse(raw);
  } catch {
    return fallback;
  }
}

function normalizeItems(lines) {
  return lines
    .map((line) => line.trim())
    .filter((line) => line.length > 0);
}

function itemsKey(planId) {
  return `${STORAGE_KEYS.itemsPrefix}${planId}`;
}

function historyKey(planId) {
  return `${STORAGE_KEYS.historyPrefix}${planId}`;
}

function getPlanById(planId) {
  return PLANS.find((p) => p.id === planId) ?? PLANS[0];
}

function loadPlanId() {
  const raw = localStorage.getItem(STORAGE_KEYS.plan);
  const plan = getPlanById(raw);
  return plan.id;
}

function savePlanId(planId) {
  localStorage.setItem(STORAGE_KEYS.plan, planId);
}

function loadItemsForPlan(planId) {
  const plan = getPlanById(planId);
  if (plan.id === "lunch" && !localStorage.getItem(itemsKey(plan.id))) {
    const legacy = localStorage.getItem(STORAGE_KEYS.legacyItems);
    if (legacy) localStorage.setItem(itemsKey(plan.id), legacy);
  }
  const raw = localStorage.getItem(itemsKey(plan.id));
  if (!raw) return [...plan.defaultItems];
  const parsed = safeJsonParse(raw, null);
  if (!Array.isArray(parsed)) return [...plan.defaultItems];
  const cleaned = normalizeItems(parsed.map((x) => String(x)));
  return cleaned.length > 0 ? cleaned : [...plan.defaultItems];
}

function saveItemsForPlan(planId, items) {
  localStorage.setItem(itemsKey(planId), JSON.stringify(items));
}

function loadHistoryForPlan(planId) {
  if (planId === "lunch" && !localStorage.getItem(historyKey(planId))) {
    const legacy = localStorage.getItem(STORAGE_KEYS.legacyHistory);
    if (legacy) localStorage.setItem(historyKey(planId), legacy);
  }
  const raw = localStorage.getItem(historyKey(planId));
  const parsed = safeJsonParse(raw, []);
  return Array.isArray(parsed) ? parsed : [];
}

function saveHistoryForPlan(planId, history) {
  localStorage.setItem(historyKey(planId), JSON.stringify(history.slice(0, HISTORY_LIMIT)));
}

function nowTimestamp() {
  const d = new Date();
  const pad = (n) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())} ${pad(d.getHours())}:${pad(
    d.getMinutes(),
  )}:${pad(d.getSeconds())}`;
}

function hslColor(index, total) {
  const hue = Math.round((index / Math.max(1, total)) * 360);
  return `hsl(${hue}, 70%, 80%)`;
}

function clamp(value, min, max) {
  return Math.max(min, Math.min(max, value));
}

function easeOutCubic(t) {
  return 1 - Math.pow(1 - t, 3);
}

const CELEBRATION = {
  enabled: true,
  effects: ["sparkles", "fireworks", "hearts", "confetti"],
};

const KITTY_IMAGES = [
  "assets/kitty-1.png",
  "assets/kitty-2.png",
  "assets/kitty-3.png",
  "assets/kitty-4.png",
];

let unlockedThisLoad = false;

function normalizePin(raw) {
  return String(raw ?? "").trim();
}

function validatePin(pin) {
  if (!/^\d+$/.test(pin)) return false;
  return pin.length >= 4 && pin.length <= 12;
}

function parseMealTxtPlans(text) {
  const result = {
    lunch: [],
    dinner: [],
    pretty: [],
  };

  let current = null;

  for (const rawLine of text.split(/\r?\n/)) {
    const line = rawLine.trim();
    if (!line) continue;
    if (line.startsWith("#")) continue;

    if (/^中餐[：:]/.test(line)) {
      current = "lunch";
      continue;
    }
    if (/^晚餐[：:]/.test(line)) {
      current = "dinner";
      continue;
    }
    if (/^漂亮饭[：:]/.test(line)) {
      current = "pretty";
      continue;
    }

    if (!current) continue;
    result[current].push(line);
  }

  return result;
}

async function tryLoadMealTxtDefaults() {
  try {
    if (window.location?.protocol === "file:") return;
    if (typeof window.fetch !== "function") return;
    const res = await window.fetch(encodeURI("./吃啥.txt"), { cache: "no-store" });
    if (!res.ok) return;
    const text = await res.text();
    const parsed = parseMealTxtPlans(text);
    for (const plan of PLANS) {
      const items = parsed[plan.id];
      if (Array.isArray(items) && items.length > 0) plan.defaultItems = items;
    }
  } catch {
    // ignore
  }
}

function lockUI() {
  const overlay = document.getElementById("lockOverlay");
  const input = document.getElementById("pinInput");
  const error = document.getElementById("lockError");
  if (!overlay || !input || !error) return;
  error.textContent = "";
  overlay.hidden = false;
  input.value = "";
  input.focus();
}

function unlockUI() {
  const overlay = document.getElementById("lockOverlay");
  const error = document.getElementById("lockError");
  if (error) error.textContent = "";
  if (overlay) overlay.hidden = true;
}

function ensurePinLock() {
  if (!PIN_LOCK.enabled) return Promise.resolve();
  if (unlockedThisLoad) {
    unlockUI();
    return Promise.resolve();
  }

  lockUI();

  const overlay = document.getElementById("lockOverlay");
  const input = document.getElementById("pinInput");
  const unlockBtn = document.getElementById("unlockBtn");
  const error = document.getElementById("lockError");
  if (!overlay || !input || !unlockBtn || !error) return Promise.resolve();

  let attempts = 0;

  return new Promise((resolve) => {
    const tryUnlock = () => {
      const pin = normalizePin(input.value);
      if (!validatePin(pin)) {
        error.textContent = "请输入 4~12 位数字密码。";
        input.focus();
        return;
      }

      attempts += 1;
      if (pin !== PIN_LOCK.pin) {
        error.textContent = `密码不正确（${attempts}/${PIN_LOCK.maxAttempts}）`;
        input.value = "";
        input.focus();
        if (attempts >= PIN_LOCK.maxAttempts) {
          unlockBtn.disabled = true;
          window.setTimeout(() => {
            attempts = 0;
            unlockBtn.disabled = false;
            error.textContent = "";
            input.focus();
          }, 8000);
        }
        return;
      }

      unlockedThisLoad = true;
      unlockUI();
      resolve();
    };

    unlockBtn.addEventListener("click", tryUnlock);
    input.addEventListener("keydown", (e) => {
      if (e.key === "Enter") tryUnlock();
    });
  });
}

function randomFrom(array) {
  return array[Math.floor(Math.random() * array.length)];
}

function randomColor() {
  const colors = ["#ff4d8d", "#ff86b9", "#ffd1e6", "#ffb3c9", "#ff3b5c", "#fff"];
  return randomFrom(colors);
}

function clearChildren(el) {
  while (el.firstChild) el.removeChild(el.firstChild);
}

function spawnCelebrationEffect(effectLayer, type) {
  clearChildren(effectLayer);
  const overlayRect = effectLayer.getBoundingClientRect();
  const burstCount = type === "fireworks" ? 3 : 1;

  const makeParticle = (cls, x, y, dx, dy, c, extraText) => {
    const p = document.createElement("div");
    p.className = `particle ${cls}`;
    p.style.left = `${x}px`;
    p.style.top = `${y}px`;
    p.style.setProperty("--dx", `${dx}px`);
    p.style.setProperty("--dy", `${dy}px`);
    p.style.setProperty("--c", c);
    if (cls === "confetti") {
      const rot = `${Math.floor(Math.random() * 540) - 180}deg`;
      p.style.setProperty("--rot", rot);
      p.style.setProperty("--x", `${dx}px`);
      p.style.setProperty("--x2", `${dx + (Math.random() * 120 - 60)}px`);
    }
    if (extraText) p.textContent = extraText;
    return p;
  };

  const centerX = overlayRect.width / 2;
  const centerY = overlayRect.height / 2;

  for (let b = 0; b < burstCount; b += 1) {
    const baseX = type === "fireworks" ? overlayRect.width * (0.22 + b * 0.28 + Math.random() * 0.06) : centerX;
    const baseY = type === "fireworks" ? overlayRect.height * (0.32 + Math.random() * 0.14) : centerY * 0.95;

    if (type === "confetti") {
      const count = 34;
      for (let i = 0; i < count; i += 1) {
        const x = overlayRect.width * (0.15 + Math.random() * 0.7);
        const y = overlayRect.height * 0.2;
        const dx = Math.random() * 320 - 160;
        const dy = Math.random() * 60;
        const p = makeParticle("confetti", x, y, dx, dy, randomColor());
        p.style.animationDuration = `${900 + Math.random() * 700}ms`;
        p.style.animationDelay = `${Math.random() * 140}ms`;
        effectLayer.appendChild(p);
      }
      continue;
    }

    const count = type === "sparkles" ? 26 : type === "hearts" ? 18 : 22;
    for (let i = 0; i < count; i += 1) {
      const angle = (Math.PI * 2 * i) / count + Math.random() * 0.2;
      const dist = (type === "sparkles" ? 180 : type === "hearts" ? 160 : 200) * (0.7 + Math.random() * 0.45);
      const dx = Math.cos(angle) * dist;
      const dy = Math.sin(angle) * dist;
      const c = randomColor();
      const cls = type === "hearts" ? "heart" : "spark";
      const text = type === "hearts" ? "♥" : "";
      const p = makeParticle(cls, baseX, baseY, dx, dy, c, text);
      p.style.animationDuration = `${750 + Math.random() * 550}ms`;
      p.style.animationDelay = `${Math.random() * 120}ms`;
      effectLayer.appendChild(p);
    }
  }

  window.setTimeout(() => clearChildren(effectLayer), 1400);
}

function wireResultPopup() {
  const overlay = document.getElementById("resultOverlay");
  const closeBtn = document.getElementById("closeResultBtn");
  const effectLayer = document.getElementById("effectLayer");
  const textEl = document.getElementById("popupResultText");
  const kittyImg = document.getElementById("kittyImg");
  const kittyFallback = document.getElementById("kittyFallback");
  if (!overlay || !closeBtn || !effectLayer || !textEl) return { show: () => {} };

  const hide = () => {
    overlay.hidden = true;
    clearChildren(effectLayer);
  };

  closeBtn.addEventListener("click", hide);
  overlay.addEventListener("click", (e) => {
    if (e.target === overlay) hide();
  });
  window.addEventListener("keydown", (e) => {
    if (!overlay.hidden && e.key === "Escape") hide();
  });

  const show = (text) => {
    textEl.textContent = text;
    overlay.hidden = false;
    if (kittyImg) {
      const src = randomFrom(KITTY_IMAGES);
      kittyImg.src = src;
      kittyImg.hidden = false;
      if (kittyFallback) kittyFallback.hidden = true;
      kittyImg.onerror = () => {
        kittyImg.hidden = true;
        if (kittyFallback) kittyFallback.hidden = false;
      };
    }
    if (CELEBRATION.enabled) {
      const type = randomFrom(CELEBRATION.effects);
      spawnCelebrationEffect(effectLayer, type);
    }
  };

  return { show, hide };
}

class Wheel {
  constructor(canvas) {
    this.canvas = canvas;
    this.ctx = canvas.getContext("2d");
    this.items = [];
    this.rotation = 0; // radians (absolute)
    this.isSpinning = false;
    this._dpr = 1;
    if (typeof window.ResizeObserver === "function") {
      this._resizeObserver = new ResizeObserver(() => this.resizeToDisplaySize());
      this._resizeObserver.observe(canvas);
    } else {
      window.addEventListener("resize", () => this.resizeToDisplaySize());
    }
  }

  setItems(items) {
    this.items = items;
    this.draw();
  }

  resizeToDisplaySize() {
    const rect = this.canvas.getBoundingClientRect();
    const dpr = window.devicePixelRatio || 1;
    const targetSize = Math.floor(Math.min(rect.width, rect.height) * dpr);
    const size = clamp(targetSize, 260 * dpr, 900 * dpr);
    if (this.canvas.width === size && this.canvas.height === size && this._dpr === dpr) return;
    this._dpr = dpr;
    this.canvas.width = size;
    this.canvas.height = size;
    this.draw();
  }

  draw() {
    const ctx = this.ctx;
    const { width, height } = this.canvas;
    ctx.clearRect(0, 0, width, height);

    const cx = width / 2;
    const cy = height / 2;
    const radius = Math.min(width, height) * 0.46;
    const items = this.items;
    const n = items.length;

    // background ring
    ctx.save();
    ctx.translate(cx, cy);
    ctx.beginPath();
    ctx.arc(0, 0, radius + 8, 0, Math.PI * 2);
    ctx.strokeStyle = "rgba(255,255,255,0.18)";
    ctx.lineWidth = 10;
    ctx.stroke();
    ctx.restore();

    if (n === 0) return;

    const segAngle = (Math.PI * 2) / n;
    const offset = -Math.PI / 2;

    ctx.save();
    ctx.translate(cx, cy);
    ctx.rotate(this.rotation);

    for (let i = 0; i < n; i += 1) {
      const start = offset + i * segAngle;
      const end = offset + (i + 1) * segAngle;

      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.arc(0, 0, radius, start, end);
      ctx.closePath();
      ctx.fillStyle = hslColor(i, n);
      ctx.fill();

      ctx.strokeStyle = "rgba(0,0,0,0.18)";
      ctx.lineWidth = 2;
      ctx.stroke();

      // label
      const text = items[i];
      const angle = (start + end) / 2;
      ctx.save();
      ctx.rotate(angle);
      ctx.translate(radius * 0.68, 0);
      ctx.rotate(Math.PI / 2);
      ctx.fillStyle = "rgba(0,0,0,0.86)";
      ctx.font = `${Math.floor(width / 28)}px ui-sans-serif, system-ui, -apple-system, Segoe UI`;
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillText(text.length > 10 ? `${text.slice(0, 10)}…` : text, 0, 0);
      ctx.restore();
    }

    // center cap
    ctx.beginPath();
    ctx.arc(0, 0, radius * 0.12, 0, Math.PI * 2);
    ctx.fillStyle = "rgba(0,0,0,0.55)";
    ctx.fill();
    ctx.strokeStyle = "rgba(255,255,255,0.18)";
    ctx.lineWidth = 2;
    ctx.stroke();

    ctx.restore();
  }

  getSelectedIndex() {
    const n = this.items.length;
    if (n === 0) return -1;
    const segAngle = (Math.PI * 2) / n;
    const rotationMod = ((this.rotation % (Math.PI * 2)) + Math.PI * 2) % (Math.PI * 2);
    const normalized = ((-rotationMod % (Math.PI * 2)) + Math.PI * 2) % (Math.PI * 2);
    return Math.floor(normalized / segAngle);
  }

  spinToIndex(targetIndex, { minSpins = 4, maxSpins = 7, durationMs = 2600 } = {}) {
    if (this.isSpinning) return Promise.resolve(null);
    const n = this.items.length;
    if (n < 2) return Promise.resolve(null);
    const index = clamp(targetIndex, 0, n - 1);

    const segAngle = (Math.PI * 2) / n;
    const baseNeeded = -((index + 0.5) * segAngle);
    const current = this.rotation;
    const turns = Math.floor(Math.random() * (maxSpins - minSpins + 1)) + minSpins;
    const k = Math.ceil((current - baseNeeded) / (Math.PI * 2)) + turns;
    const target = baseNeeded + k * Math.PI * 2;

    const start = current;
    const delta = target - start;
    this.isSpinning = true;

    return new Promise((resolve) => {
      const startTime = performance.now();
      const tick = (now) => {
        const t = clamp((now - startTime) / durationMs, 0, 1);
        const eased = easeOutCubic(t);
        this.rotation = start + delta * eased;
        this.draw();
        if (t < 1) {
          window.requestAnimationFrame(tick);
          return;
        }
        this.isSpinning = false;
        resolve(index);
      };
      window.requestAnimationFrame(tick);
    });
  }
}

function main() {
  const canvas = document.getElementById("wheelCanvas");
  const itemsTextarea = document.getElementById("itemsTextarea");
  const planSelect = document.getElementById("planSelect");
  const itemsCount = document.getElementById("itemsCount");
  const saveState = document.getElementById("saveState");
  const editorError = document.getElementById("editorError");

  const spinBtn = document.getElementById("spinBtn");
  const saveItemsBtn = document.getElementById("saveItemsBtn");
  const resetBtn = document.getElementById("resetBtn");
  const resultText = document.getElementById("resultText");

  const historyList = document.getElementById("historyList");
  const clearHistoryBtn = document.getElementById("clearHistoryBtn");

  const wheel = new Wheel(canvas);
  const popup = wireResultPopup();

  let planId = loadPlanId();
  let items = loadItemsForPlan(planId);
  let history = loadHistoryForPlan(planId);

  function renderCounts() {
    itemsCount.textContent = `${items.length} 项`;
  }

  function renderEditor() {
    itemsTextarea.value = items.join("\n");
    renderCounts();
  }

  function renderHistory() {
    historyList.innerHTML = "";
    if (history.length === 0) {
      const li = document.createElement("li");
      li.textContent = "暂无";
      li.className = "muted";
      historyList.appendChild(li);
      return;
    }
    for (const entry of history) {
      const li = document.createElement("li");
      li.textContent = `${entry.time} · ${entry.item}`;
      historyList.appendChild(li);
    }
  }

  function setSaveState(text, ms = 1200) {
    saveState.textContent = text;
    if (ms <= 0) return;
    window.setTimeout(() => {
      if (saveState.textContent === text) saveState.textContent = "";
    }, ms);
  }

  function setBusy(isBusy) {
    spinBtn.disabled = isBusy;
    saveItemsBtn.disabled = isBusy;
    resetBtn.disabled = isBusy;
    if (planSelect) planSelect.disabled = isBusy;
  }

  function commitItems(newItems, { announce = true } = {}) {
    items = newItems;
    saveItemsForPlan(planId, items);
    wheel.setItems(items);
    renderEditor();
    if (announce) setSaveState("已保存");
  }

  function pushHistory(item) {
    history.unshift({ time: nowTimestamp(), item });
    history = history.slice(0, HISTORY_LIMIT);
    saveHistoryForPlan(planId, history);
    renderHistory();
  }

  function pickRandomIndex() {
    if (items.length === 0) return -1;
    return Math.floor(Math.random() * items.length);
  }

  function applyPick(index) {
    if (index < 0 || index >= items.length) return;
    const picked = items[index];
    resultText.textContent = picked;
    pushHistory(picked);
    popup.show(picked);
  }

  function clearError() {
    editorError.textContent = "";
  }

  function setError(message) {
    editorError.textContent = message;
  }

  function hasUnsavedChanges() {
    const lines = itemsTextarea.value.split(/\r?\n/);
    const current = normalizeItems(lines);
    if (current.length !== items.length) return true;
    for (let i = 0; i < current.length; i += 1) {
      if (current[i] !== items[i]) return true;
    }
    return false;
  }

  function switchPlan(nextPlanId) {
    const plan = getPlanById(nextPlanId);
    planId = plan.id;
    savePlanId(planId);
    items = loadItemsForPlan(planId);
    history = loadHistoryForPlan(planId);
    resultText.textContent = "—";
    wheel.rotation = 0;
    wheel.setItems(items);
    renderEditor();
    renderHistory();
    setSaveState(`已切换：${plan.name}`);
  }

  // init
  if (planSelect) {
    for (const plan of PLANS) {
      const opt = planSelect.querySelector(`option[value="${plan.id}"]`);
      if (!opt) continue;
      opt.textContent = plan.name;
    }
    planSelect.value = planId;
  }

  wheel.setItems(items);
  wheel.resizeToDisplaySize();
  window.requestAnimationFrame(() => wheel.resizeToDisplaySize());
  window.addEventListener(
    "load",
    () => {
      wheel.resizeToDisplaySize();
    },
    { once: true },
  );
  renderEditor();
  renderHistory();
  renderCounts();

  // events
  planSelect?.addEventListener("change", () => {
    clearError();
    const next = planSelect.value;
    if (hasUnsavedChanges()) {
      const ok = window.confirm("你有未保存的改动，切换方案会丢失。确定要切换吗？");
      if (!ok) {
        planSelect.value = planId;
        return;
      }
    }
    switchPlan(next);
  });

  saveItemsBtn.addEventListener("click", () => {
    clearError();
    const lines = itemsTextarea.value.split(/\r?\n/);
    const next = normalizeItems(lines);
    if (next.length === 0) {
      setError("至少需要 1 个选项。");
      return;
    }
    commitItems(next);
  });

  resetBtn.addEventListener("click", () => {
    clearError();
    commitItems([...getPlanById(planId).defaultItems]);
    setSaveState("已恢复默认");
  });

  spinBtn.addEventListener("click", async () => {
    clearError();
    if (items.length < 2) {
      setError("至少需要 2 个选项才能转盘。");
      return;
    }
    setBusy(true);
    try {
      const idx = pickRandomIndex();
      const resolved = await wheel.spinToIndex(idx);
      if (resolved !== null) applyPick(resolved);
    } finally {
      setBusy(false);
    }
  });

  clearHistoryBtn.addEventListener("click", () => {
    history = [];
    saveHistoryForPlan(planId, history);
    renderHistory();
    setSaveState("历史已清空");
  });
}

async function boot() {
  const plansPromise = tryLoadMealTxtDefaults();
  await ensurePinLock();
  await plansPromise;
  main();
}

boot();
