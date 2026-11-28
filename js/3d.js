/* =====================================================================
 *  3D 穴位展示 —— Three.js 人体模型查看器
 *  依赖：three (CDN import map) + GLTFLoader + OrbitControls
 *  数据：window.ACUPOINT_3D（265 穴位世界坐标，与 GLB 模型同一坐标系）+ window.TCM（穴位知识库）
 *  对外暴露：window.TCM3D = { activate, deactivate }
 * ===================================================================== */

import * as THREE from "three";
import { OrbitControls } from "three/addons/controls/OrbitControls.js";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";

(function () {
  "use strict";

  const DATA = window.TCM;
  const MAP3D = window.ACUPOINT_3D;
  if (!MAP3D) return; // 数据文件缺失则不做任何事

  const MODEL_URL = "assets/acupuncture.glb";

  /* ---------- 配置 ---------- */
  const TARGET_HEIGHT = 2.0;      // 模型展示高度（世界单位）
  const MARKER_R = 0.014;         // 穴位标记半径
  const MARKER_HOVER = 1.9;       // 悬停放大倍数
  const MARKER_SELECT = 2.6;      // 选中放大倍数
  const COLOR_HOVER = "#ffffff";
  const COLOR_SELECT = "#ff4d4f";
  const COLOR_BG = 0xeef3f9;

  /* ---------- 状态 ---------- */
  let container, renderer, scene, camera, controls;
  let modelGroup = null;
  let markers = [];                 // 全部穴位 mesh
  const markerByCode = {};          // code -> mesh
  let raycaster, pointer;
  let initialized = false, modelLoaded = false, active = false, loading = false;
  let animationId = null, camTween = null;
  let hovered = null, selected = null;
  let markerScale = MARKER_R;   // 当前世界坐标下的标记半径

  const nameByCode = {};            // code -> 中文名
  if (DATA.acupointCodes) {
    Object.keys(DATA.acupointCodes).forEach((n) => { nameByCode[DATA.acupointCodes[n]] = n; });
  }

  /* ---------- 工具 ---------- */
  const $ = (sel) => document.querySelector(sel);

  /* =====================================================================
   * 初始化 Three.js 场景
   * ===================================================================== */
  function init() {
    if (initialized) return;
    container = $("#model-canvas");
    if (!container) return;
    initialized = true;

    scene = new THREE.Scene();
    scene.background = new THREE.Color(COLOR_BG);

    const aspect = 1;
    camera = new THREE.PerspectiveCamera(45, aspect, 0.01, 100);
    camera.position.set(0, 1, 3.2);

    renderer = new THREE.WebGLRenderer({ antialias: true, alpha: false });
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    renderer.setSize(container.clientWidth, container.clientHeight, false);
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    container.appendChild(renderer.domElement);
    renderer.domElement.style.display = "block";

    controls = new OrbitControls(camera, renderer.domElement);
    controls.enableDamping = true;
    controls.dampingFactor = 0.08;
    controls.minDistance = 0.6;
    controls.maxDistance = 8;
    controls.target.set(0, TARGET_HEIGHT / 2, 0);
    controls.update();

    // 灯光
    scene.add(new THREE.HemisphereLight(0xffffff, 0xc7d4e4, 1.1));
    const dir = new THREE.DirectionalLight(0xffffff, 1.6);
    dir.position.set(3, 5, 4);
    scene.add(dir);
    const dir2 = new THREE.DirectionalLight(0xffffff, 0.5);
    dir2.position.set(-3, 2, -2);
    scene.add(dir2);

    raycaster = new THREE.Raycaster();
    pointer = new THREE.Vector2(-999, -999);

    bindCanvasEvents();
    bindViewButtons();
    buildList();

    window.addEventListener("resize", onResize);
    if (window.ResizeObserver) {
      new ResizeObserver(onResize).observe(container);
    }
  }

  function onResize() {
    if (!container || !renderer) return;
    const w = container.clientWidth, h = container.clientHeight;
    if (!w || !h) return;
    renderer.setSize(w, h, false);
    camera.aspect = w / h;
    camera.updateProjectionMatrix();
  }

  /* =====================================================================
   * 加载模型 + 摆放穴位标注
   * ===================================================================== */
  function loadModel() {
    if (loading || modelLoaded) return;
    loading = true;

    const manager = new THREE.LoadingManager();
    const loadingBox = $("#model-loading");
    const loadingText = $("#model-loading-text");
    const progressBar = $("#model-progress-bar");

    manager.onProgress = function (url, loaded, total) {
      if (!total) return;
      const pct = Math.min(100, Math.round((loaded / total) * 100));
      if (progressBar) progressBar.style.width = pct + "%";
      if (loadingText) loadingText.textContent = "正在加载 3D 模型… " + pct + "%";
    };
    manager.onError = function (url) {
      showModelError("模型文件加载失败，请确认 assets/acupuncture.glb 存在。");
    };

    const loader = new GLTFLoader(manager);
    loader.load(
      MODEL_URL,
      (gltf) => {
        loading = false;
        modelLoaded = true;
        buildScene(gltf);
        if (loadingBox) loadingBox.style.display = "none";
      },
      undefined,
      (err) => {
        loading = false;
        console.error("GLB 加载失败：", err);
        showModelError("模型加载失败。若通过 file:// 打开，请改用本地服务器（如 `python -m http.server`）。");
      }
    );
  }

  function showModelError(msg) {
    const loadingBox = $("#model-loading");
    const errBox = $("#model-error");
    const errText = $("#model-error-text");
    if (loadingBox) loadingBox.style.display = "none";
    if (errText) errText.textContent = msg;
    if (errBox) errBox.style.display = "flex";
  }

  function buildScene(gltf) {
    modelGroup = new THREE.Group();
    modelGroup.add(gltf.scene);

    // 隐藏模型自带的穴位方块标记（改用下方交互式球体，避免双重标记；经络线 tracer 保留）
    gltf.scene.traverse((obj) => {
      if (obj.isMesh && /^Cube/i.test(obj.name || "")) obj.visible = false;
    });

    // 穴位坐标已与 GLB 模型处于同一世界坐标系，直接按坐标摆放标记
    const sphereGeo = new THREE.SphereGeometry(1, 14, 14);
    Object.keys(MAP3D.points).forEach((code) => {
      const p = MAP3D.points[code];

      const mer = MAP3D.meridian[p.m] || { color: "#9aa7b5", name: p.m };
      const mat = new THREE.MeshBasicMaterial({ color: mer.color });
      const mesh = new THREE.Mesh(sphereGeo, mat);
      mesh.position.set(p.x, p.y, p.z);
      mesh.scale.setScalar(MARKER_R);
      mesh.userData = { code, meridian: p.m, color: mer.color, name: nameByCode[code] || null };
      modelGroup.add(mesh);
      markers.push(mesh);
      markerByCode[code] = mesh;
    });

    scene.add(modelGroup);

    // 统一缩放 + 居中 + 脚底对齐原点
    const fullBox = new THREE.Box3().setFromObject(modelGroup);
    const size = fullBox.getSize(new THREE.Vector3());
    const s = size.y ? TARGET_HEIGHT / size.y : 1;
    modelGroup.scale.setScalar(s);

    // 标记半径补偿：让标记在世界坐标下保持恒定大小
    markerScale = MARKER_R / s;
    markers.forEach((m) => m.scale.setScalar(markerScale));

    const minX = fullBox.min.x * s, minY = fullBox.min.y * s, minZ = fullBox.min.z * s;
    const maxX = fullBox.max.x * s, maxZ = fullBox.max.z * s;
    modelGroup.position.x = -(minX + maxX) / 2;
    modelGroup.position.z = -(minZ + maxZ) / 2;
    modelGroup.position.y = -minY;

    fitCamera();
  }

  function fitCamera() {
    const midY = TARGET_HEIGHT / 2;
    const half = TARGET_HEIGHT / 2;
    const dist = (half / Math.tan(THREE.MathUtils.degToRad(camera.fov / 2))) * 1.4;
    camera.position.set(0, midY, dist);
    controls.target.set(0, midY, 0);
    controls.minDistance = dist * 0.3;
    controls.maxDistance = dist * 3;
    controls.update();
  }

  /* =====================================================================
   * 视角切换（正面 / 背面 / 重置）
   * ===================================================================== */
  function setView(dir) {
    if (!modelLoaded) return;
    const midY = TARGET_HEIGHT / 2;
    const half = TARGET_HEIGHT / 2;
    const dist = (half / Math.tan(THREE.MathUtils.degToRad(camera.fov / 2))) * 1.4;
    const target = new THREE.Vector3(0, midY, 0);
    const pos = new THREE.Vector3(0, midY, dir === "back" ? -dist : dist);
    tweenCamera(pos, target);
  }

  function tweenCamera(pos, target) {
    camTween = {
      fromPos: camera.position.clone(),
      toPos: pos,
      fromTgt: controls.target.clone(),
      toTgt: target,
      t: 0,
      dur: 0.55
    };
  }

  function focusMarker(code) {
    const mesh = markerByCode[code];
    if (!mesh) return;
    const wp = mesh.getWorldPosition(new THREE.Vector3());
    const dir = camera.position.clone().sub(controls.target).normalize();
    const dist = camera.position.distanceTo(controls.target);
    const newPos = wp.clone().add(dir.multiplyScalar(Math.max(dist * 0.5, 0.8)));
    tweenCamera(newPos, wp);
  }

  function stepTween(dt) {
    if (!camTween) return;
    camTween.t += dt;
    const k = Math.min(1, camTween.t / camTween.dur);
    const e = k < 0.5 ? 4 * k * k * k : 1 - Math.pow(-2 * k + 2, 3) / 2; // easeInOutCubic
    camera.position.lerpVectors(camTween.fromPos, camTween.toPos, e);
    controls.target.lerpVectors(camTween.fromTgt, camTween.toTgt, e);
    controls.update();
    if (k >= 1) camTween = null;
  }

  /* =====================================================================
   * 渲染循环
   * ===================================================================== */
  function animate(ts) {
    animationId = requestAnimationFrame(animate);
    const dt = lastTs ? (ts - lastTs) / 1000 : 0.016;
    lastTs = ts;
    stepTween(dt);
    controls.update();
    updateHover();
    renderer.render(scene, camera);
  }
  let lastTs = 0;

  /* ---------- 悬停 / 拾取 ---------- */
  function bindCanvasEvents() {
    const el = renderer.domElement;
    el.addEventListener("pointermove", (e) => {
      const r = el.getBoundingClientRect();
      pointer.x = ((e.clientX - r.left) / r.width) * 2 - 1;
      pointer.y = -((e.clientY - r.top) / r.height) * 2 + 1;
      moveTooltip(e);
    });
    el.addEventListener("pointerleave", () => {
      pointer.x = pointer.y = -999;
      hideTooltip();
    });
    el.addEventListener("click", (e) => {
      const hit = pick();
      if (hit) {
        const d = hit.userData;
        selectMarker(d.code);
        if (d.name) renderDetail(d.name);
        else renderGenericDetail(d.code, d.meridian);
      }
    });
    el.style.cursor = "grab";
  }

  function pick() {
    if (!markers.length) return null;
    raycaster.setFromCamera(pointer, camera);
    const hits = raycaster.intersectObjects(markers, false);
    return hits.length ? hits[0].object : null;
  }

  function updateHover() {
    const hit = pick();
    if (hit && hit !== hovered) {
      if (hovered && hovered !== selected) resetMarkerStyle(hovered);
      hovered = hit;
      if (hovered !== selected) {
        hovered.material.color.set(COLOR_HOVER);
        hovered.scale.setScalar(markerScale * MARKER_HOVER);
      }
      showTooltipFor(hovered);
    } else if (!hit && hovered) {
      if (hovered !== selected) resetMarkerStyle(hovered);
      hovered = null;
      hideTooltip();
    } else if (hit === hovered) {
      moveTooltip(window._lastEvt);
    }
  }

  function resetMarkerStyle(mesh) {
    mesh.material.color.set(mesh.userData.color);
    mesh.scale.setScalar(markerScale);
  }

  function selectMarker(code) {
    if (selected) resetMarkerStyle(selected);
    const mesh = markerByCode[code];
    selected = mesh || null;
    if (selected) {
      selected.material.color.set(COLOR_SELECT);
      selected.scale.setScalar(markerScale * MARKER_SELECT);
    }
  }

  /* ---------- 悬停提示 ---------- */
  let tooltip = null;
  function ensureTooltip() {
    if (!tooltip) {
      tooltip = document.createElement("div");
      tooltip.className = "model-tooltip";
      document.body.appendChild(tooltip);
    }
    return tooltip;
  }
  function showTooltipFor(mesh) {
    const d = mesh.userData;
    const mer = MAP3D.meridian[d.meridian];
    const label = d.name ? d.name + " · " + d.code : d.code;
    const tt = ensureTooltip();
    tt.innerHTML = '<span class="tt-title">' + label + "</span>" +
      '<span class="tt-sub">' + (mer ? mer.name : d.meridian) + "</span>";
    tt.style.display = "block";
    moveTooltip(window._lastEvt);
  }
  function moveTooltip(e) {
    if (!tooltip || tooltip.style.display === "none") return;
    if (!e) return;
    window._lastEvt = e;
    tooltip.style.left = e.clientX + 14 + "px";
    tooltip.style.top = e.clientY - 12 + "px";
  }
  function hideTooltip() { if (tooltip) tooltip.style.display = "none"; }

  /* =====================================================================
   * 右侧面板：搜索 + 列表 + 详情
   * ===================================================================== */
  function buildList() {
    const input = $("#model-search");
    if (input) input.addEventListener("input", () => renderList(input.value));
    renderList("");
    renderDetail(Object.keys(DATA.acupoints)[0]);
  }

  function renderList(query) {
    const wrap = $("#model-list");
    if (!wrap) return;
    const q = (query || "").trim().toLowerCase();
    const names = Object.keys(DATA.acupoints);
    const list = names.filter((name) => {
      if (!q) return true;
      const code = DATA.acupointCodes[name] || "";
      const mer = DATA.acupoints[name].meridian;
      return name.includes(q) || code.toLowerCase().includes(q) || mer.toLowerCase().includes(q);
    });

    wrap.innerHTML = list
      .map((name) => {
        const code = DATA.acupointCodes[name] || "";
        const mer = DATA.acupoints[name].meridian;
        return (
          '<button class="model-item" data-name="' + name + '">' +
          '<span class="mi-name">' + name + "</span>" +
          '<span class="mi-meta">' + (code ? '<span class="mi-code">' + code + "</span>" : "") + mer + "</span>" +
          "</button>"
        );
      })
      .join("");

    Array.from(wrap.querySelectorAll(".model-item")).forEach((btn) => {
      btn.addEventListener("click", () => {
        const name = btn.dataset.name;
        renderDetail(name);
        const code = DATA.acupointCodes[name];
        if (code && markerByCode[code]) selectMarker(code);
      });
    });
  }

  function renderDetail(name) {
    const panel = $("#model-detail");
    if (!panel) return;
    const a = DATA.acupoints[name];
    if (!a) return;
    const code = DATA.acupointCodes[name] || "";
    panel.innerHTML =
      '<div class="md-head">' +
      '<div class="md-name">' + name + (code ? '<span class="md-code">' + code + "</span>" : "") + "</div>" +
      '<div class="md-meridian">' + a.meridian + "</div>" +
      "</div>" +
      '<div class="md-row"><span class="md-lbl">定位</span><p>' + a.location + "</p></div>" +
      '<div class="md-row"><span class="md-lbl">主治</span><p>' + a.function + "</p></div>" +
      '<div class="md-row"><span class="md-lbl">文献</span><p>' + a.classics + "</p></div>" +
      (code && markerByCode[code] ? '<button class="btn btn-primary md-locate" data-code="' + code + '">在模型上定位</button>' : '<p class="md-none">该穴位为经外奇穴 / 阿是穴，暂无 3D 坐标标注。</p>');

    const locate = panel.querySelector(".md-locate");
    if (locate) locate.addEventListener("click", () => { selectMarker(locate.dataset.code); focusMarker(locate.dataset.code); });
  }

  function renderGenericDetail(code, meridianCode) {
    const panel = $("#model-detail");
    if (!panel) return;
    const mer = MAP3D.meridian[meridianCode];
    panel.innerHTML =
      '<div class="md-head"><div class="md-name">' + code + "</div>" +
      '<div class="md-meridian">' + (mer ? mer.name : meridianCode) + "</div></div>" +
      '<p class="md-none">该穴位为经络标准穴位，点击右侧列表中的常用穴位可查看定位、主治与文献依据。</p>';
  }

  /* =====================================================================
   * 对外：激活 / 停用（由 app.js 在路由切换时调用）
   * ===================================================================== */
  function activate() {
    init();
    active = true;
    if (!modelLoaded && !loading) loadModel();
    if (!animationId) {
      lastTs = 0;
      animationId = requestAnimationFrame(animate);
    }
    onResize();
  }

  function deactivate() {
    active = false;
    if (animationId) { cancelAnimationFrame(animationId); animationId = null; }
    hideTooltip();
  }

  function bindViewButtons() {
    document.querySelectorAll(".view-btn").forEach((b) => {
      b.addEventListener("click", () => setView(b.dataset.view));
    });
    const retry = $("#model-retry");
    if (retry) {
      retry.addEventListener("click", () => {
        const errBox = $("#model-error");
        if (errBox) errBox.style.display = "none";
        const loadingBox = $("#model-loading");
        if (loadingBox) loadingBox.style.display = "flex";
        loading = false;
        loadModel();
      });
    }
  }

  window.TCM3D = { activate, deactivate, setView };
})();
