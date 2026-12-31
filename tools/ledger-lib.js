/* =============================================================================
   ledger-lib.js — 본사 대장형 도구 공통 모듈 (field-lib.js 위에서 동작)
   -----------------------------------------------------------------------------
   · 매뉴얼·절차서의 [붙임] 대장(관리대장·접수대장·이수대장 등)을 같은 모양으로 만들기 위한 틀입니다.
   · 도구 HTML 에서 FL.start({ ..., onReady(ctx){ LG.ledger(ctx, { ...설정 }) } }) 처럼 부릅니다.
   · 설정
       view   : 그릴 탭 id            col   : Firestore 컬렉션 이름
       title  : 대장 이름(출력 제목)    code  : 문서번호 표시(예: DRSC-SHM-P-10 [붙임 4])
       cab    : 캐비넷 파일철 번호      intro : 화면 위 안내문
       fields : 입력칸 [{ k, l, t:"text|date|num|sel|ta|chk|sites", o:[목록], w:1~4(칸 너비), def, ph, req, hint }]
       cols   : 목록·출력 열 [{ k, l, f:(r)=>표시값, w:"12%" }]
       status : r => ({ t:"완료", c:"good|warn|bad|off|info" })   (선택)
       filters: [{ k, l, o:[목록] | ()=>[목록] }]               (선택, 연도 필터는 year:"날짜칸")
       before : (rec, isNew) => 문자열(오류 안내) | undefined   (저장 전 계산·검사)
       after  : async (rec, id, db) => {}                       (저장 후 — 후속조치 대장 자동 등록 등)
       summary: rows => html                                    (목록 위 요약)
       seed   : { label, rows: () => [...] }                    (기본 목록 한 번에 넣기)
       land   : 가로 출력 여부        sign : 결재란 이름 목록(기본 작성·검토·확인·승인)
       print  : (rows, filt) => ({ html, land })  원본 양식대로 출력할 때 (선택)
       formButtons: [{ label, fn: (rec, fill, btn) => {} }]   입력 화면 추가 버튼 — fill(객체)로 입력칸 채움 (선택)
      onPaste: (e, fill) => {}   입력 화면이 열려 있을 때 붙여넣기 (선택)
   ============================================================================= */
