/* =========================================================================
   dr-audit.js — 중대재해 이행점검 서류심사(disaster-review.html)의 「내부심사(ISO 45001)」 추가 모듈
   - 하반기(YYYY-H2) 회차에서만 켜짐: 같은 날·같은 점검팀이 이행점검 + 내부심사를 함께 실시
   - 추가 항목 6개: 4.1 · 6.2 · 7.5 · 8.1.3 · 9.1 · 10.2 (적합/부적합/관찰 + 내용)
   - 저장: Firestore dr_audit/{period}__{현장id | HQ}
   - 독립성: 현장 담당제 기준으로 자기 담당 현장을 심사하면 경고, 본사 심사는 「외부 전문가」만 지정
   - 저장 시 후속조치 관리대장(fu_items)에 1줄 자동 등록 (fu-lib.js 필요)
   원본 파일(disaster-review.html)의 함수(renderTabs/renderMain/renderSiteView/persist)를 감싸는 방식이라 본 파일 수정은 최소입니다.
   ========================================================================= */
(function(){
  "use strict";
  const ITEMS = [
    { id: "c41",  no: "4.1",   title: "조직상황 분석 반영", hint: "내·외부 현안, 이해관계자 요구가 조직상황 분석표에 최신으로 반영되어 있는가" },
    { id: "c62",  no: "6.2",   title: "목표·추진계획 달성도", hint: "안전보건 목표와 세부추진계획의 이행·달성 실적(분기 성과측정 포함)" },
    { id: "c75",  no: "7.5",   title: "문서 최신본·개정 이력", hint: "현장 비치 문서가 최신본인지, 개정 이력이 관리되는지" },
    { id: "c813", no: "8.1.3", title: "변경관리", hint: "공법·인원·장비·조직 변경 시 위험성 검토와 승인 기록" },
    { id: "c91",  no: "9.1",   title: "성과측정·모니터링", hint: "측정·모니터링 결과가 기록되고 개선에 활용되는가" },
    { id: "c102", no: "10.2",  title: "시정조치 이행", hint: "이전 점검·심사 지적사항의 시정조치 이행과 효과 확인" }
  ];
  const RES = ["적합", "부적합", "관찰"];
  /* 현장 담당제: 현장명에 key가 포함되면 owner 가 그 현장 담당자 */
  const ASSIGN = [
    { key: "영종도", owner: "오병삼" }, { key: "동두천", owner: "박철민" },
    { key: "완주", owner: "서경포" }, { key: "삼례", owner: "서경포" },
    { key: "전주", owner: "서경포" }, { key: "금암", owner: "서경포" }
  ];
  const HQ = "HQ";
  const esc = s => String(s == null ? "" : s).replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  const isH2 = p => /-H2$/.test(p || "");
  const key = (p, t) => p + "__" + t;
  const DATA = {};      // key -> {auditor, auditorType, date, items:{id:{r,note}}}
  const timers = {};
  let mode = "check";   // check | audit
  let listening = false;

  function ownerOf(siteName){ const a = ASSIGN.find(x => (siteName || "").includes(x.key)); return a ? a.owner : ""; }
  function warnFor(target, d){
    if(target === HQ){
      if(d.auditorType !== "외부 전문가") return "본사(안전보건경영실) 심사 항목은 점검자를 「외부 전문가」로만 지정할 수 있습니다.";
      if(!(d.auditor || "").trim()) return "외부 전문가의 소속·성명을 입력해 주세요.";
      return "";
    }
    const owner = ownerOf(siteName(target));
    if(owner && (d.auditor || "").includes(owner)) return `⚠ 독립성: ${owner}님은 ${siteName(target)}의 담당자입니다. 자기 담당 현장은 내부심사 점검자로 지정할 수 없습니다.`;
    return "";
  }
  function counts(d){
    const it = (d && d.items) || {}; let ng = 0, ob = 0, ok = 0;
    ITEMS.forEach(x => { const r = it[x.id] && it[x.id].r; if(r === "부적합") ng++; else if(r === "관찰") ob++; else if(r === "적합") ok++; });
    return { ng, ob, ok, answered: ng + ob + ok };
  }

  function listen(){
    if(listening || typeof db === "undefined" || !db) return;
    listening = true;
    db.collection("dr_audit").onSnapshot(s => {
      Object.keys(DATA).forEach(k => delete DATA[k]); s.docs.forEach(x => { DATA[x.id] = x.data(); });
      refreshView();
    }, e => console.warn("dr_audit 읽기 실패", e));
  }
  function refreshView(){
    const el = document.getElementById("draAudit");
    if(!el || el.contains(document.activeElement)) return;      // 입력 중에는 다시 그리지 않음
    const t = el.dataset.target; fillCard(el, t);
  }

  async function save(target){
    const p = currentPeriod, k = key(p, target), d = DATA[k] || {};
    if(!db) return;
    try{ await db.collection("dr_audit").doc(k).set({ ...d, period: p, target, updatedAt: new Date().toISOString() }, { merge: true }); }
    catch(e){ console.warn("내부심사 저장 실패", e); const w = document.getElementById("draMsg"); if(w) w.textContent = "저장 실패: 권한 또는 네트워크를 확인해 주세요."; }
    scheduleFu(p, target);
  }
  function setField(target, f, v){
    const k = key(currentPeriod, target); DATA[k] = { ...(DATA[k] || {}), [f]: v };
    clearTimeout(timers[k + f]); timers[k + f] = setTimeout(() => save(target), 500);
  }
  function setItem(target, id, patch, now){
    const k = key(currentPeriod, target), d = DATA[k] || {}, it = { ...(d.items || {}) };
    it[id] = { ...(it[id] || {}), ...patch };
    DATA[k] = { ...d, items: it };
    clearTimeout(timers[k + id]); timers[k + id] = setTimeout(() => save(target), now ? 0 : 500);
  }

  /* ---- 후속조치 관리대장 자동 등록 ---- */
  function scheduleFu(p, target, kind){
    if(!window.FU || !db) return;
    const k = "fu:" + p + target + (kind || "");
    clearTimeout(timers[k]);
    timers[k] = setTimeout(async () => {
      try{
        if(target !== HQ){
          const r = (typeof recordData !== "undefined" && recordData[recKey(p, target)]) || {};
          const low = ALL_RATED(r);
          if(low.answered > 0){
            const ai = DATA[key(p, target)], both = isH2(p) && ai && counts(ai).answered > 0;
            await FU.upsertAuto(db, { id: "ir_" + p + "__" + target, kind: "반기 이행점검", site: siteName(target), noticeDate: r.date || FU.today(),
              doc: `${periodLabel(p)} 중처법 ${both ? "이행점검 겸 내부심사" : "이행점검"} 결과`, findings: low.low, src: "dr" });
          }
        }
        if(isH2(p)){
          const ai = DATA[key(p, target)];
          if(ai && counts(ai).answered > 0){
            await FU.upsertAuto(db, { id: "ia_" + p + "__" + target, kind: "내부심사", site: target === HQ ? "본사" : siteName(target), noticeDate: ai.date || FU.today(),
              doc: `${periodLabel(p)} 내부심사(ISO 45001) 결과`, findings: counts(ai).ng, src: "dr_audit" });
          }
        }
      }catch(e){ console.warn("후속조치 대장 자동 등록 실패(권한 확인)", e); }
    }, 1500);
  }
  function ALL_RATED(r){
    let low = 0, answered = 0;
    SECTIONS.forEach(s => s.items.forEach(it => { const x = r[it.id]; if(x && x.rating && x.rating !== "na"){ answered++; if(x.rating === "low") low++; } }));
    return { low, answered };
  }

  /* ---- 화면 ---- */
  function css(){
    if(document.getElementById("draCss")) return;
    const s = document.createElement("style"); s.id = "draCss";
    s.textContent = `.dra-bar{display:flex;gap:6px;margin:0 0 12px;align-items:center;flex-wrap:wrap}
.dra-bar button{border:1px solid var(--border-soft,#ccd);background:var(--surface-2,#f3f5f8);border-radius:8px;padding:7px 14px;font-weight:700;cursor:pointer;font-size:13px}
.dra-bar button.on{background:#1f4e79;color:#fff;border-color:#1f4e79}
.dra-badge{display:inline-block;background:#fff3cd;color:#7a5b00;border:1px solid #e6c866;border-radius:20px;padding:3px 10px;font-size:12px;font-weight:700}
.dra-card{background:var(--surface,#fff);border:1px solid var(--border-soft,#d9dee5);border-radius:12px;padding:16px;margin-bottom:14px}
.dra-card h3{margin:0 0 4px;font-size:16px}
.dra-row{display:flex;gap:10px;flex-wrap:wrap;margin:10px 0}
.dra-row label{font-size:12px;color:#667;display:block;margin-bottom:2px}
.dra-row input,.dra-row select{padding:6px 8px;border:1px solid #c5ccd6;border-radius:6px;font-size:13px}
.dra-item{border-top:1px solid var(--border-soft,#e3e7ee);padding:12px 0}
.dra-item .t{font-weight:700}.dra-item .t b{color:#1f4e79;margin-right:6px}
.dra-item .h{font-size:12px;color:#778;margin:2px 0 8px}
.dra-r button{border:1px solid #c5ccd6;background:#fff;border-radius:6px;padding:5px 12px;margin-right:5px;cursor:pointer;font-size:13px}
.dra-r button.on[data-r="적합"]{background:#2e9e6b;color:#fff;border-color:#2e9e6b}
.dra-r button.on[data-r="부적합"]{background:#d9534f;color:#fff;border-color:#d9534f}
.dra-r button.on[data-r="관찰"]{background:#e08a1e;color:#fff;border-color:#e08a1e}
.dra-item textarea{width:100%;box-sizing:border-box;margin-top:8px;min-height:44px;border:1px solid #c5ccd6;border-radius:6px;padding:6px 8px;font:inherit;font-size:13px}
.dra-warn{background:#fdecea;color:#a12622;border:1px solid #f1b8b4;border-radius:8px;padding:8px 10px;font-size:13px;margin:8px 0}
.dra-sum{font-size:13px;margin-top:8px;color:#445}`;
    document.head.appendChild(s);
  }

  function fillCard(el, target){
    const p = currentPeriod, d = DATA[key(p, target)] || { items: {} };
    const hq = target === HQ, c = counts(d), w = warnFor(target, d);
    el.dataset.target = target;
    el.innerHTML = `<h3>내부심사 항목 (ISO 45001) <span class="dra-badge">중처법 이행점검 겸 내부심사</span></h3>
      <div class="dra-sum" style="margin:0 0 4px">${esc(periodLabel(p))} · 같은 날·같은 점검팀이 이행점검과 함께 실시합니다.${hq ? " 본사(안전보건경영실) 심사는 외부 전문가가 실시합니다." : ""}</div>
      <div class="dra-row">
        <div><label>심사자 구분</label><select id="draType" ${hq ? "disabled" : ""}>${(hq ? ["외부 전문가"] : ["내부 심사원", "외부 전문가"]).map(o => `<option ${((d.auditorType || (hq ? "외부 전문가" : "내부 심사원")) === o) ? "selected" : ""}>${o}</option>`).join("")}</select></div>
        <div><label>${hq ? "외부 전문가 (소속·성명)" : "심사자 (성명)"}</label><input id="draAuditor" value="${esc(d.auditor || "")}" placeholder="${hq ? "소속 / 성명" : "점검자 성명"}" style="width:200px"></div>
        <div><label>심사일</label><input id="draDate" type="date" value="${esc(d.date || "")}"></div>
      </div>
      <div id="draWarn">${w ? `<div class="dra-warn">${esc(w)}</div>` : ""}</div>
      ${ITEMS.map(x => { const r = (d.items || {})[x.id] || {};
        return `<div class="dra-item"><div class="t"><b>${x.no}</b>${esc(x.title)}</div><div class="h">${esc(x.hint)}</div>
          <div class="dra-r">${RES.map(v => `<button type="button" data-id="${x.id}" data-r="${v}" class="${r.r === v ? "on" : ""}">${v}</button>`).join("")}</div>
          <textarea data-note="${x.id}" placeholder="확인 내용 · 지적 내용">${esc(r.note || "")}</textarea></div>`; }).join("")}
      <div class="dra-sum" id="draSum">적합 ${c.ok} · 부적합 ${c.ng} · 관찰 ${c.ob} (${c.answered}/${ITEMS.length} 응답) — 부적합 ${c.ng}건이 후속조치 관리대장에 지적 건수로 등록됩니다.</div>
      <div class="dra-sum" id="draMsg"></div>`;
    el.querySelector("#draType").onchange = e => { setField(target, "auditorType", e.target.value); fillCard(el, target); };
    el.querySelector("#draAuditor").oninput = e => { setField(target, "auditor", e.target.value); el.querySelector("#draWarn").innerHTML = (x => x ? `<div class="dra-warn">${esc(x)}</div>` : "")(warnFor(target, DATA[key(p, target)])); };
    el.querySelector("#draDate").onchange = e => setField(target, "date", e.target.value);
    el.querySelectorAll(".dra-r button").forEach(b => b.onclick = () => {
      const cur = ((DATA[key(p, target)] || {}).items || {})[b.dataset.id] || {};
      setItem(target, b.dataset.id, { r: cur.r === b.dataset.r ? "" : b.dataset.r }, true);
      const on = el.contains(document.activeElement); fillCard(el, target); if(on) document.activeElement.blur && document.activeElement.blur();
    });
    el.querySelectorAll("textarea[data-note]").forEach(t => t.oninput = () => setItem(target, t.dataset.note, { note: t.value }));
  }

  function applyMode(){
    const app = document.getElementById("app"); if(!app) return;
    const audit = mode === "audit";
    [...app.children].forEach(el => {
      if(el.classList.contains("site-header") || el.classList.contains("dra-bar")) return;
      if(el.id === "draAudit") el.style.display = audit ? "" : "none"; else el.style.display = audit ? "none" : "";
    });
    app.querySelectorAll(".dra-bar button").forEach(b => b.classList.toggle("on", b.dataset.m === mode));
  }

  function mount(siteId){
    const app = document.getElementById("app");
    if(!app || !isH2(currentPeriod)) return;
    css(); listen();
    const bar = document.createElement("div"); bar.className = "dra-bar";
    const hasAudit = counts(DATA[key(currentPeriod, siteId)]).answered > 0;
    bar.innerHTML = `<button type="button" data-m="check">이행점검 항목</button><button type="button" data-m="audit">내부심사 항목 (ISO 45001)</button>${hasAudit ? '<span class="dra-badge">중처법 이행점검 겸 내부심사</span>' : ""}`;
    bar.querySelectorAll("button").forEach(b => b.onclick = () => { mode = b.dataset.m; applyMode(); });
    const card = document.createElement("div"); card.className = "dra-card"; card.id = "draAudit";
    const sh = app.querySelector(".site-header");
    if(sh) sh.insertAdjacentElement("afterend", bar); else app.prepend(bar);
    app.appendChild(card);
    fillCard(card, siteId);
    applyMode();
  }

  function renderHq(){
    const app = document.getElementById("app"); css(); listen();
    if(!isH2(currentPeriod)){ app.innerHTML = `<div class="dra-card"><h3>본사 내부심사</h3><div class="dra-sum">본사(안전보건경영실) 내부심사는 하반기(H2) 회차에서만 실시합니다. 상단에서 기간을 하반기로 바꿔 주세요.</div></div>`; return; }
    app.innerHTML = `<div class="dra-card" id="draAudit"></div>`;
    fillCard(document.getElementById("draAudit"), HQ);
  }

  /* ---- 원본 함수 감싸기 ---- */
  const baseSite = renderSiteView, baseTabs = renderTabs, baseMain = renderMain, basePersist = persist;
  renderSiteView = function(id){ baseSite(id); try{ mount(id); }catch(e){ console.warn(e); } };
  renderTabs = function(){
    baseTabs();
    if(!isH2(currentPeriod)) return;
    const tabs = document.getElementById("tabs"), add = document.getElementById("addSiteBtn"); if(!tabs) return;
    const b = document.createElement("button"); b.className = "tab" + (currentView === "__hq" ? " active" : ""); b.type = "button";
    b.textContent = "본사 내부심사";
    b.onclick = () => { currentView = "__hq"; renderMain(); window.scrollTo({ top: 0 }); };
    tabs.insertBefore(b, add || null);
  };
  renderMain = function(){
    if(currentView === "__hq" && isH2(currentPeriod)){ renderTabs(); renderHq(); return; }
    if(currentView === "__hq") currentView = "dashboard";
    baseMain();
  };
  persist = async function(period, siteId, patch){
    const r = await basePersist(period, siteId, patch);
    try{ scheduleFu(period, siteId); }catch(e){}
    return r;
  };
  window.DRA = { ITEMS, ASSIGN, ownerOf, warnFor, counts, DATA, get mode(){ return mode; } };
  try{ renderMain(); }catch(e){ console.warn(e); }
})();
