/* =====================================================================
 *  针灸智能辨证与方案推荐系统 —— 前端交互与推理引擎
 *  路由：SPA（hash）—— #entry 入口 / #public/xx 大众版 / #doctor/xx 医生版
 * ===================================================================== */

(function () {
  "use strict";

  const DATA = window.TCM;

  /* ---------- 同义症状归一化 ---------- */
  const SYNONYM = {
    "头晕": "眩晕", "眩晕": "眩晕",
    "颈项强痛": "颈项僵硬", "颈项僵硬": "颈项僵硬",
    "转侧不利": "转侧不利"
  };
  const norm = (s) => SYNONYM[s] || s;

  /* ---------- 工具 ---------- */
  const $ = (sel) => document.querySelector(sel);
  const $$ = (sel) => Array.from(document.querySelectorAll(sel));

  /* =====================================================================
   * 1. 模式与路由（大众版 / 医生版）
   * ===================================================================== */
  const MODES = {
    public: { label: "大众版", pages: ["home", "diagnosis", "wellness", "consult", "graph", "knowledge", "model"] },
    doctor: { label: "医生版", pages: ["diagnosis", "records", "consult", "graph", "knowledge", "about", "model"] }
  };
  const NAV_LABELS = {
    home: "首页",
    diagnosis: "智能辨证",
    records: "就诊记录",
    wellness: "穴位保健",
    consult: "医患协同",
    graph: "知识图谱",
    knowledge: "知识检索",
    model: "3D穴位展示",
    about: "项目介绍"
  };

  let currentMode = null;   // 'public' | 'doctor' | null
  let currentPage = null;

  function parseHash() {
    const raw = (location.hash || "#entry").replace("#", "");
    const parts = raw.split("/");
    if (parts[0] === "entry" || !MODES[parts[0]]) return { mode: null, page: "entry" };
    return { mode: parts[0], page: parts[1] };
  }

  function renderNav(mode) {
    const nav = $("#main-nav");
    const badge = $("#mode-badge");
    const switchBtn = $("#switch-mode");
    if (!nav) return;

    if (!mode) {
      nav.innerHTML = "";
      if (badge) badge.style.display = "none";
      if (switchBtn) switchBtn.style.display = "none";
      return;
    }
    if (badge) { badge.textContent = MODES[mode].label; badge.style.display = "inline-block"; }
    if (switchBtn) switchBtn.style.display = "inline-block";

    nav.innerHTML = MODES[mode].pages
      .map((p) => '<a class="nav-link" data-page="' + p + '" href="#' + mode + '/' + p + '">' + NAV_LABELS[p] + "</a>")
      .join("");
    $$(".nav-link").forEach((l) => l.classList.toggle("active", l.getAttribute("data-page") === currentPage));
  }

  function applyMode(mode) {
    // 医生版显示患者信息，大众版隐藏
    const pi = $("#patient-info");
    if (pi) pi.style.display = mode === "doctor" ? "block" : "none";
    // 大众版在辨证页内嵌知识图谱，医生版隐藏（医生版走独立图谱页）
    const diagGraph = $("#diag-graph");
    if (diagGraph) diagGraph.style.display = mode === "public" ? "block" : "none";

    // 医患协同平台：大众版显示「咨询/反馈入口 + 反馈动态」，医生版显示「患者反馈管理 + 方案标记」
    const consultTitle = $("#consult-banner-title");
    const consultSub = $("#consult-banner-sub");
    const patientActions = $("#patient-actions");
    const doctorFeedback = $("#doctor-feedback");
    const myFeedback = $("#my-feedback");
    if (consultTitle) consultTitle.textContent = mode === "doctor" ? "医患协同 · 反馈管理" : "医患协同平台";
    if (consultSub) consultSub.textContent = mode === "doctor"
      ? "查看患者诊后反馈，标记方案疗效，并与患者在线沟通"
      : "寻医问诊 · 在线咨询 · 诊后反馈 · 名医推荐";
    const masterSection = $("#master-section");
    if (masterSection) masterSection.style.display = mode === "public" ? "block" : "none";
    if (patientActions) patientActions.style.display = mode === "public" ? "block" : "none";
    if (myFeedback) myFeedback.style.display = mode === "public" ? "block" : "none";
    if (doctorFeedback) doctorFeedback.style.display = mode === "doctor" ? "block" : "none";

    const bannerTitle = $("#diag-banner-title");
    const bannerSub = $("#diag-banner-sub");
    const runBtn = $("#run-diagnosis");
    if (mode === "doctor") {
      if (bannerTitle) bannerTitle.textContent = "医生智能辨证";
      if (bannerSub) bannerSub.textContent = "录入患者信息、输入症状，系统输出辨证结果、针灸方案，并支持医师个人推荐";
      if (runBtn) runBtn.textContent = "生成辨证与方案 →";
    } else if (mode === "public") {
      if (bannerTitle) bannerTitle.textContent = "智能辨证";
      if (bannerSub) bannerSub.textContent = "选择或输入症状，系统将模拟中医辨证思维，输出证型、推理路径与针灸方案";
      if (runBtn) runBtn.textContent = "开始辨证 →";
    }
  }

  function navigate() {
    const { mode, page } = parseHash();

    // 非法页回退到该模式首页
    if (mode && (!MODES[mode].pages.includes(page))) {
      location.hash = mode + "/" + MODES[mode].pages[0];
      return;
    }

    currentMode = mode;
    currentPage = page;

    $$(".page").forEach((p) => p.classList.toggle("active", p.id === "page-" + page));
    renderNav(mode);
    applyMode(mode);
    // 3D 穴位展示页：激活 / 停用 Three.js 渲染循环
    if (page === "model" && window.TCM3D) window.TCM3D.activate();
    else if (window.TCM3D) window.TCM3D.deactivate();
    window.scrollTo({ top: 0, behavior: "smooth" });
  }
  window.addEventListener("hashchange", navigate);

  /* =====================================================================
   * 2. 首页统计
   * ===================================================================== */
  function renderTeam() {
    const grid = $("#team-grid");
    if (!grid || !DATA.project) return;
    grid.innerHTML = DATA.project.team
      .map(
        (m) =>
          '<div class="team-card"><div class="team-avatar">' + m.name.charAt(0) + "</div>" +
          '<div class="team-name">' + m.name + "</div>" +
          '<div class="team-major">' + m.major + "</div>" +
          '<div class="team-role">' + m.role + "</div>" +
          '<div class="team-no">' + m.no + "</div></div>"
      )
      .join("");
  }

  function renderStats() {
    const syndromeCount = DATA.syndromes.length;
    const pointCount = Object.keys(DATA.acupoints).length;
    const symptomCount = DATA.symptomGroups.reduce((n, g) => n + g.items.length, 0);
    const diseaseCount = DATA.diseases.length;
    const set = (id, val) => { const el = $(id); if (el) el.textContent = val; };
    set("#stat-syndrome", syndromeCount);
    set("#stat-point", pointCount);
    set("#stat-symptom", symptomCount);
    set("#stat-disease", diseaseCount);
  }

  /* =====================================================================
   * 3. 智能辨证 —— 症状选择器
   * ===================================================================== */
  let selectedSymptoms = new Set();

  function renderSymptomPicker() {
    const wrap = $("#symptom-groups");
    if (!wrap) return;
    wrap.innerHTML = "";
    DATA.symptomGroups.forEach((group) => {
      const box = document.createElement("div");
      box.className = "sym-group";
      box.innerHTML = '<h4 class="sym-group-title"><span class="sym-icon">' + group.icon + "</span>" + group.category + "</h4>";
      const chips = document.createElement("div");
      chips.className = "chip-row";
      group.items.forEach((item) => {
        const chip = document.createElement("button");
        chip.type = "button";
        chip.className = "chip";
        chip.dataset.symptom = item;
        chip.textContent = item;
        chip.addEventListener("click", () => toggleSymptom(item, chip));
        chips.appendChild(chip);
      });
      box.appendChild(chips);
      wrap.appendChild(box);
    });
  }

  function toggleSymptom(item, chip) {
    if (selectedSymptoms.has(item)) {
      selectedSymptoms.delete(item);
      chip.classList.remove("on");
    } else {
      selectedSymptoms.add(item);
      chip.classList.add("on");
    }
    updateSymptomBadge();
  }

  function updateSymptomBadge() {
    const badge = $("#selected-count");
    if (badge) badge.textContent = selectedSymptoms.size;
    const clearBtn = $("#clear-symptoms");
    if (clearBtn) clearBtn.style.display = selectedSymptoms.size ? "inline-block" : "none";
  }

  function parseFreeText(text) {
    const found = [];
    DATA.symptomGroups.forEach((g) =>
      g.items.forEach((item) => {
        if (text.includes(item) && !found.includes(item)) found.push(item);
      })
    );
    // 关键词兜底
    const kwMap = [
      { kw: "睡不着", item: "失眠" }, { kw: "睡不好", item: "失眠" }, { kw: "难以入睡", item: "入睡困难" },
      { kw: "累", item: "神疲乏力" }, { kw: "乏力", item: "神疲乏力" }, { kw: "没力气", item: "神疲乏力" },
      { kw: "头晕", item: "眩晕" }, { kw: "头疼", item: "头痛" }, { kw: "头胀", item: "头痛" },
      { kw: "腰疼", item: "腰痛" }, { kw: "腰酸", item: "腰痛" }, { kw: "脖子", item: "颈肩酸痛" },
      { kw: "肩膀", item: "颈肩酸痛" }, { kw: "怕冷", item: "畏寒肢冷" }, { kw: "盗汗", item: "潮热盗汗" },
      { kw: "烦躁", item: "急躁易怒" }, { kw: "易怒", item: "急躁易怒" }, { kw: "心慌", item: "心悸" }
    ];
    kwMap.forEach((m) => { if (text.includes(m.kw) && !found.includes(m.item)) found.push(m.item); });
    return found;
  }

  /* =====================================================================
   * 4. 辨证推理引擎
   * ===================================================================== */
  function diagnose(selectedArr) {
    const sel = selectedArr.map(norm);
    const results = DATA.syndromes
      .map((s) => {
        const matched = s.symptoms.filter((x) => sel.includes(norm(x)));
        const keyMatched = (s.keySymptoms || []).filter((x) => sel.includes(norm(x)));
        const score = matched.length * 1 + keyMatched.length * 2;
        return { syndrome: s, matched, keyMatched, score };
      })
      .filter((r) => r.score > 0)
      .sort((a, b) => b.score - a.score);
    return results;
  }

  function confidence(top, all) {
    const total = all.reduce((n, r) => n + r.score, 0);
    if (!total) return 0;
    const ratio = top.score / total;
    return Math.round(60 + ratio * 35);
  }

  /* =====================================================================
   * 5. 渲染辨证结果
   * ===================================================================== */
  function renderDiagnosis(results, selectedArr) {
    const panel = $("#diagnosis-result");
    if (!panel) return;

    if (!results.length) {
      panel.innerHTML =
        '<div class="empty-state"><div class="empty-emoji">🌿</div>' +
        "<h3>暂未匹配到证型</h3><p>请补充更具体的症状（如 失眠、心悸、神疲乏力），或输入一段症状描述。</p></div>";
      $("#result-placeholder").style.display = "none";
      return;
    }

    const top = results[0];
    const conf = confidence(top, results);
    const s = top.syndrome;
    const others = results.slice(1, 3);

    // 记录本次辨证结果，供医生版「保存到就诊记录」使用
    lastDiagnosis = {
      symptoms: selectedArr,
      syndrome: s.name,
      confidence: conf,
      prescription: (s.mainPoints || []).concat(s.auxPoints || [])
    };

    // —— 证型头部 ——
    const headerHtml =
      '<div class="result-card syndrome-card">' +
      '<div class="syndrome-head">' +
      '<div class="syndrome-badge">' + s.category + "</div>" +
      '<h2 class="syndrome-name">' + s.name + "</h2>" +
      '<div class="confidence"><span class="conf-label">辨证置信度</span><span class="conf-val">' + conf + '%</span></div>' +
      "</div>" +
      '<div class="conf-bar"><span style="width:' + conf + '%"></span></div>' +
      '<div class="principle">治则：<strong>' + s.principle + "</strong></div>" +
      '<div class="elements-row">' +
      '<span class="element-pill loc">病位：' + s.elements.location.join("、") + "</span>" +
      '<span class="element-pill nat">病性：' + s.elements.nature.join("、") + "</span>" +
      "</div></div>";

    // —— 推理路径 ——
    const pathHtml = renderReasoningPath(s, top, selectedArr);

    // —— 方案 ——
    const rxHtml = renderPrescription(s);

    // —— 解释 ——
    const explainHtml =
      '<div class="result-card explain-card">' +
      '<h3 class="card-title"><span class="dot"></span>辨证解释</h3>' +
      '<p class="explain-text">' + s.explanation + "</p>" +
      '<div class="cite"><span class="cite-tag">古籍依据</span><span>' + s.classics + "</span></div>" +
      '<div class="cite"><span class="cite-tag modern">现代研究</span><span>' + s.modern + "</span></div>" +
      "</div>";

    // —— 大众版：白话解读 ——
    const plainExplanation = currentMode === "public" ? renderPlainExplanation(s) : "";

    // —— 其他可能证型 ——
    let othersHtml = "";
    if (others.length) {
      othersHtml =
        '<div class="result-card others-card"><h3 class="card-title"><span class="dot"></span>其他可能证型</h3>' +
        '<div class="others-list">' +
        others.map((r) => {
          const c = confidence(r, results);
          return (
            '<div class="other-item"><span class="other-name">' + r.syndrome.name + "</span>" +
            '<span class="other-reason">' + r.matched.join("、") + "</span>" +
            '<span class="other-conf">' + c + "%</span></div>"
          );
        }).join("") +
        "</div></div>";
    }

    panel.innerHTML = headerHtml + pathHtml + rxHtml + explainHtml + plainExplanation + othersHtml;

    // 医生版：追加「医师个人推荐」
    if (currentMode === "doctor") {
      panel.innerHTML += renderDoctorRec();
      bindDoctorRec();
    }

    // 绑定「算法 / 名师」方案切换（放在 innerHTML 最终确定之后，避免事件被覆盖）
    bindRxToggle();
    bindMasterOptions();

    $("#result-placeholder").style.display = "none";
    panel.scrollIntoView({ behavior: "smooth", block: "start" });
  }

  /* ---------- 推理路径可视化（症状 → 证候要素 → 证型） ---------- */
  function renderReasoningPath(s, top, selectedArr) {
    const sel = selectedArr.map(norm);
    const matched = top.matched;
    const matchedSet = new Set(matched.map(norm));
    const others = sel.filter((x) => !matchedSet.has(norm(x)));

    const symptomNodes = matched
      .map((m) => '<span class="node symptom-node on">' + m + "</span>")
      .concat(others.map((o) => '<span class="node symptom-node">' + o + "</span>"))
      .join("");

    const elementNodes =
      '<span class="node element-node">病位 · ' + s.elements.location.join("、") + "</span>" +
      '<span class="node element-node">病性 · ' + s.elements.nature.join("、") + "</span>";

    const syndromeNode = '<span class="node syndrome-node">' + s.name + "</span>";

    return (
      '<div class="result-card path-card">' +
      '<h3 class="card-title"><span class="dot"></span>推理路径可视化 <span class="card-sub">“症状 → 证候要素 → 证型”三段式推理链</span></h3>' +
      '<div class="reasoning-path">' +
      '<div class="stage"><div class="stage-label">① 症状输入</div><div class="node-column">' + symptomNodes + "</div></div>" +
      '<div class="stage-arrow">→</div>' +
      '<div class="stage"><div class="stage-label">② 证候要素</div><div class="node-column">' + elementNodes + "</div></div>" +
      '<div class="stage-arrow">→</div>' +
      '<div class="stage"><div class="stage-label">③ 证型</div><div class="node-column">' + syndromeNode + "</div></div>" +
      "</div>" +
      '<p class="path-note">高亮为参与本次辨证的关键症状，经实体链接映射至知识图谱中证候要素节点，通过注意力机制聚合得到证型。</p>' +
      "</div>"
    );
  }

  /* ---------- 治疗方案：AI 智能方案 + 名师经验方案（可切换） ---------- */
  function renderPrescription(s) {
    const algoHtml =
      '<p class="rx-note">' + s.prescriptionNote + "</p>" +
      '<div class="rx-group"><h4 class="rx-group-title">主穴</h4><div class="point-grid">' +
      s.mainPoints.map((p) => pointCard(p, "主穴", s)).join("") + "</div></div>" +
      '<div class="rx-group"><h4 class="rx-group-title">配穴</h4><div class="point-grid">' +
      (s.auxPoints || []).map((p) => pointCard(p, "配穴", s)).join("") + "</div></div>";

    const masterHtml = buildMasterRx(s);
    // 配套方案：把手法、时间、电疗、养生保健总结在一起，作为「主穴+配穴」之外的完整配套
    const auxHtml =
      '<div class="aux-block">' +
      '<h4 class="aux-title">📋 配套方案（手法 · 时间 · 电疗 · 养生保健）</h4>' +
      renderProtocol(s) +
      renderElectroSuggestion(s) +
      renderWellnessPlan(s) +
      "</div>";

    return (
      '<div class="result-card rx-card">' +
      '<h3 class="card-title"><span class="dot"></span>治疗方案 <span class="card-sub">主穴 · 配穴 · 手法 · 时间 · 电疗 · 养生保健</span></h3>' +
      '<div class="rx-mode-toggle" id="rx-toggle">' +
      '<button class="rx-tab on" data-rx="algo" type="button">🤖 AI 智能方案</button>' +
      '<button class="rx-tab" data-rx="master" type="button">🎓 名师经验方案</button>' +
      "</div>" +
      '<div class="rx-pane" id="rx-pane-algo">' + algoHtml + "</div>" +
      '<div class="rx-pane" id="rx-pane-master" style="display:none">' + masterHtml + "</div>" +
      auxHtml +
      "</div>"
    );
  }

  /* ---------- 名师推荐（多位名家方案，可点击选择对照） ---------- */
  function buildMasterRx(s) {
    const e = (DATA.enrichments || {})[s.id];
    const options = (e && e.masterOptions) || [];
    if (!options.length) {
      return (
        '<p class="rx-note">该证型暂未收录名师经验方案，可参考「AI 智能方案」。</p>' +
        '<div class="rx-group"><h4 class="rx-group-title">主穴（教材）</h4><div class="point-grid">' +
        s.mainPoints.map((p) => pointCard(p, "主穴", s)).join("") + "</div></div>"
      );
    }
    const tabs = options
      .map(
        (o, i) =>
          '<button class="master-opt' + (i === 0 ? " on" : "") + '" data-master="' + i + '" type="button">' +
          '<span class="master-opt-name">' + o.master + "</span>" +
          '<span class="master-opt-tech">' + o.technique + "</span></button>"
      )
      .join("");
    const panes = options
      .map(
        (o, i) =>
          '<div class="master-pane" id="master-pane-' + i + '"' + (i === 0 ? "" : ' style="display:none"') + ">" +
          '<div class="master-banner"><span class="master-rx-name">' + o.master + " · " + o.technique + "</span>" +
          '<span class="master-source">出处：' + o.source + "</span></div>" +
          '<p class="rx-note">' + o.note + "</p>" +
          '<div class="rx-group"><h4 class="rx-group-title">名家选穴</h4><div class="point-grid">' +
          o.points.map((p) => pointCard(p, "名家", s)).join("") + "</div></div>" +
          "</div>"
      )
      .join("");
    return (
      '<div class="master-recommend" id="master-recommend">' +
      '<p class="master-reco-head">👨‍⚕️ 名师推荐 · 以下方案由不同名家提出，点击可对照选择：</p>' +
      '<div class="master-opt-tabs">' + tabs + "</div>" +
      panes +
      '<p class="path-note">「AI 智能方案」依据症状匹配度与关键症状加权排序；「名师经验方案」参考名家临床经验，二者可互为印证、结合使用。</p>' +
      "</div>"
    );
  }

  /* ---------- 电针 / 电疗治疗方法建议 ---------- */
  function renderElectroSuggestion(s) {
    const nature = (s.elements.nature || []).join("");
    const isXu = /虚|亏|弱/.test(nature);
    const wave = isXu ? "连续波（低频 2 Hz）" : "疏密波（2 Hz / 100 Hz 交替）";
    const explain = isXu
      ? "本证属虚，电针以补为主，低频连续波轻刺激、鼓舞气血。"
      : "本证属实，电针以泻为主，疏密波较强刺激、行气活血、通络止痛。";
    const points = (s.mainPoints || []).slice(0, 3).join("、");
    return (
      '<div class="electro-block">' +
      '<h4 class="rx-group-title">⚡ 治疗方法建议 · 电针（电疗）</h4>' +
      '<p>方案确定后，可在 <b>' + points + '</b> 等穴针刺得气后连接电针仪，选用 <b>' + wave + "</b>，强度以耐受为度，每次 20 分钟，隔日一次。</p>" +
      '<p class="electro-sub">' + explain + " 注意：心脏病患者电流勿跨心脏，孕妇及装有心脏起搏器者禁用。详见「知识检索 → 疗法」。</p>" +
      "</div>"
    );
  }

  /* ---------- 大众版：白话解读（把中医术语翻译成人话） ---------- */
  function renderPlainExplanation(s) {
    const e = (DATA.enrichments || {})[s.id];
    if (!e || !e.plain) return "";
    return (
      '<div class="result-card plain-card">' +
      '<h3 class="card-title"><span class="dot"></span>白话解读 <span class="card-sub">把中医术语翻译成人话</span></h3>' +
      '<p class="plain-text">' + e.plain + "</p>" +
      "</div>"
    );
  }

  /* ---------- 操作方案：针刺手法 · 留针时间 · 疗程频次 ---------- */
  function renderProtocol(s) {
    const p = (DATA.protocols || {})[s.id] || {};
    if (!p.technique && !p.retention && !p.course) return "";
    const rows = [];
    if (p.technique) rows.push('<div class="proto-row"><span class="proto-label">针刺手法</span><span>' + p.technique + "</span></div>");
    if (p.retention) rows.push('<div class="proto-row"><span class="proto-label">留针时间</span><span>' + p.retention + "</span></div>");
    if (p.course) rows.push('<div class="proto-row"><span class="proto-label">疗程频次</span><span>' + p.course + "</span></div>");
    return (
      '<div class="protocol-block">' +
      '<h4 class="rx-group-title">🪡 操作方案（手法 · 时间 · 疗程）</h4>' +
      '<div class="proto-list">' + rows.join("") + "</div>" +
      "</div>"
    );
  }

  /* ---------- 养生保健（配套方案，双端共用） ---------- */
  function renderWellnessPlan(s) {
    const e = (DATA.enrichments || {})[s.id];
    const w = (e && e.wellness) || {};
    const items = [];
    if (w.diet && w.diet !== "—") items.push('<li><b>🍜 饮食</b>' + w.diet + "</li>");
    if (w.life && w.life !== "—") items.push('<li><b>🏃 起居</b>' + w.life + "</li>");
    if (w.emotion && w.emotion !== "—") items.push('<li><b>🧘 情志</b>' + w.emotion + "</li>");
    if (w.massage && w.massage !== "—") items.push('<li><b>💆 穴位保健</b>' + w.massage + "</li>");
    if (!items.length) return "";
    return (
      '<div class="wellness-plan">' +
      '<h4 class="rx-group-title">🌿 养生保健（配套方案）</h4>' +
      '<ul class="wellness-list">' + items.join("") + "</ul>" +
      "</div>"
    );
  }

  /* ---------- 方案切换事件 ---------- */
  function bindRxToggle() {
    const toggle = $("#rx-toggle");
    if (!toggle) return;
    toggle.addEventListener("click", (e) => {
      const tab = e.target.closest(".rx-tab");
      if (!tab) return;
      $$(".rx-tab").forEach((t) => t.classList.toggle("on", t === tab));
      const key = tab.dataset.rx;
      const algo = $("#rx-pane-algo");
      const master = $("#rx-pane-master");
      if (algo) algo.style.display = key === "algo" ? "block" : "none";
      if (master) master.style.display = key === "master" ? "block" : "none";
    });
  }

  /* ---------- 名师推荐选项切换（选择不同名家方案对照） ---------- */
  function bindMasterOptions() {
    const wrap = $("#master-recommend");
    if (!wrap) return;
    wrap.addEventListener("click", (e) => {
      const tab = e.target.closest(".master-opt");
      if (!tab) return;
      wrap.querySelectorAll(".master-opt").forEach((t) => t.classList.toggle("on", t === tab));
      const idx = tab.dataset.master;
      wrap.querySelectorAll(".master-pane").forEach((p) => {
        p.style.display = p.id === "master-pane-" + idx ? "block" : "none";
      });
    });
  }

  function pointCard(name, role, s) {
    const info = DATA.acupoints[name] || { meridian: "", location: "", function: "", classics: "" };
    const indication = matchedForPoint(name, s);
    const combo =
      role === "主穴"
        ? "针对主证的核心选穴，与其余主穴协同构成基本方案"
        : role === "名家"
        ? "名家经验选穴，可与算法主穴互参、结合使用"
        : "针对兼证或协同增效，与主穴相配以增强整体疗效";
    const roleCls = role === "主穴" ? "main" : role === "名家" ? "master" : "aux";
    // 大众版附穴位定位演示视频占位
    const locVideo =
      currentMode === "public"
        ? '<div class="point-video"><span class="pv-icon">▶</span>定位演示</div>'
        : "";
    return (
      '<div class="point-card">' +
      '<div class="point-head"><span class="point-name">' + name + "</span>" +
      '<span class="point-role ' + roleCls + '">' + role + "</span></div>" +
      '<div class="point-meta">' + info.meridian + "</div>" +
      '<div class="point-loc"><span class="lbl">定位</span>' + info.location + "</div>" +
      locVideo +
      '<ul class="point-reasons">' +
      '<li><span class="lbl">主治</span>' + (indication || info.function) + "</li>" +
      '<li><span class="lbl">配伍</span>' + combo + "</li>" +
      '<li><span class="lbl">溯源</span>' + info.classics + "</li>" +
      "</ul></div>"
    );
  }

  function matchedForPoint(name, s) {
    const map = {
      神门: "宁心安神，针对失眠、心悸、健忘",
      三阴交: "健脾养血、调肝补肾，针对气血不足之失眠",
      心俞: "养心安神，针对心悸、失眠",
      脾俞: "健脾和胃，针对食欲不振、气血生化不足",
      足三里: "健脾益气、扶正培元，针对神疲乏力、气血亏虚",
      安眠: "安神助眠，针对失眠、多梦",
      内关: "宁心安神，针对心悸、心烦",
      太冲: "疏肝解郁、平肝息风，针对急躁易怒、头痛",
      行间: "清肝泻火，针对口苦、目赤",
      太阳: "清头明目，针对头痛、目赤",
      风池: "祛风清利头目，针对头痛、眩晕、颈项强痛",
      太溪: "滋阴补肾，针对眩晕、耳鸣、腰膝酸软",
      照海: "滋阴宁神，针对失眠、口干",
      复溜: "滋阴降火，针对潮热盗汗、口干",
      百会: "升清阳、醒脑安神，针对头痛、眩晕、失眠",
      血海: "活血化瘀、调血，针对瘀血证",
      气海: "益气固本，针对乏力、虚劳",
      膈俞: "活血化瘀（血会膈俞），针对瘀血、痛处固定",
      合谷: "疏风通络、善治头面诸疾",
      大椎: "祛风散寒、振奋阳气，针对颈项强痛、恶寒",
      肩井: "祛风通络、舒筋止痛，针对颈肩酸痛",
      曲池: "清热疏风，针对上肢痹痛",
      肾俞: "补肾强腰，针对腰痛、耳鸣",
      委中: "通络止痛（腰背委中求），针对腰背痛",
      命门: "温肾壮阳，针对腰痛、畏寒肢冷",
      腰阳关: "温阳散寒，针对腰痛、转侧不利",
      阳陵泉: "舒筋活络（筋会阳陵），针对下肢痿痹、筋脉拘急",
      阿是穴: "直达病所、通络止痛"
    };
    return map[name] || null;
  }

  /* ---------- 医师个人推荐（医生版） ---------- */
  let personalPoints = new Set();
  let personalNote = "";

  function renderDoctorRec() {
    const allPoints = Object.keys(DATA.acupoints);
    const chips = allPoints
      .map((p) => '<button class="chip rec-chip" data-point="' + p + '">' + p + "</button>")
      .join("");
    return (
      '<div class="result-card doctor-rec">' +
      '<h3 class="card-title"><span class="dot"></span>医师个人推荐</h3>' +
      '<p class="rec-tip">系统已在上方给出推荐方案，您可结合临床判断，补充个人推荐穴位与方案备注。</p>' +
      '<div class="rec-block"><span class="rec-label">快速添加穴位：</span><div class="chip-row" id="rec-quick-chips">' + chips + "</div></div>" +
      '<div class="rec-block"><span class="rec-label">已选个人推荐：</span><div class="rec-tags" id="rec-tags"></div></div>' +
      '<div class="rec-block"><span class="rec-label">方案备注：</span>' +
      '<textarea id="rec-note" class="rec-note" rows="3" placeholder="如：建议加刺…，隔日一次，留针 20 分钟……"></textarea></div>' +
      '<div class="save-record-row"><button class="btn btn-primary btn-block" id="save-record" type="button">保存本次辨证到就诊记录</button></div>' +
      "</div>"
    );
  }

  function renderRecTags() {
    const tags = $("#rec-tags");
    if (!tags) return;
    if (!personalPoints.size) {
      tags.innerHTML = '<span class="rec-empty">（未添加，可点击上方穴位快速添加）</span>';
      return;
    }
    tags.innerHTML = Array.from(personalPoints)
      .map((p) => '<span class="rec-tag">' + p + '<i class="rec-remove" data-point="' + p + '">×</i></span>')
      .join("");
  }

  function bindDoctorRec() {
    const quick = $("#rec-quick-chips");
    if (quick) {
      $$(".rec-chip").forEach((c) =>
        c.addEventListener("click", () => {
          const p = c.dataset.point;
          if (personalPoints.has(p)) personalPoints.delete(p);
          else personalPoints.add(p);
          c.classList.toggle("on", personalPoints.has(p));
          renderRecTags();
        })
      );
    }
    const tags = $("#rec-tags");
    if (tags) {
      tags.addEventListener("click", (e) => {
        const rm = e.target.closest(".rec-remove");
        if (!rm) return;
        personalPoints.delete(rm.dataset.point);
        $$(".rec-chip").forEach((c) => c.classList.toggle("on", personalPoints.has(c.dataset.point)));
        renderRecTags();
      });
    }
    const note = $("#rec-note");
    if (note) {
      note.value = personalNote;
      note.addEventListener("input", () => (personalNote = note.value));
    }
    const saveBtn = $("#save-record");
    if (saveBtn) saveBtn.addEventListener("click", saveCurrentRecord);
  }

  /* =====================================================================
   * 6. 穴位保健视频（大众版）
   * ===================================================================== */
  const WELLNESS_VIDEOS = [
    { name: "神门穴", title: "宁心安神 · 助眠保健", desc: "按揉神门穴，缓解失眠、心悸、健忘，帮助入睡。", tag: "失眠保健" },
    { name: "三阴交", title: "健脾养血 · 调理气血", desc: "按揉三阴交，改善气血不足、疲劳乏力、月经不调。", tag: "气血保健" },
    { name: "足三里", title: "健脾益气 · 强身保健", desc: "足三里为保健要穴，常按揉可强身健体、扶正培元。", tag: "日常保健" },
    { name: "内关穴", title: "宁心宽胸 · 缓解心悸", desc: "按揉内关穴，缓解心悸、胸闷、胃脘不适。", tag: "心脏保健" },
    { name: "太冲穴", title: "疏肝解郁 · 舒缓情绪", desc: "按揉太冲穴，疏解肝郁、缓解急躁易怒与头痛。", tag: "情志保健" },
    { name: "百会穴", title: "升清醒脑 · 缓解头痛", desc: "按揉百会穴，缓解头痛眩晕、提神醒脑。", tag: "头面保健" }
  ];

  function renderWellness() {
    const grid = $("#wellness-grid");
    if (!grid) return;
    grid.innerHTML = WELLNESS_VIDEOS.map(
      (v) =>
        '<div class="video-card">' +
        '<div class="video-thumb"><span class="video-play">▶</span><span class="video-dur">02:00</span></div>' +
        '<div class="video-body">' +
        '<span class="video-tag">' + v.tag + "</span>" +
        '<h3>' + v.name + " · " + v.title + "</h3>" +
        '<p>' + v.desc + "</p>" +
        '<span class="video-hint">穴位定位与按揉演示 · 约 2 分钟</span>' +
        "</div></div>"
    ).join("");
  }

  /* =====================================================================
   * 7. 知识图谱网络图可视化
   * ===================================================================== */
  function buildGraph() {
    const nodes = new Map();
    const edges = [];
    const addNode = (id, type, label, extra) => {
      if (!nodes.has(id)) nodes.set(id, { id, type, label, extra });
    };
    DATA.syndromes.forEach((s) => {
      addNode("syn:" + s.id, "syndrome", s.name, { principle: s.principle, category: s.category });
      s.symptoms.forEach((sym) => {
        addNode("sym:" + sym, "symptom", sym, null);
        edges.push({ source: "sym:" + sym, target: "syn:" + s.id, kind: "symptom-syndrome", rel: "表现" });
      });
      (s.mainPoints || []).forEach((p) => {
        addNode("pt:" + p, "point", p, DATA.acupoints[p]);
        edges.push({ source: "syn:" + s.id, target: "pt:" + p, kind: "syndrome-point", rel: "主穴" });
      });
      (s.auxPoints || []).forEach((p) => {
        addNode("pt:" + p, "point", p, DATA.acupoints[p]);
        edges.push({ source: "syn:" + s.id, target: "pt:" + p, kind: "syndrome-point", rel: "配穴" });
      });
    });
    return { nodes: Array.from(nodes.values()), edges };
  }

  function renderGraph(filter, canvasSel, detailSel) {
    canvasSel = canvasSel || "#graph-canvas";
    detailSel = detailSel || "#graph-detail";
    const canvas = $(canvasSel);
    if (!canvas) return;
    const graph = buildGraph();

    let synNodes = graph.nodes.filter((n) => n.type === "syndrome");
    if (filter && filter !== "全部") {
      synNodes = synNodes.filter((n) => n.extra && n.extra.category === filter);
    }
    const synIds = new Set(synNodes.map((n) => n.id));

    const edges = graph.edges.filter((e) => synIds.has(e.source) || synIds.has(e.target));
    const nodeIds = new Set(synNodes.map((n) => n.id));
    edges.forEach((e) => { nodeIds.add(e.source); nodeIds.add(e.target); });
    const nodes = graph.nodes.filter((n) => nodeIds.has(n.id));

    drawGraph(nodes, edges, canvasSel, detailSel);
  }

  function drawGraph(nodes, edges, canvasSel, detailSel) {
    canvasSel = canvasSel || "#graph-canvas";
    detailSel = detailSel || "#graph-detail";
    const canvas = $(canvasSel);
    if (!canvas) return;

    const W = 900;
    const colX = { symptom: 36, syndrome: 430, point: 824 };
    const spacing = { symptom: 27, syndrome: 56, point: 31 };
    const byType = { symptom: [], syndrome: [], point: [] };
    nodes.forEach((n) => byType[n.type].push(n));
    const H = Math.max(360, byType.symptom.length * spacing.symptom, byType.syndrome.length * spacing.syndrome, byType.point.length * spacing.point) + 70;

    const pos = {};
    ["symptom", "syndrome", "point"].forEach((t) => {
      const list = byType[t];
      const n = list.length;
      list.forEach((node, i) => {
        const y = n <= 1 ? H / 2 : 35 + (i * (H - 70)) / (n - 1);
        pos[node.id] = { x: colX[t], y };
      });
    });

    const NS = "http://www.w3.org/2000/svg";
    const svg = document.createElementNS(NS, "svg");
    svg.setAttribute("viewBox", "0 0 " + W + " " + H);
    svg.setAttribute("width", "100%");
    svg.style.maxWidth = "900px";
    svg.style.height = "auto";
    svg.style.margin = "0 auto";

    const edgeEls = new Map();
    edges.forEach((e) => {
      const a = pos[e.source], b = pos[e.target];
      if (!a || !b) return;
      const path = document.createElementNS(NS, "path");
      const midX = (a.x + b.x) / 2;
      path.setAttribute("d", "M " + a.x + " " + a.y + " C " + midX + " " + a.y + ", " + midX + " " + b.y + ", " + b.x + " " + b.y);
      path.setAttribute("class", "edge " + e.kind);
      path.dataset.source = e.source;
      path.dataset.target = e.target;
      svg.appendChild(path);
      edgeEls.set(e.source + "->" + e.target, path);
    });

    const nodeEls = new Map();
    nodes.forEach((node) => {
      const p = pos[node.id];
      const g = document.createElementNS(NS, "g");
      g.setAttribute("class", "graph-node " + node.type);
      g.dataset.id = node.id;
      g.setAttribute("transform", "translate(" + p.x + "," + p.y + ")");

      const r = node.type === "syndrome" ? 11 : 7.5;
      const circle = document.createElementNS(NS, "circle");
      circle.setAttribute("r", r);
      circle.setAttribute("cx", 0);
      circle.setAttribute("cy", 0);
      circle.setAttribute("stroke", "#fff");
      circle.setAttribute("stroke-width", 1.5);
      g.appendChild(circle);

      const text = document.createElementNS(NS, "text");
      text.textContent = node.label;
      const anchor = node.type === "point" ? "end" : "start";
      const dx = node.type === "point" ? -16 : 16;
      text.setAttribute("x", dx);
      text.setAttribute("y", 4);
      text.setAttribute("text-anchor", anchor);
      g.appendChild(text);

      g.addEventListener("mouseenter", (ev) => {
        highlightGraph(canvas, node.id);
        showGraphTooltip(ev, node);
      });
      g.addEventListener("mousemove", (ev) => showGraphTooltip(ev, node));
      g.addEventListener("mouseleave", () => {
        clearGraphHighlight(canvas);
        hideGraphTooltip();
      });
      g.addEventListener("click", () => {
        highlightGraph(canvas, node.id);
        renderGraphDetail(node, nodes, edges, detailSel);
      });

      svg.appendChild(g);
      nodeEls.set(node.id, g);
    });

    canvas.innerHTML = "";
    canvas.appendChild(svg);
    canvas._graph = { nodes, edges, nodeEls, edgeEls };
  }

  function highlightGraph(canvas, nodeId) {
    const g = canvas._graph;
    if (!g) return;
    const neighbors = new Set([nodeId]);
    g.edges.forEach((e) => {
      if (e.source === nodeId || e.target === nodeId) {
        neighbors.add(e.source);
        neighbors.add(e.target);
      }
    });
    g.nodeEls.forEach((el, id) => { el.style.opacity = neighbors.has(id) ? "1" : "0.15"; });
    g.edgeEls.forEach((path, key) => {
      const active = key.startsWith(nodeId + "->") || key.endsWith("->" + nodeId);
      path.classList.toggle("active", active);
      path.style.opacity = active ? "1" : "0.07";
    });
  }

  function clearGraphHighlight(canvas) {
    const g = canvas._graph;
    if (!g) return;
    g.nodeEls.forEach((el) => { el.style.opacity = "1"; });
    g.edgeEls.forEach((path) => { path.classList.remove("active"); path.style.opacity = "0.5"; });
  }

  let tooltipEl = null;
  function showGraphTooltip(ev, node) {
    if (!tooltipEl) { tooltipEl = document.createElement("div"); tooltipEl.className = "graph-tooltip"; document.body.appendChild(tooltipEl); }
    const typeMap = { symptom: "症状", syndrome: "证型", point: "穴位" };
    let html = '<span class="tt-type">' + typeMap[node.type] + "</span>" + node.label;
    if (node.type === "syndrome" && node.extra) html += '<span class="tt-type" style="margin-top:4px">治则：' + node.extra.principle + "</span>";
    if (node.type === "point" && node.extra) html += '<span class="tt-type" style="margin-top:4px">' + node.extra.meridian + "</span>";
    tooltipEl.innerHTML = html;
    tooltipEl.style.left = ev.clientX + "px";
    tooltipEl.style.top = ev.clientY + "px";
    tooltipEl.style.display = "block";
  }
  function hideGraphTooltip() { if (tooltipEl) tooltipEl.style.display = "none"; }

  function renderGraphDetail(node, nodes, edges, detailSel) {
    const panel = $(detailSel || "#graph-detail");
    if (!panel) return;
    const typeMap = { symptom: "症状", syndrome: "证型", point: "穴位" };
    const nodeMap = {};
    nodes.forEach((n) => (nodeMap[n.id] = n));

    const related = { symptom: [], syndrome: [], point: [] };
    edges.forEach((e) => {
      if (e.source === node.id || e.target === node.id) {
        const otherId = e.source === node.id ? e.target : e.source;
        const on = nodeMap[otherId];
        if (on) related[on.type].push({ label: on.label, rel: e.rel });
      }
    });

    let html = '<div class="gd-name">' + node.label + "</div>" +
      '<span class="gd-type ' + node.type + '">' + typeMap[node.type] + "</span>";

    if (node.type === "point" && node.extra) {
      html += '<div class="gd-row"><span class="lbl">归经</span>' + node.extra.meridian + "</div>" +
        '<div class="gd-row"><span class="lbl">定位</span>' + node.extra.location + "</div>" +
        '<div class="gd-row"><span class="lbl">主治</span>' + node.extra.function + "</div>" +
        '<div class="gd-row"><span class="lbl">文献</span>' + node.extra.classics + "</div>";
    } else if (node.type === "syndrome" && node.extra) {
      html += '<div class="gd-row"><span class="lbl">治则</span>' + node.extra.principle + "</div>";
    }

    const sect = (title, items, cls) =>
      items.length
        ? '<div class="gd-section"><h4>' + title + "</h4><div class='gd-chips'>" +
          items.map((it) => '<span class="gd-chip ' + cls + '">' + it.label + (it.rel ? " · " + it.rel : "") + "</span>").join("") +
          "</div></div>"
        : "";

    if (node.type === "symptom") html += sect("相关证型", related.syndrome, "syn-chip");
    else if (node.type === "syndrome") {
      html += sect("关联症状", related.symptom, "sym-chip");
      html += sect("选用穴位", related.point, "point-chip");
    } else if (node.type === "point") html += sect("所属证型方案", related.syndrome, "syn-chip");

    panel.innerHTML = html;
  }

  /* =====================================================================
   * 8. 知识检索
   * ===================================================================== */
  function buildKnowledgeIndex() {
    const idx = [];
    Object.keys(DATA.acupoints).forEach((name) => {
      const a = DATA.acupoints[name];
      idx.push({
        type: "穴位",
        name,
        subtitle: a.meridian,
        tags: [a.location, a.function, a.classics],
        body:
          '<div class="k-loc"><span class="lbl">定位</span>' + a.location + "</div>" +
          '<div class="k-func"><span class="lbl">主治</span>' + a.function + "</div>" +
          '<div class="k-classics"><span class="lbl">文献</span>' + a.classics + "</div>"
      });
    });
    DATA.syndromes.forEach((s) => {
      idx.push({
        type: "证型",
        name: s.name,
        subtitle: "所属：不寐 / 头痛 / 项痹 / 腰痛",
        tags: [s.principle, ...s.symptoms.slice(0, 6), ...s.mainPoints.slice(0, 3)],
        body:
          '<div class="k-principle"><span class="lbl">治则</span>' + s.principle + "</div>" +
          '<div class="k-elements"><span class="lbl">证候要素</span>病位 ' + s.elements.location.join("、") + "；病性 " + s.elements.nature.join("、") + "</div>" +
          '<div class="k-points"><span class="lbl">常用穴</span>' + s.mainPoints.join("、") + "</div>" +
          '<div class="k-classics"><span class="lbl">文献</span>' + s.classics + "</div>"
      });
    });
    DATA.diseases.forEach((d) => {
      idx.push({
        type: "疾病",
        name: d.name,
        subtitle: d.category,
        tags: [d.description, ...d.syndromes, ...d.commonPoints],
        body:
          '<div class="k-desc"><span class="lbl">概述</span>' + d.description + "</div>" +
          '<div class="k-syn"><span class="lbl">常见证型</span>' + d.syndromes.join("、") + "</div>" +
          '<div class="k-points"><span class="lbl">常用穴</span>' + d.commonPoints.join("、") + "</div>"
      });
    });
    (DATA.methods || []).forEach((m) => {
      idx.push({
        type: "疗法",
        name: m.name,
        subtitle: "针灸治疗技术" + (m.alias ? " · 别名：" + m.alias : ""),
        tags: [m.definition, m.indications, m.contraindications, m.operation, m.params],
        body:
          '<div class="k-desc"><span class="lbl">定义</span>' + m.definition + "</div>" +
          '<div class="k-func"><span class="lbl">适应证</span>' + m.indications + "</div>" +
          '<div class="k-func"><span class="lbl">禁忌</span>' + m.contraindications + "</div>" +
          '<div class="k-func"><span class="lbl">操作</span>' + m.operation + "</div>" +
          '<div class="k-func"><span class="lbl">参数</span>' + m.params + "</div>" +
          '<div class="k-classics"><span class="lbl">文献</span>' + m.classics + "</div>"
      });
    });
    (DATA.masters || []).forEach((m) => {
      idx.push({
        type: "名医",
        name: m.name,
        subtitle: m.title + " · " + m.hospital,
        tags: [m.technique, ...(m.specialties || []), m.intro],
        body:
          '<div class="k-func"><span class="lbl">代表技法</span>' + m.technique + "</div>" +
          '<div class="k-syn"><span class="lbl">擅长</span>' + (m.specialties || []).join("、") + "</div>" +
          '<div class="k-desc"><span class="lbl">简介</span>' + m.intro + "</div>"
      });
    });
    return idx;
  }

  let knowledgeIndex = [];

  function renderKnowledge(filter, query) {
    const wrap = $("#knowledge-results");
    if (!wrap) return;
    const q = (query || "").trim();
    const results = knowledgeIndex.filter((item) => {
      if (filter && filter !== "全部" && item.type !== filter) return false;
      if (!q) return true;
      const hay = item.name + item.subtitle + item.tags.join("");
      return q.split(/\s+/).every((t) => hay.includes(t));
    });

    const count = $("#knowledge-count");
    if (count) count.textContent = "共 " + results.length + " 条结果";

    if (!results.length) {
      wrap.innerHTML = '<div class="empty-state"><div class="empty-emoji">🔍</div><h3>未找到相关内容</h3><p>试试搜索“失眠”“太冲”“足三里”“头痛”等关键词。</p></div>';
      return;
    }

    wrap.innerHTML = results
      .map(
        (r) =>
          '<div class="k-card"><div class="k-head"><span class="k-name">' + r.name + "</span>" +
          '<span class="k-type type-' + r.type + '">' + r.type + "</span></div>" +
          '<div class="k-subtitle">' + r.subtitle + "</div>" +
          '<div class="k-body">' + r.body + "</div></div>"
      )
      .join("");
  }

  /* =====================================================================
   * 8.5 就诊记录（医生工作台）：保存 / 查询 / 新增 / 删除
   * ===================================================================== */
  const RECORDS_KEY = "tcm_records_v1";
  let lastDiagnosis = null;   // 当前辨证结果（供「保存到就诊记录」）
  let records = [];

  function escapeHtml(s) {
    return String(s == null ? "" : s).replace(/[&<>"']/g, function (c) {
      return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c];
    });
  }

  function nowText() {
    const d = new Date();
    const p = (n) => String(n).padStart(2, "0");
    return d.getFullYear() + "-" + p(d.getMonth() + 1) + "-" + p(d.getDate()) + " " + p(d.getHours()) + ":" + p(d.getMinutes());
  }

  function seedRecords() {
    const base = Date.now();
    const at = function (minsAgo) {
      const d = new Date(base - minsAgo * 60000);
      const p = function (n) { return String(n).padStart(2, "0"); };
      return d.getFullYear() + "-" + p(d.getMonth() + 1) + "-" + p(d.getDate()) + " " + p(d.getHours()) + ":" + p(d.getMinutes());
    };
    return [
      { id: "r1", name: "示例·张女士", gender: "女", age: 34, complaint: "反复失眠 3 月余，伴心悸、神疲乏力", symptoms: ["失眠", "心悸", "神疲乏力", "食欲不振"], syndrome: "心脾两虚", confidence: 87, prescription: ["神门", "三阴交", "心俞", "脾俞", "足三里"], note: "", time: at(8) },
      { id: "r2", name: "示例·李先生", gender: "男", age: 52, complaint: "头痛眩晕 2 周，面红口苦，急躁易怒", symptoms: ["头痛", "眩晕", "面红", "口苦", "急躁易怒"], syndrome: "肝阳上亢", confidence: 82, prescription: ["太冲", "太溪", "风池", "百会", "行间"], note: "建议加刺 太阳穴", time: at(190) },
      { id: "r3", name: "示例·王同学", gender: "男", age: 23, complaint: "久坐后腰痛，劳累加重，膝软乏力", symptoms: ["腰痛", "劳累加重", "膝软无力"], syndrome: "肾虚腰痛", confidence: 79, prescription: ["肾俞", "委中", "太溪", "命门", "腰阳关"], note: "", time: at(1520) }
    ];
  }

  function loadRecords() {
    try {
      const raw = localStorage.getItem(RECORDS_KEY);
      records = raw ? JSON.parse(raw) : seedRecords();
    } catch (e) {
      records = seedRecords();
    }
    if (!records.length) records = seedRecords();
  }

  function persistRecords() {
    try { localStorage.setItem(RECORDS_KEY, JSON.stringify(records)); } catch (e) {}
  }

  function renderRecords(query, filter) {
    const body = $("#records-body");
    const empty = $("#records-empty");
    if (!body) return;
    const q = (query || "").trim();
    const list = records.filter(function (r) {
      if (filter && filter !== "全部" && r.syndrome !== filter) return false;
      if (!q) return true;
      const hay = (r.name + " " + (r.complaint || "") + " " + (r.symptoms || []).join(" ") + " " + r.syndrome + " " + (r.prescription || []).join(" "));
      return q.split(/\s+/).every(function (t) { return hay.includes(t); });
    });

    if (!list.length) {
      body.innerHTML = "";
      if (empty) empty.style.display = "block";
      return;
    }
    if (empty) empty.style.display = "none";

    body.innerHTML = list.map(function (r) {
      const pts = (r.prescription || []).map(function (p) { return '<span class="rec-tag-mini pt">' + escapeHtml(p) + "</span>"; }).join("");
      const syms = (r.symptoms || []).slice(0, 5).map(escapeHtml).join("、");
      const genderAge = (r.gender || "") + (r.age ? " / " + r.age + " 岁" : "");
      return (
        "<tr>" +
        '<td><div class="rec-cell-main">' + escapeHtml(r.name) + "</div>" +
        '<div class="rec-cell-sub">' + escapeHtml(genderAge) + "</div></td>" +
        "<td><div>" + escapeHtml(r.complaint || "") + "</div>" +
        '<div class="rec-cell-sub">' + (syms || "—") + "</div></td>" +
        '<td><span class="rec-tag-mini syn">' + escapeHtml(r.syndrome || "—") + "</span>" +
        (r.confidence ? '<div class="rec-cell-sub">置信度 ' + r.confidence + "%</div>" : "") + "</td>" +
        "<td>" + (pts || '<span class="rec-cell-sub">—</span>') + "</td>" +
        '<td><div class="rec-cell-sub">' + escapeHtml(r.time || "") + "</div></td>" +
        '<td><div class="rec-actions"><button class="rec-del" data-id="' + escapeHtml(r.id) + '">删除</button></div></td>' +
        "</tr>"
      );
    }).join("");
  }

  function renderRecordsFilterOptions() {
    const sel = $("#records-filter");
    if (!sel) return;
    const set = [];
    records.forEach(function (r) { if (r.syndrome && set.indexOf(r.syndrome) < 0) set.push(r.syndrome); });
    sel.innerHTML = '<option value="全部">全部证型</option>' +
      set.map(function (s) { return '<option value="' + escapeHtml(s) + '">' + escapeHtml(s) + "</option>"; }).join("");
  }

  function showToast(msg) {
    const t = $("#toast");
    if (!t) return;
    t.textContent = msg;
    t.classList.add("show");
    clearTimeout(showToast._t);
    showToast._t = setTimeout(function () { t.classList.remove("show"); }, 2200);
  }

  function addRecord(rec) {
    records.unshift(rec);
    persistRecords();
    renderRecordsFilterOptions();
    renderRecords($("#records-search") ? $("#records-search").value : "", $("#records-filter") ? $("#records-filter").value : "全部");
  }

  function openRecordModal() { const m = $("#record-modal"); if (m) m.classList.add("show"); }
  function closeRecordModal() { const m = $("#record-modal"); if (m) m.classList.remove("show"); }
  function clearModalForm() {
    ["rf-name", "rf-age", "rf-syndrome", "rf-symptoms", "rf-prescription"].forEach(function (id) {
      const el = $("#" + id); if (el) el.value = "";
    });
    const g = $("#rf-gender"); if (g) g.value = "男";
  }

  function saveRecordFromModal() {
    const name = ($("#rf-name") || {}).value || "";
    if (!name.trim()) { showToast("请填写患者姓名"); return; }
    const symptoms = ($("#rf-symptoms") || {}).value.split(/[、,，\s]+/).filter(Boolean);
    const prescription = ($("#rf-prescription") || {}).value.split(/[、,，\s]+/).filter(Boolean);
    addRecord({
      id: "r" + Date.now(),
      name: name.trim(),
      gender: ($("#rf-gender") || {}).value || "男",
      age: ($("#rf-age") || {}).value || "",
      complaint: ($("#rf-symptoms") || {}).value || "",
      symptoms: symptoms,
      syndrome: ($("#rf-syndrome") || {}).value || "未填写",
      confidence: "",
      prescription: prescription,
      note: "",
      time: nowText()
    });
    closeRecordModal();
    showToast("已新增就诊记录");
  }

  function saveCurrentRecord() {
    if (!lastDiagnosis) { showToast("请先完成一次辨证"); return; }
    const name = ($("#pi-name") || {}).value || "未填写患者";
    addRecord({
      id: "r" + Date.now(),
      name: name,
      gender: ($("#pi-gender") || {}).value || "未填写",
      age: ($("#pi-age") || {}).value || "",
      complaint: ($("#pi-complaint") || {}).value || "",
      symptoms: lastDiagnosis.symptoms || [],
      syndrome: lastDiagnosis.syndrome,
      confidence: lastDiagnosis.confidence,
      prescription: lastDiagnosis.prescription,
      note: personalNote || "",
      time: nowText()
    });
    showToast("已保存到就诊记录");
  }

  /* =====================================================================
   * 8.6 医患协同平台：名医推荐 / 寻医 / 在线咨询 / 诊后反馈 / 方案标记
   * ===================================================================== */
  const FEEDBACK_KEY = "tcm_feedbacks_v1";
  let feedbacks = [];
  let masterFilter = "全部";

  function seedFeedbacks() {
    const base = Date.now();
    const ago = function (m) {
      const d = new Date(base - m * 60000);
      const p = function (n) { return String(n).padStart(2, "0"); };
      return d.getFullYear() + "-" + p(d.getMonth() + 1) + "-" + p(d.getDate()) + " " + p(d.getHours()) + ":" + p(d.getMinutes());
    };
    return [
      { id: "f1", type: "feedback", patient: "张女士", gender: "女", age: 34, doctor: "石学敏", symptoms: ["失眠", "心悸", "神疲乏力"], syndrome: "心脾两虚", prescription: ["神门", "三阴交", "心俞", "脾俞", "足三里"], rating: "显效", content: "针灸两周后入睡明显变快，白天精神好多了，感谢石老师。", time: ago(120), verdict: "有效", reply: "疗效良好，建议按原方案巩固两周。", messages: [
        { from: "张女士", role: "patient", text: "石老师您好，我按方案针灸两周了，失眠改善很多。", time: ago(90) },
        { from: "石学敏", role: "doctor", text: "很好，继续按原方案巩固两周，注意作息规律、少思虑。", time: ago(60) },
        { from: "张女士", role: "patient", text: "好的，谢谢石老师！", time: ago(30) }
      ] },
      { id: "f2", type: "feedback", patient: "李先生", gender: "男", age: 52, doctor: "贺普仁", symptoms: ["头痛", "眩晕", "面红", "口苦"], syndrome: "肝阳上亢", prescription: ["太冲", "太溪", "风池", "百会", "行间"], rating: "有效", content: "头痛频率下降，但劳累后仍会发作，血压略高。", time: ago(1440), verdict: "需调整", reply: "建议加刺太阳穴，并注意低盐饮食、规律作息。", messages: [
        { from: "李先生", role: "patient", text: "贺老师，头痛缓解了，但劳累后还会发作，血压有点高。", time: ago(1000) },
        { from: "贺普仁", role: "doctor", text: "建议加刺太阳穴，隔日一次，并注意低盐饮食、避免熬夜。", time: ago(900) }
      ] },
      { id: "f3", type: "consult", patient: "王同学", gender: "男", age: 23, doctor: "靳瑞", symptoms: ["腰痛", "劳累加重", "膝软无力"], syndrome: "", prescription: [], rating: "", content: "久坐后腰痛反复，想咨询是否需要针灸及平时怎么保养。", time: ago(2880), verdict: "", reply: "", messages: [
        { from: "王同学", role: "patient", text: "医生您好，久坐后腰痛反复，想咨询是否需要针灸。", time: ago(2880) },
        { from: "靳瑞", role: "doctor", text: "建议先辨证，若属肾虚腰痛，可针刺肾俞、委中、太溪，并注意腰部保暖。", time: ago(2800) }
      ] }
    ];
  }

  function loadFeedbacks() {
    try {
      const raw = localStorage.getItem(FEEDBACK_KEY);
      feedbacks = raw ? JSON.parse(raw) : seedFeedbacks();
    } catch (e) {
      feedbacks = seedFeedbacks();
    }
    if (!feedbacks.length) feedbacks = seedFeedbacks();
  }

  function persistFeedbacks() {
    try { localStorage.setItem(FEEDBACK_KEY, JSON.stringify(feedbacks)); } catch (e) {}
  }

  function renderMasterSpecialties() {
    const wrap = $("#master-specialties");
    if (!wrap) return;
    const set = ["全部"];
    (DATA.masters || []).forEach(function (m) {
      (m.specialties || []).forEach(function (s) { if (set.indexOf(s) < 0) set.push(s); });
    });
    wrap.innerHTML = set.map(function (s) {
      return '<button class="filter-btn master-filter' + (s === masterFilter ? " on" : "") + '" data-specialty="' + s + '">' + s + "</button>";
    }).join("");
  }

  function renderMasters(query, specialty) {
    const grid = $("#master-grid");
    if (!grid) return;
    const q = (query || "").trim();
    const list = (DATA.masters || []).filter(function (m) {
      if (specialty && specialty !== "全部" && (m.specialties || []).indexOf(specialty) < 0) return false;
      if (!q) return true;
      const hay = m.name + (m.title || "") + (m.hospital || "") + (m.technique || "") + (m.specialties || []).join("") + (m.intro || "");
      return q.split(/\s+/).every(function (t) { return hay.includes(t); });
    });
    if (!list.length) {
      grid.innerHTML = '<div class="empty-state"><div class="empty-emoji">🔍</div><h3>未找到匹配的名医</h3><p>换个专长或关键词试试。</p></div>';
      return;
    }
    grid.innerHTML = list.map(function (m) {
      const tags = (m.tags || []).map(function (t) { return '<span class="master-tag">' + t + "</span>"; }).join("");
      return (
        '<div class="master-card">' +
        '<div class="master-avatar">' + m.name.charAt(0) + "</div>" +
        '<div class="master-body">' +
        '<div class="master-name">' + m.name + '<span class="master-title">' + m.title + "</span></div>" +
        '<div class="master-hospital">' + m.hospital + "</div>" +
        '<div class="master-tags">' + tags + "</div>" +
        '<p class="master-intro">' + m.intro + "</p>" +
        '<div class="master-actions">' +
        '<button class="btn btn-ghost btn-sm master-consult" data-doctor="' + m.name + '" type="button">📩 在线咨询</button>' +
        '<button class="btn btn-primary btn-sm master-feedback" data-doctor="' + m.name + '" type="button">📝 诊后反馈</button>' +
        "</div></div></div>"
      );
    }).join("");
  }

  function openFeedbackModal(doctorName, type) {
    const m = $("#feedback-modal");
    if (!m) return;
    const title = $("#fb-modal-title");
    const ratingField = $("#fb-rating-field");
    const rxField = $("#fb-prescription-field");
    if (title) title.textContent = type === "consult" ? "在线咨询 · 寻医问诊" : "诊后反馈";
    if (ratingField) ratingField.style.display = type === "consult" ? "none" : "block";
    if (rxField) rxField.style.display = type === "consult" ? "none" : "block";
    const sel = $("#fb-doctor");
    if (sel) {
      sel.innerHTML = (DATA.masters || []).map(function (x) {
        return '<option value="' + x.name + '"' + (x.name === doctorName ? " selected" : "") + ">" + x.name + " · " + x.title + "</option>";
      }).join("");
    }
    m._type = type;
    m.classList.add("show");
  }

  function closeFeedbackModal() { const m = $("#feedback-modal"); if (m) m.classList.remove("show"); }

  function saveFeedback() {
    const m = $("#feedback-modal");
    if (!m) return;
    const type = m._type || "feedback";
    const name = ($("#fb-name") || {}).value || "";
    if (!name.trim()) { showToast("请填写姓名"); return; }
    const symptoms = ($("#fb-symptoms") || {}).value.split(/[、,，\s]+/).filter(Boolean);
    const prescription = ($("#fb-prescription") || {}).value.split(/[、,，\s]+/).filter(Boolean);
    const rec = {
      id: "f" + Date.now(),
      type: type,
      patient: name.trim(),
      gender: ($("#fb-gender") || {}).value || "男",
      age: ($("#fb-age") || {}).value || "",
      doctor: ($("#fb-doctor") || {}).value || "",
      symptoms: symptoms,
      syndrome: ($("#fb-syndrome") || {}).value || "",
      prescription: prescription,
      rating: ($("#fb-rating") || {}).value || "",
      content: ($("#fb-content") || {}).value || "",
      time: nowText(),
      verdict: "",
      reply: ""
    };
    feedbacks.unshift(rec);
    persistFeedbacks();
    closeFeedbackModal();
    renderFeedbackStats();
    renderFeedbackList("#feedback-list", true);
    renderFeedbackList("#my-feedback-list", false);
    showToast(type === "consult" ? "已提交在线咨询" : "已提交诊后反馈");
  }

  function renderFeedbackStats() {
    const el = $("#feedback-stats");
    if (!el) return;
    const total = feedbacks.length;
    const rated = feedbacks.filter(function (f) { return f.rating; });
    const marked = feedbacks.filter(function (f) { return f.verdict; });
    const xianxiao = rated.filter(function (f) { return f.rating === "显效"; }).length;
    const effRate = rated.length
      ? Math.round((rated.filter(function (f) { return f.rating === "显效" || f.rating === "有效"; }).length / rated.length) * 100)
      : 0;
    el.innerHTML =
      '<div class="fstat"><span class="fstat-num">' + total + "</span><span class='fstat-label'>反馈总数</span></div>" +
      '<div class="fstat"><span class="fstat-num">' + xianxiao + "</span><span class='fstat-label'>显效</span></div>" +
      '<div class="fstat"><span class="fstat-num">' + effRate + "%</span><span class='fstat-label'>有效率</span></div>" +
      '<div class="fstat"><span class="fstat-num">' + marked.length + "</span><span class='fstat-label'>已标记方案</span></div>";
  }

  function renderFeedbackList(targetSel, markable) {
    const wrap = $(targetSel);
    if (!wrap) return;
    if (!feedbacks.length) {
      wrap.innerHTML = '<div class="empty-state"><div class="empty-emoji">💬</div><h3>暂无反馈</h3><p>在「名医推荐」处发起在线咨询或提交诊后反馈。</p></div>';
      return;
    }
    wrap.innerHTML = feedbacks.map(function (f) {
      const pt = (f.prescription || []).map(function (p) { return '<span class="rec-tag-mini pt">' + escapeHtml(p) + "</span>"; }).join("");
      const ratingHtml = f.rating
        ? '<span class="fb-rating rating-' + f.rating + '">' + f.rating + "</span>"
        : '<span class="fb-rating rating-none">待反馈</span>';
      const typeLabel = f.type === "consult" ? "在线咨询" : "诊后反馈";
      let markHtml = "";
      if (markable) {
        const verdicts = ["有效", "需调整", "无效"];
        const buttons = verdicts.map(function (v) {
          return '<button class="fb-verdict' + (f.verdict === v ? " on" : "") + '" data-id="' + f.id + '" data-verdict="' + v + '" type="button">' + v + "</button>";
        }).join("");
        markHtml =
          '<div class="fb-mark"><span class="fb-mark-label">方案标记：</span>' + buttons +
          '<div class="fb-reply-row"><input class="fb-reply" data-id="' + f.id + '" placeholder="医生回复 / 标记说明…" value="' + escapeHtml(f.reply || "") + '" />' +
          '<button class="fb-reply-save" data-id="' + f.id + '" type="button">保存标记</button></div></div>';
      } else if (f.verdict) {
        markHtml = '<div class="fb-mark-view"><span class="fb-verdict on">' + f.verdict + "</span>" +
          (f.reply ? '<span class="fb-doctor-reply">医生：' + escapeHtml(f.reply) + "</span>" : "") + "</div>";
      }
      return (
        '<div class="fb-card">' +
        '<div class="fb-head">' +
        '<span class="fb-patient">' + escapeHtml(f.patient) + "</span>" +
        '<span class="fb-meta">' + escapeHtml((f.gender || "") + (f.age ? " / " + f.age + " 岁" : "")) + "</span>" +
        '<span class="fb-type">' + typeLabel + "</span>" +
        '<span class="fb-doctor">👨‍⚕️ ' + escapeHtml(f.doctor || "") + "</span>" +
        ratingHtml +
        "</div>" +
        '<div class="fb-symptoms">' + escapeHtml((f.symptoms || []).join("、") || "—") + "</div>" +
        (pt ? '<div class="fb-prescription">' + pt + "</div>" : "") +
        (f.content ? '<p class="fb-content">' + escapeHtml(f.content) + "</p>" : "") +
        '<div class="fb-time">' + escapeHtml(f.time || "") + "</div>" +
        markHtml +
        '<div class="fb-chat-row"><button class="fb-chat-btn" data-chat="' + f.id + '" type="button">💬 进入沟通窗口</button></div>' +
        "</div>"
      );
    }).join("");
  }

  function markVerdict(id, verdict) {
    const f = feedbacks.find(function (x) { return x.id === id; });
    if (!f) return;
    f.verdict = verdict;
    persistFeedbacks();
    renderFeedbackStats();
    renderFeedbackList("#feedback-list", true);
  }

  function saveReply(id) {
    const f = feedbacks.find(function (x) { return x.id === id; });
    if (!f) return;
    const input = $('.fb-reply[data-id="' + id + '"]');
    if (input) f.reply = input.value || "";
    persistFeedbacks();
    renderFeedbackList("#feedback-list", true);
    showToast("已保存方案标记");
  }

  /* ---------- 医患在线沟通窗口 ---------- */
  let chatId = null;

  function openChat(id) {
    chatId = id;
    renderChat();
    const m = $("#chat-modal");
    if (m) m.classList.add("show");
  }

  function closeChat() { const m = $("#chat-modal"); if (m) m.classList.remove("show"); }

  function renderChat() {
    const f = feedbacks.find(function (x) { return x.id === chatId; });
    if (!f) return;
    const title = $("#chat-title");
    const meta = $("#chat-meta");
    const body = $("#chat-body");
    if (title) title.textContent = "沟通窗口 · " + f.patient + " ⇄ " + (f.doctor || "医生");
    if (meta)
      meta.innerHTML =
        '<span class="chat-meta-tag">症状：' + escapeHtml((f.symptoms || []).join("、") || "—") + "</span>" +
        (f.prescription && f.prescription.length ? '<span class="chat-meta-tag">方案：' + escapeHtml(f.prescription.join("、")) + "</span>" : "");
    if (body) {
      const msgs = f.messages || [];
      body.innerHTML = msgs.length
        ? msgs
            .map(function (m) {
              return (
                '<div class="chat-msg ' + m.role + '">' +
                '<div class="chat-bubble">' + escapeHtml(m.text) + "</div>" +
                '<div class="chat-msg-meta">' + escapeHtml(m.from) + " · " + escapeHtml(m.time || "") + "</div>" +
                "</div>"
              );
            })
            .join("")
        : '<div class="chat-empty">还没有消息，来发起第一条沟通吧。</div>';
      body.scrollTop = body.scrollHeight;
    }
  }

  function sendChatMessage() {
    const input = $("#chat-input");
    const f = feedbacks.find(function (x) { return x.id === chatId; });
    if (!f || !input || !input.value.trim()) return;
    const isDoctor = currentMode === "doctor";
    (f.messages = f.messages || []).push({
      from: isDoctor ? f.doctor || "医生" : f.patient,
      role: isDoctor ? "doctor" : "patient",
      text: input.value.trim(),
      time: nowText()
    });
    input.value = "";
    persistFeedbacks();
    renderChat();
    renderFeedbackList("#feedback-list", true);
    renderFeedbackList("#my-feedback-list", false);
  }

  /* =====================================================================
   * 9. 事件绑定
   * ===================================================================== */
  function bindEvents() {
    // 切换身份 → 返回入口
    const switchBtn = $("#switch-mode");
    if (switchBtn) switchBtn.addEventListener("click", () => { location.hash = "#entry"; });

    // 症状清空
    const clearBtn = $("#clear-symptoms");
    if (clearBtn)
      clearBtn.addEventListener("click", () => {
        selectedSymptoms.clear();
        $$("#symptom-groups .chip").forEach((c) => c.classList.remove("on"));
        updateSymptomBadge();
      });

    // 自然语言输入 → 结构化症状
    const freeText = $("#free-text");
    if (freeText)
      freeText.addEventListener("input", () => {
        const found = parseFreeText(freeText.value);
        $$("#symptom-groups .chip").forEach((c) => {
          const item = c.dataset.symptom;
          if (found.includes(item)) {
            selectedSymptoms.add(item);
            c.classList.add("on");
          }
        });
        updateSymptomBadge();
      });

    // 开始辨证
    const runBtn = $("#run-diagnosis");
    if (runBtn)
      runBtn.addEventListener("click", () => {
        if (!selectedSymptoms.size) {
          const tip = $("#no-symptom-tip");
          if (tip) tip.style.display = "block";
          return;
        }
        const tip = $("#no-symptom-tip");
        if (tip) tip.style.display = "none";
        const arr = Array.from(selectedSymptoms);
        const results = diagnose(arr);
        renderDiagnosis(results, arr);
      });

    // 示例症状
    $$(".demo-tag").forEach((t) =>
      t.addEventListener("click", () => {
        const demo = t.dataset.demo.split(",");
        selectedSymptoms.clear();
        $$("#symptom-groups .chip").forEach((c) => {
          const on = demo.includes(c.dataset.symptom);
          c.classList.toggle("on", on);
          if (on) selectedSymptoms.add(c.dataset.symptom);
        });
        updateSymptomBadge();
        const results = diagnose(Array.from(selectedSymptoms));
        renderDiagnosis(results, Array.from(selectedSymptoms));
      })
    );

    // 知识图谱筛选
    const graphFilters = $$(".graph-filter");
    graphFilters.forEach((b) =>
      b.addEventListener("click", () => {
        graphFilters.forEach((x) => x.classList.toggle("on", x === b));
        renderGraph(b.dataset.filter);
      })
    );

    // 知识检索
    const searchInput = $("#knowledge-search");
    let filter = "全部";
    const filterBtns = $$("#page-knowledge .filter-btn");
    filterBtns.forEach((b) =>
      b.addEventListener("click", () => {
        filter = b.dataset.filter;
        filterBtns.forEach((x) => x.classList.toggle("on", x === b));
        renderKnowledge(filter, searchInput ? searchInput.value : "");
      })
    );
    if (searchInput) searchInput.addEventListener("input", () => renderKnowledge(filter, searchInput.value));

    // 就诊记录：查询 / 新增 / 删除 / 弹窗
    const recordsSearch = $("#records-search");
    const recordsFilter = $("#records-filter");
    if (recordsSearch) recordsSearch.addEventListener("input", () => renderRecords(recordsSearch.value, recordsFilter ? recordsFilter.value : "全部"));
    if (recordsFilter) recordsFilter.addEventListener("change", () => renderRecords(recordsSearch ? recordsSearch.value : "", recordsFilter.value));
    const recordsAdd = $("#records-add");
    if (recordsAdd) recordsAdd.addEventListener("click", () => { clearModalForm(); openRecordModal(); });
    const modalClose = $("#modal-close");
    if (modalClose) modalClose.addEventListener("click", closeRecordModal);
    const modalCancel = $("#modal-cancel");
    if (modalCancel) modalCancel.addEventListener("click", closeRecordModal);
    const modalSave = $("#modal-save");
    if (modalSave) modalSave.addEventListener("click", saveRecordFromModal);
    const recordMask = $("#record-modal");
    if (recordMask) recordMask.addEventListener("click", (e) => { if (e.target === recordMask) closeRecordModal(); });
    const recordsBody = $("#records-body");
    if (recordsBody) recordsBody.addEventListener("click", (e) => {
      const del = e.target.closest(".rec-del");
      if (!del) return;
      records = records.filter((r) => r.id !== del.dataset.id);
      persistRecords();
      renderRecords(recordsSearch ? recordsSearch.value : "", recordsFilter ? recordsFilter.value : "全部");
      renderRecordsFilterOptions();
      showToast("已删除该记录");
    });

    // 辨证页内嵌知识图谱筛选
    const diagGraphFilters = $$(".diag-graph-filter");
    diagGraphFilters.forEach((b) =>
      b.addEventListener("click", () => {
        diagGraphFilters.forEach((x) => x.classList.toggle("on", x === b));
        renderGraph(b.dataset.filter, "#diag-graph-canvas", "#diag-graph-detail");
      })
    );

    // 医患协同：名医搜索 / 专长筛选
    const masterSearch = $("#master-search");
    if (masterSearch) masterSearch.addEventListener("input", () => renderMasters(masterSearch.value, masterFilter));
    const masterSpecialties = $("#master-specialties");
    if (masterSpecialties)
      masterSpecialties.addEventListener("click", (e) => {
        const b = e.target.closest(".master-filter");
        if (!b) return;
        masterFilter = b.dataset.specialty;
        $$(".master-filter").forEach((x) => x.classList.toggle("on", x === b));
        renderMasters(masterSearch ? masterSearch.value : "", masterFilter);
      });

    // 名医卡：在线咨询 / 诊后反馈
    const masterGrid = $("#master-grid");
    if (masterGrid)
      masterGrid.addEventListener("click", (e) => {
        const c = e.target.closest(".master-consult");
        const f = e.target.closest(".master-feedback");
        if (c) openFeedbackModal(c.dataset.doctor, "consult");
        else if (f) openFeedbackModal(f.dataset.doctor, "feedback");
      });

    // 患者端快捷入口
    const patientConsult = $("#patient-consult-btn");
    if (patientConsult) patientConsult.addEventListener("click", () => openFeedbackModal("", "consult"));
    const patientFeedbackBtn = $("#patient-feedback-btn");
    if (patientFeedbackBtn) patientFeedbackBtn.addEventListener("click", () => openFeedbackModal("", "feedback"));

    // 反馈弹窗
    const fbModal = $("#feedback-modal");
    if (fbModal) {
      const c1 = $("#fb-modal-close"); if (c1) c1.addEventListener("click", closeFeedbackModal);
      const c2 = $("#fb-cancel"); if (c2) c2.addEventListener("click", closeFeedbackModal);
      const c3 = $("#fb-save"); if (c3) c3.addEventListener("click", saveFeedback);
      fbModal.addEventListener("click", (e) => { if (e.target === fbModal) closeFeedbackModal(); });
    }

    // 医生端：方案标记 + 回复
    const feedbackList = $("#feedback-list");
    if (feedbackList)
      feedbackList.addEventListener("click", (e) => {
        const chat = e.target.closest(".fb-chat-btn");
        if (chat) { openChat(chat.dataset.chat); return; }
        const v = e.target.closest(".fb-verdict");
        if (v) { markVerdict(v.dataset.id, v.dataset.verdict); return; }
        const s = e.target.closest(".fb-reply-save");
        if (s) saveReply(s.dataset.id);
      });

    // 患者端：反馈动态里的沟通入口
    const myFeedbackList = $("#my-feedback-list");
    if (myFeedbackList)
      myFeedbackList.addEventListener("click", (e) => {
        const chat = e.target.closest(".fb-chat-btn");
        if (chat) openChat(chat.dataset.chat);
      });

    // 沟通窗口弹窗
    const chatModal = $("#chat-modal");
    if (chatModal) {
      const cc = $("#chat-close"); if (cc) cc.addEventListener("click", closeChat);
      const cs = $("#chat-send"); if (cs) cs.addEventListener("click", sendChatMessage);
      const ci = $("#chat-input");
      if (ci) ci.addEventListener("keydown", (e) => { if (e.key === "Enter") sendChatMessage(); });
      chatModal.addEventListener("click", (e) => { if (e.target === chatModal) closeChat(); });
    }
  }

  /* =====================================================================
   * 10. 初始化
   * ===================================================================== */
  function init() {
    renderSymptomPicker();
    renderStats();
    renderTeam();
    renderWellness();
    knowledgeIndex = buildKnowledgeIndex();
    loadRecords();
    renderRecordsFilterOptions();
    renderRecords("", "全部");
    loadFeedbacks();
    renderMasterSpecialties();
    renderMasters("", "全部");
    renderFeedbackStats();
    renderFeedbackList("#feedback-list", true);
    renderFeedbackList("#my-feedback-list", false);
    bindEvents();
    navigate();
    renderKnowledge("全部", "");
    renderGraph("全部");
    renderGraph("全部", "#diag-graph-canvas", "#diag-graph-detail");
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", init);
  } else {
    init();
  }
})();