(function(){
"use strict";
const LG = window.LG = {};
const esc = s => FL.esc(s);
LG.CSS = `
.lg-tb{display:flex;gap:6px;flex-wrap:wrap;align-items:center;margin-bottom:10px}
.lg-tb .sp{flex:1}
.lg-tb select{width:auto;min-width:130px;padding:6px 8px;font-size:13px}
.lg-tbl{width:100%;border-collapse:collapse;font-size:13px;background:var(--surface)}
.lg-tbl th,.lg-tbl td{border-bottom:1px solid var(--line);padding:7px 6px;text-align:left;vertical-align:top}
.lg-tbl th{font-size:12px;color:var(--ink-soft);font-weight:700;background:var(--surface-2);white-space:nowrap}
.lg-tbl tr.r{cursor:pointer}.lg-tbl tr.r:hover td{background:var(--accent-soft)}
.lg-wrap{overflow-x:auto;border:1px solid var(--line)}
.lg-grid{display:grid;grid-template-columns:repeat(4,1fr);gap:0 10px}
.lg-grid>div{grid-column:span var(--w,1)}
.lg-sum{display:flex;gap:8px;flex-wrap:wrap;margin-bottom:12px}
.lg-sum .b{background:var(--surface);border:1px solid var(--line);padding:8px 12px;min-width:96px}
.lg-sum .b b{display:block;font-size:18px}.lg-sum .b span{font-size:11.5px;color:var(--ink-soft)}
.lg-sites{display:flex;flex-wrap:wrap;gap:4px 14px;padding:6px 0}
.lg-sites label{display:flex;align-items:center;gap:5px;margin:0;color:var(--ink);font-size:13px}
@media (max-width:640px){.lg-grid{grid-template-columns:1fr}.lg-grid>div{grid-column:auto}}
`;
let cssOn = false;
const addCss = () => { if(cssOn) return; cssOn = true; const st = document.createElement("style"); st.textContent = LG.CSS; document.head.appendChild(st); };

LG.fmtDate = s => s ? String(s).slice(0, 10) : "";
LG.addYears = (ymd, n) => { if(!ymd) return ""; const d = new Date(ymd + "T00:00:00"); if(isNaN(d)) return ""; d.setFullYear(d.getFullYear() + n); return FL.ymd(d); };
LG.tag = (t, c) => t ? `<span class="tag ${c || ""}">${esc(t)}</span>` : "";

LG.ledger = (ctx, C) => {
  addCss();
  const { db } = ctx, host = FL.$("v-" + C.view);
  let ROWS = [], F = null, EDIT = null, FILT = {};
  const blank = () => { const o = {}; C.fields.forEach(f => { o[f.k] = typeof f.def === "function" ? f.def() : (f.def != null ? FL.clone(f.def) : (f.t === "chk" ? false : f.t === "sites" ? [] : "")); }); return o; };
  const ro = !ctx.canWrite();
  host.innerHTML = `
    ${C.intro ? `<div class="card" style="padding:12px 16px"><div style="font-size:13px;color:var(--ink-soft)">${C.intro}</div>
      <div style="font-size:12px;color:var(--ink-faint);margin-top:4px">${esc(C.code || "")}${C.cab ? " · 캐비넷 " + esc(C.cab) : ""}</div></div>` : ""}
    <div id="lgForm_${C.view}"></div>
    <div class="card"><h2>${esc(C.title)}</h2>
      <div class="lg-sum" id="lgSum_${C.view}"></div>
      <div class="lg-tb">
        ${ro ? "" : `<button class="sbtn pri" type="button" data-lg="new">+ 새로 등록</button>`}
        <span id="lgFilt_${C.view}" style="display:flex;gap:6px;flex-wrap:wrap"></span><span class="sp"></span>
        ${C.seed && !ro ? `<button class="sbtn" type="button" data-lg="seed">${esc(C.seed.label || "기본 목록 넣기")}</button>` : ""}
        <button class="sbtn" type="button" data-lg="print">출력</button>
      </div>
      <div class="lg-wrap"><table class="lg-tbl"><thead><tr id="lgHead_${C.view}"></tr></thead><tbody id="lgBody_${C.view}"></tbody></table></div>
      <div class="hint" id="lgCnt_${C.view}"></div>
    </div>`;
  const $f = () => FL.$("lgForm_" + C.view);

  /* ---------- 필터 ---------- */
  const years = () => { if(!C.year) return []; const s = new Set(ROWS.map(r => String(r[C.year] || "").slice(0, 4)).filter(Boolean)); s.add(String(new Date().getFullYear())); return [...s].sort().reverse(); };
  function renderFilters(){
    const parts = [];
    if(C.year) parts.push(`<select data-fk="__y"><option value="">전체 연도</option>${years().map(y => `<option${FILT.__y === y ? " selected" : ""}>${y}</option>`).join("")}</select>`);
    (C.filters || []).forEach(f => { const o = typeof f.o === "function" ? f.o(ROWS) : f.o; parts.push(`<select data-fk="${f.k}"><option value="">${esc(f.l)} 전체</option>${o.map(v => `<option${FILT[f.k] === v ? " selected" : ""}>${esc(v)}</option>`).join("")}</select>`); });
    FL.$("lgFilt_" + C.view).innerHTML = parts.join("");
  }
  const shown = () => ROWS.filter(r => (!FILT.__y || String(r[C.year] || "").slice(0, 4) === FILT.__y) && (C.filters || []).every(f => !FILT[f.k] || (Array.isArray(r[f.k]) ? r[f.k].includes(FILT[f.k]) : r[f.k] === FILT[f.k])));
  const cell = (c, r) => c.f ? c.f(r) : esc(Array.isArray(r[c.k]) ? r[c.k].join(", ") : (r[c.k] == null ? "" : r[c.k]));

  function renderList(){
    renderFilters();
    const rows = shown();
    FL.$("lgHead_" + C.view).innerHTML = C.cols.map(c => `<th${c.w ? ` style="width:${c.w}"` : ""}>${esc(c.l)}</th>`).join("") + (C.status ? "<th>상태</th>" : "");
    FL.$("lgBody_" + C.view).innerHTML = rows.length ? rows.map(r => { const s = C.status ? C.status(r) : null;
      return `<tr class="r" data-id="${esc(r.id)}">${C.cols.map(c => `<td>${cell(c, r)}</td>`).join("")}${s ? `<td>${LG.tag(s.t, s.c)}</td>` : C.status ? "<td></td>" : ""}</tr>`; }).join("")
      : `<tr><td colspan="${C.cols.length + (C.status ? 1 : 0)}"><div class="empty">등록된 내용이 없습니다.</div></td></tr>`;
    FL.$("lgCnt_" + C.view).textContent = `${rows.length}건${rows.length !== ROWS.length ? ` (전체 ${ROWS.length}건)` : ""}`;
    FL.$("lgSum_" + C.view).innerHTML = C.summary ? C.summary(rows, ROWS) : "";
  }

  /* ---------- 입력 화면 ---------- */
  function fieldHtml(f){
    const v = F[f.k];
    let inp;
    if(f.t === "sel") inp = FL.sel(f.k, v, typeof f.o === "function" ? f.o() : f.o, f.blank !== false);
    else if(f.t === "ta") inp = FL.ta(f.k, v, f.ph);
    else if(f.t === "chk") inp = `<label style="display:flex;align-items:center;gap:6px;margin:6px 0 0;color:var(--ink)"><input type="checkbox" data-k="${f.k}"${v ? " checked" : ""}> ${esc(f.cl || "예")}</label>`;
    else if(f.t === "sites") inp = `<div class="lg-sites">${["전체 현장"].concat(FL.siteList).map(n => `<label><input type="checkbox" data-site="${esc(n)}"${(v || []).includes(n) ? " checked" : ""}> ${esc(n)}</label>`).join("")}</div>`;
    else inp = FL.inp(f.k, v, { type: f.t === "date" ? "date" : f.t === "num" ? "number" : "text", ph: f.ph, ro: f.ro });
    return `<div style="--w:${f.w || 1}"><label>${esc(f.l)}${f.req ? " *" : ""}</label>${inp}${f.hint ? `<div class="hint" style="margin-top:2px">${f.hint}</div>` : ""}</div>`;
  }
  function renderForm(){
    if(!F){ $f().innerHTML = ""; return; }
    $f().innerHTML = `<div class="card" style="border-color:var(--accent)"><h2>${EDIT ? "수정" : "새로 등록"} — ${esc(C.title)}</h2>
      <div class="lg-grid">${C.fields.filter(f => !f.hide || !f.hide(F)).map(fieldHtml).join("")}</div>
      <div class="btns"><button class="sbtn pri" type="button" data-lg="save">저장</button><button class="sbtn" type="button" data-lg="cancel">닫기</button>
      ${(C.formButtons || []).map((b, i) => `<button class="sbtn" type="button" data-lg="fb" data-i="${i}">${esc(b.label)}</button>`).join("")}
      ${EDIT && ctx.canDelete() ? `<button class="sbtn danger" type="button" data-lg="del">삭제</button>` : ""}</div></div>`;
  }
  FL.bind(host, () => F, (k) => { const f = C.fields.find(x => x.k === k); if(C.onField) C.onField(F, k); if(f && (f.t === "sel" || f.t === "chk" || f.re)) { const a = document.activeElement; renderForm(); } });
  host.addEventListener("change", e => {
    const s = e.target.closest("[data-site]"); if(s && F){ const fk = C.fields.find(x => x.t === "sites").k, n = s.dataset.site; let a = F[fk] || [];
      if(n === "전체 현장") a = s.checked ? ["전체 현장"] : []; else { a = a.filter(x => x !== "전체 현장"); a = s.checked ? a.concat(n) : a.filter(x => x !== n); }
      F[fk] = a; renderForm(); }
    const fs = e.target.closest("[data-fk]"); if(fs){ FILT[fs.dataset.fk] = fs.value; renderList(); }
  });
  host.addEventListener("click", async e => {
    const tr = e.target.closest("tr.r[data-id]");
    if(tr){ const r = ROWS.find(x => x.id === tr.dataset.id); if(!r) return; F = { ...blank(), ...FL.clone(r) }; delete F.id; EDIT = r.id; renderForm(); $f().scrollIntoView({ behavior: "smooth" }); return; }
    const b = e.target.closest("[data-lg]"); if(!b) return; const a = b.dataset.lg;
    if(a === "new"){ F = blank(); EDIT = null; if(C.onNew) C.onNew(F); renderForm(); $f().scrollIntoView({ behavior: "smooth" }); }
    else if(a === "cancel"){ F = null; EDIT = null; renderForm(); }
    else if(a === "save") save();
    else if(a === "del"){ if(!confirm("이 항목을 삭제할까요?")) return; try{ await db.collection(C.col).doc(EDIT).delete(); if(C.afterDelete) await C.afterDelete(EDIT, db); F = null; EDIT = null; renderForm(); }catch(err){ FL.onErr(err); } }
    else if(a === "print") print();
    else if(a === "fb"){ const fb = C.formButtons[+b.dataset.i]; const rec = FL.clone(F); if(C.before) C.before(rec, !EDIT); fb.fn(rec, fill, b); }
    else if(a === "seed") seed();
  });
  /* 입력 화면 채우기 (formButtons·onPaste 용) */
  function fill(o){ if(!F) return; Object.assign(F, o); renderForm(); }
  if(C.onPaste) document.addEventListener("paste", e => { if(!F || !host.offsetParent) return; C.onPaste(e, fill); });
  async function save(){
    if(ro || !F) return;
    for(const f of C.fields){ if(f.req && (f.hide ? !f.hide(F) : true) && !String(F[f.k] == null ? "" : F[f.k]).trim()){ alert(`'${f.l}'을(를) 입력해 주세요.`); return; } }
    const rec = FL.clone(F);
    if(C.before){ const msg = C.before(rec, !EDIT); if(msg){ alert(msg); return; } }
    rec.updatedAt = FL.iso(); rec.updatedByName = ctx.name;
    const ref = EDIT ? db.collection(C.col).doc(EDIT) : db.collection(C.col).doc();
    if(!EDIT){ rec.createdAt = FL.iso(); rec.createdByName = ctx.name; }
    try{ await ref.set(rec, { merge: true }); if(C.after){ try{ await C.after(rec, ref.id, db); }catch(err){ console.warn("후속 처리 생략", err); } }
      F = null; EDIT = null; renderForm(); FL.banner(""); }
    catch(err){ FL.onErr(err); alert("저장하지 못했습니다. 권한 또는 연결을 확인해 주세요."); }
  }
  async function seed(){
    const list = C.seed.rows(ROWS); if(!list.length){ alert("새로 넣을 항목이 없습니다. (이미 모두 등록됨)"); return; }
    if(!confirm(`${list.length}건을 한 번에 등록할까요? 등록 후 하나씩 고칠 수 있습니다.`)) return;
    try{ const now = FL.iso(); for(let i = 0; i < list.length; i += 400){ const bt = db.batch(); list.slice(i, i + 400).forEach(r => bt.set(db.collection(C.col).doc(), { ...blank(), ...r, createdAt: now, updatedAt: now, createdByName: ctx.name, seeded: true })); await bt.commit(); } }
    catch(err){ FL.onErr(err); alert("등록하지 못했습니다."); }
  }
  function print(){
    if(C.print){ const o = C.print(shown(), FILT); FL.showDoc(o.html, !!o.land); return; }
    const rows = shown(), cols = C.pcols || C.cols;
    const body = rows.map((r, i) => `<tr><td class="c">${i + 1}</td>${cols.map(c => `<td${c.c ? ' class="c"' : ""}>${c.p ? c.p(r) : cell(c, r).replace(/<[^>]+>/g, "")}</td>`).join("")}${C.status ? `<td class="c">${esc((C.status(r) || {}).t || "")}</td>` : ""}</tr>`).join("");
    FL.showDoc(`<div class="fm"><div class="meta"><div>${esc(C.code || "")}</div>${FL.signBox(C.sign || ["작성", "검토", "확인", "승인"])}</div>
      <h1>${esc(C.title)}</h1>${C.printHead ? C.printHead(rows) : ""}
      <table><thead><tr><th style="width:5%">No</th>${cols.map(c => `<th${c.w ? ` style="width:${c.w}"` : ""}>${esc(c.l)}</th>`).join("")}${C.status ? `<th style="width:9%">상태</th>` : ""}</tr></thead>
      <tbody>${body || `<tr><td colspan="${cols.length + 1 + (C.status ? 1 : 0)}" class="c">등록된 내용 없음</td></tr>`}</tbody></table>
      ${C.printFoot ? C.printFoot(rows) : ""}<div class="note">출력일 ${FL.today()} · 안전관리 툴박스</div></div>`, !!C.land);
  }

  db.collection(C.col).onSnapshot(s => {
    ROWS = s.docs.map(d => ({ id: d.id, ...d.data() }));
    ROWS.sort(C.sort || ((a, b) => String(b[C.year || "createdAt"] || "").localeCompare(String(a[C.year || "createdAt"] || ""))));
    renderList(); if(C.onRows) C.onRows(ROWS);
  }, FL.onErr);
  FL.onSites(() => { if(F) renderForm(); });
  return { rows: () => ROWS, refresh: renderList };
};
})();
