/* ==========================================================================
   경영자검토 보고서용 추가 자료 읽기 (읽기 전용 — 다른 도구의 데이터·화면은 건드리지 않음)
   - 본사 예산: ex_config(budget{연도}, main, res) + ex_txns  → 「본사 경비·예산 관리」 예산표와 같은 방식으로 계산
   - 재해 발생: ir_cases (당사 시공 사고만: 분리발주·질병성 제외)
   - 목표·추진계획: gp_plans (현장·목표별 달성률)
   사용: MGD.load(db, 연도) → { budget, cases, goals }
   ========================================================================== */
(function(){
"use strict";
const pad = n => String(n).padStart(2, "0");
const TRAVEL = ["교통비", "숙박비", "식대·음료비"];
const DEF_RULES = [
  ["대관업무", "법인카드"], ["법인카드", "법인카드"], ["숙박", "숙박비"], ["호텔", "숙박비"], ["모텔", "숙박비"],
  ["식대", "식대·음료비"], ["음료", "식대·음료비"], ["다과", "식대·음료비"], ["커피", "식대·음료비"], ["석식비", "식대·음료비"], ["조식비", "식대·음료비"],
  ["교통", "교통비"], ["유류", "교통비"], ["주유", "교통비"], ["톨", "교통비"], ["통행", "교통비"], ["기차", "교통비"], ["KTX", "교통비"], ["택시", "교통비"],
  ["주차", "교통비"], ["지하철", "교통비"], ["버스", "교통비"], ["항공", "교통비"], ["광역협의회", "광역협의회"],
  ["경력증명", "기타"], ["택배", "기타"], ["우편", "기타"], ["건강검진", "기타"], ["비품", "기타"], ["기타", "기타"]
];
const DEF_ITEMS = [
  { id: 1, title: "분기별 안전 워크샵 개최(관리감독자 교육)", apply: "50만*4회", auto: false },
  { id: 2, title: "각 현장 발주처 다과 및 음료 지원", apply: "10만*50회", auto: false },
  { id: 3, title: "광역 안전관리자 월례회의", apply: "10만*12월", auto: true, cats: ["광역협의회"] },
  { id: 4, title: "안전우수사원포상", apply: "1식", auto: false },
  { id: 5, title: "무사고 무재해 달성 포상", apply: "1회", note: "본사지원", auto: false },
  { id: 6, title: "안전팀 안전활동비 및 대관 업무비", apply: "1식", note: "본사지원", auto: true, cats: ["법인카드", "기타"] },
  { id: 7, title: "본사 안전팀 현장 점검 출장 소요비용", apply: "100만*월/년", auto: true, cats: TRAVEL },
  { id: 8, title: "현장지원비용", note: "추가", auto: false },
  { id: 9, title: "중대재해처벌법 변호사 컨설팅", apply: "200만*월/년", note: "추가", auto: false },
  { id: 10, title: "안전보건경영실(비품 등)", auto: false }
];
const SITE_MAP = { "동두천": "동두천 현장", "인천 영종도": "영종도A50BL", "삼례": "완주 삼례현장", "전주 금암동": "전주 금암 현장" };

const safe = (p, d) => p.then(x => x, () => d);

/* ---- 본사 예산 ---- */
async function budget(db, year){
  const [cfg, tx, resq, bc, bp] = await Promise.all([
    safe(db.collection("ex_config").doc("main").get(), null),
    safe(db.collection("ex_txns").orderBy("date").limit(5000).get(), { docs: [] }),
    safe(db.collection("ex_config").where("kind", "==", "res").get(), { docs: [] }),
    safe(db.collection("ex_config").doc("budget" + year).get(), null),
    safe(db.collection("ex_config").doc("budget" + (year - 1)).get(), null)
  ]);
  const c = cfg && cfg.exists ? cfg.data() : {};
  const rules = (c.rules && c.rules.length) ? c.rules.map(r => [r.k, r.c]) : DEF_RULES;
  const txns = tx.docs.map(d => d.data());
  const RES = resq.docs.map(d => ({ id: d.id, ...d.data() }));
  const classify = t => { if(t.cat) return t.cat; const d = String(t.desc || "").toLowerCase(); for(const [k, v] of rules){ if(k && d.includes(String(k).toLowerCase())) return v; } return "미분류"; };
  const monthOf = t => Number(String(t.date || "").slice(5, 7)) || 0, yearOf = t => Number(String(t.date || "").slice(0, 4)) || 0;
  const resAuto = (y, mo) => y > 2026 || (y === 2026 && mo >= 12);
  const resSum = (id, y, mo) => { const p = y + "-" + pad(mo); return RES.filter(r => String(r.itemId) === String(id) && String(r.date || "").startsWith(p)).reduce((s, r) => s + (Number(r.amount) || 0), 0); };
  const monthly = (it, y) => {
    const a = Array(13).fill(0);
    if(it.auto){ txns.forEach(t => { if(yearOf(t) === y && (it.cats || []).includes(classify(t))) a[monthOf(t)] += Number(t.amount) || 0; }); }
    else { for(let i = 1; i <= 12; i++) a[i] = resAuto(y, i) ? resSum(it.id, y, i) : (Number((it.man || {})[i]) || 0); }
    return a;
  };
  const itemsOf = s => (s && s.exists && s.data().items) ? s.data().items : DEF_ITEMS;
  const model = (items, y) => items.map(it => { const mm = monthly(it, y); const ex = mm.slice(1).reduce((s, v) => s + v, 0); return { id: it.id, title: it.title || "", apply: it.apply || "", note: it.note || "", site: !!it.site, ann: Number(it.annual) || 0, mm, ex }; });
  const cur = model(itemsOf(bc), year), prev = model(itemsOf(bp), year - 1);
  const pv = {}; prev.forEach(r => { pv[String(r.id)] = r; });
  cur.forEach(r => { const p = pv[String(r.id)]; r.prevAnn = p ? p.ann : 0; r.prevEx = p ? p.ex : 0; });
  const sum = (rows, k) => rows.reduce((s, r) => s + (r[k] || 0), 0);
  const main = cur.filter(r => !r.site), site = cur.filter(r => r.site);
  return { year, rows: main, siteRows: site, siteAnn: sum(site, "ann"), totAnn: sum(main, "ann"), totEx: sum(main, "ex"), prevAnn: sum(prev, "ann"), prevEx: sum(prev, "ex"), totMonth: Array.from({ length: 13 }, (_, i) => i ? main.reduce((s, r) => s + r.mm[i], 0) : 0) };
}

/* ---- 지출결의서 품의 내용 (월별 관리표 하단과 동일: 직접 입력값 우선, 없으면 등록된 지출결의서로 자동) ---- */
async function pumui(db, year){
  const now = new Date(), maxM = year === now.getFullYear() ? now.getMonth() + 1 : 12;
  const [bc, resq] = await Promise.all([safe(db.collection("ex_config").doc("budget" + year).get(), null), safe(db.collection("ex_config").where("kind", "==", "res").get(), { docs: [] })]);
  const d = bc && bc.exists ? bc.data() : {}, items = d.items || DEF_ITEMS, manual = String(d.pumui || "").trim();
  if(manual) return { text: manual, lines: manual.split("\n").filter(x => x.trim()), memo: String(d.memo || "").trim(), maxM };
  const res = resq.docs.map(x => x.data()).filter(r => String(r.date || "").startsWith(year + "-") && Number(String(r.date).slice(5, 7)) <= maxM).sort((a, b) => a.date < b.date ? -1 : a.date > b.date ? 1 : (a.createdAt < b.createdAt ? -1 : 1));
  const lines = res.map((r, i) => { const it = items.find(x => String(x.id) === String(r.itemId)); return (i + 1) + ". " + String(r.date).slice(0, 7).replace("-", ".") + ". " + (r.title || "") + (r.amount > 0 ? " " + Math.round(r.amount).toLocaleString("ko-KR") + "원" : "") + (r.tag ? "(" + r.tag + ")" : "") + (it ? "_" + it.title : ""); });
  return { text: lines.join("\n"), lines, memo: String(d.memo || "").trim(), maxM };
}

/* ---- 재해 발생 (당사 시공 사고) ---- */
async function cases(db, year){
  const q = await safe(db.collection("ir_cases").orderBy("date", "desc").limit(1000).get(), { docs: [] });
  return q.docs.map(d => ({ ...d.data(), id: d.id })).filter(c => String(c.year || String(c.date || "").slice(0, 4)) === String(year) && !c.sep && String(c.cat || "").startsWith("사고"))
    .sort((a, b) => String(a.date).localeCompare(String(b.date)))
    .map(c => ({ date: c.date || "", site: c.siteFix || SITE_MAP[c.site] || c.site || "미상", co: String(c.co || "").replace(/\(.*?\)|（.*?）/g, "").trim() || "미상", what: (c.typeStd || c.type || "") + (c.kind ? " (" + c.kind + ")" : "") }));
}

/* ---- 목표·세부추진계획 (현장 × 목표) ---- */
async function goals(db, year){
  const q = await safe(db.collection("gp_plans").get(), { docs: [] });
  const out = [];
  q.docs.map(d => d.data()).filter(g => String(g.year) === String(year)).sort((a, b) => String(a.site).localeCompare(String(b.site), "ko")).forEach(g => {
    const by = {};
    (g.items || []).filter(t => t.task).forEach(t => { const k = (t.goal || "").trim() || "(목표 미지정)"; (by[k] = by[k] || []).push(t); });
    Object.keys(by).forEach(k => {
      const its = by[k], p = its.reduce((s, t) => s + (+t.annual || 0), 0), dn = its.reduce((s, t) => s + (t.done || []).filter(Boolean).length, 0);
      out.push({ site: g.site || "", goal: k, tasks: its.map(t => t.task), pct: p ? Math.round(dn / p * 100) : null });
    });
  });
  return out;
}

/* ---- 현안사항 및 이해관계자 요구사항 (mg_reviews/cx_연도) ---- */
async function cx(db, year){
  const s = await safe(db.collection("mg_reviews").doc("cx_" + year).get(), null);
  const d = s && s.exists ? s.data() : null;
  return d && d.rows && d.rows.length ? d.rows.map(x => ({ g: x.g || "", t: x.t || "", c: x.c || "", r: x.r || "", o: x.o || "", n: x.n || "" })) : [];
}

window.MGD = { budget, pumui, cases, goals, cx, load: async (db, year) => { const [b, c, g, x, pm] = await Promise.all([budget(db, year), cases(db, year), goals(db, year), cx(db, year), pumui(db, year)]); return { budget: b, cases: c, goals: g, cx: x, pumui: pm }; } };
})();
