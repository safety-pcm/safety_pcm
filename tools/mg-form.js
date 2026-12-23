/* ==========================================================================
   경영검토 보고서 출력 (회사 양식 「붙임 1_경영검토 보고서.hwpx」 구성 그대로)
   표지 → 요약(ISO 45001 경영검토 보고) → 1.전회 결과 → 2.내·외부 현황 → 3.목표 성과측정 → 4.본사 예산 실적
   → (가로)월별 세부내역 → 5.재해발생 현황 → 6.경영 검토 결과 → 7.경영책임자 지시사항 → 8.첨부 → 붙임 2·3
   사용: MGF.build({ Y, r, A, fmt, items9, prevText, pc }) → html (FL.showDoc 에 그대로 전달)
   ========================================================================== */
(function(){
"use strict";
const esc = s => String(s == null ? "" : s).replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
const won = n => Math.round(Number(n) || 0).toLocaleString("ko-KR");
const mil = n => n ? (n / 1e6).toLocaleString("ko-KR", { minimumFractionDigits: 1, maximumFractionDigits: 1 }) : "-";
const PEST = [["Politics", "정치적 요인"], ["Economic", "경제적 요인"], ["Social", "사회적 요인"], ["Technology", "기술적 요인"], ["Legal", "법적 요인"], ["Environment", "환경적 요인"]];
const PEST_MIN = [1, 1, 1, 2, 4, 2];
const SUM_LABELS = ["반기 이행점검", "내부심사", "목표·추진계획", "후속조치", "본사 예산", "재해 발생"];

/* ---- 기본 문구 (화면 입력칸의 안내문·출력 기본값) ---- */
function defaults(Y, A, now){
  const X = (A && A.ex) || { budget: null, cases: [], goals: [] };
  const mo = (now || new Date()).getMonth() + 1;
  const nCase = (X.cases || []).length;
  const f = A.fuAll || { n: 0, f: 0, dn: 0, late: 0, pct: null };
  const ng = (A.audit || []).reduce((s, x) => s + x.ng.length, 0), ob = (A.audit || []).reduce((s, x) => s + x.ob.length, 0);
  const low = (A.insp || []).reduce((s, x) => s + x.low.length, 0);
  const gv = (X.goals || []).filter(g => g.pct != null), gavg = gv.length ? Math.round(gv.reduce((s, g) => s + g.pct, 0) / gv.length) : null;
  const b = X.budget;
  const pc = v => v == null ? "-" : Math.round(v * 10) / 10 + "%";
  return {
    bg: "ISO 45001의 적정성 및 효과성을 유지하기 위한 자체점검 및 경영검토 실시 결과를 보고하고 안전보건경영시스템 개선 추진하고자 함",
    basis: "안전보건경영시스템 매뉴얼 9.(성과평가)\n인증기관 요구사항에 따른 ISO 45001 사후관리심사 대비",
    concl: `경영책임자의 확고한 의지, 부서별 적극적 참여로 안전보건경영시스템 매뉴얼에 적합하게 운영되고 있으며, ${Y}. ${String(mo).padStart(2, "0")}월말 현재, 확인된 안전보건사고 ${nCase ? nCase + "건" : "없음"}`,
    sum: [
      (A.insp || []).length ? `${Y}년 하반기 ${A.insp.length}개 현장 점검, 평균 이행률 ${pc(A.avg)}, 미흡 문항 ${low}건` : "하반기 이행점검 기록 없음",
      (A.audit || []).length ? `${A.audit.length}개 대상 심사, 부적합 ${ng}건, 관찰 ${ob}건` : "하반기 내부심사 기록 없음",
      gv.length ? `${gv.length}개 목표 평균 달성률 ${gavg}%` : "목표·세부추진계획 입력 없음",
      f.n ? `${f.n}회 점검에서 지적 ${f.f}건, 완료 ${f.dn}건(조치율 ${f.pct == null ? "-" : f.pct + "%"}), 지연 ${f.late}회` : "후속조치 대장 기록 없음",
      b && b.totAnn ? `예산 ${mil(b.totAnn)}백만원 중 ${mil(b.totEx)}백만원 집행(${(b.totEx / b.totAnn * 100).toFixed(1)}%)` : (b && b.totEx ? `집행 ${mil(b.totEx)}백만원` : "예산 자료 없음"),
      nCase ? `${Y}년 당사 시공 사고 ${nCase}건` : `${Y}년 당사 시공 현장 사고 없음`
    ],
    plan: [["경영검토에 대한 경영자의 안전보건 의지 공유", ""], [`'${String((+Y + 1) % 100).padStart(2, "0")}년 ISO 45001 사후관리심사 이행`, ""], [`'${String((+Y + 1) % 100).padStart(2, "0")}년 안전보건 기본계획 수립`, ""]]
  };
}

function build(c){
  const { Y, r, A, fmt } = c, f = r.f || {}, X = (A && A.ex) || { budget: null, cases: [], goals: [] }, D = defaults(Y, A);
  const logo = window.MG_LOGO || "";
  const nl = s => esc(s || "");               /* 줄바꿈은 CSS(pre-wrap)로 보존 */
  const lines = (s, mark) => String(s || "").split("\n").map(x => x.trim()).filter(Boolean).map(x => `<div class="ln">${mark ? mark + " " : ""}${esc(x)}</div>`).join("");
  const H = t => `<div class="h">${esc(t)}</div>`;
  const rows = (n, make) => Array.from({ length: n }, (_, i) => make(i)).join("");

  /* 표지 */
  const cover = `<div class="mgr pg cover"><h1 class="ct">안전보건경영시스템 경영검토 보고</h1><div class="cy">(${Y}년도)</div><div class="cd"><span>작 성 부 서 :</span><b>안전보건경영실</b></div>${logo ? `<div class="cl"><img src="${logo}" alt="대라수건설 주식회사"></div>` : ""}</div>`;

  /* 요약 */
  const basis = lines(f.basis != null && f.basis !== "" ? f.basis : D.basis, "○");
  const sumRows = SUM_LABELS.map((l, i) => `<tr><td class="c">${esc(l)}</td><td class="t">${nl((f.sumOv || {})[i] || D.sum[i])}</td></tr>`).join("");
  const plan = (f.plan && f.plan.length ? f.plan.map(p => [p.t, p.d]) : D.plan);
  const planRows = plan.map(p => `<tr><td>○ ${nl(p[0])}</td><td>: ${nl(p[1])}</td></tr>`).join("");
  const summary = `<div class="mgr pg pb"><div class="sbox"><div class="stt">${Y}년도 ISO 45001 경영검토 보고(요약)</div><div class="sbd">
      <div class="sh">1. 추진배경</div>${lines(f.bg != null && f.bg !== "" ? f.bg : D.bg, "○")}
      <div class="sh">2. 관련근거</div>${basis}
      <div class="sh">3. 검토결과</div>${lines(f.concl != null && f.concl !== "" ? f.concl : D.concl, "○")}<div class="ln">○ 세부내용</div>
      <table class="t1"><colgroup><col style="width:30%"><col style="width:70%"></colgroup><tr><th>구분</th><th>주요내용</th></tr>${sumRows}</table>
      <div class="sh">4. 향후계획</div><table class="t2"><colgroup><col style="width:61%"><col style="width:39%"></colgroup>${planRows}</table></div></div></div>`;

  /* 1. 전회 경영검토 결과 및 피드백 + 2. 내·외부 현황 */
  const prevT = (c.prevText || "").trim();
  const feed = prevT ? lines(prevT, "○") : `<div class="ln">※ 전 회차 경영검토 결과 및 피드백 없음.</div>`;
  const ctx = (f.ctx || []).filter(x => x && (x.a || x.b || x.c || x.d));
  const cxRows = X.cx || [];
  let pestBody, pestCss = "";
  if(cxRows.length){   /* 「현안사항 및 이해관계자 요구사항」 표에서 자동 구성 */
    pestCss = "font-size:7.5pt";
    const order = ["내부 이슈", "외부 이슈", "이해관계자"], gs = order.concat([...new Set(cxRows.map(x => x.g))].filter(g => !order.includes(g)));
    pestBody = gs.map(g => {
      const list = cxRows.filter(x => x.g === g); if(!list.length) return "";
      const st = g === "이해관계자";
      return list.map((x, i) => {
        const note = [x.r ? "대응: " + x.r : "", x.n].filter(Boolean).join("\n");
        return `<tr>${i === 0 ? `<td class="c" rowspan="${list.length}" style="font-weight:700">${esc(g)}</td>` : ""}` + (st
          ? `${i === 0 ? `<td class="t" rowspan="${list.length}"></td>` : ""}<td class="t">${nl(x.t)}</td><td class="t">${nl(String(x.c).replace(/^요구사항\s*[:：]\s*/, ""))}</td>`
          : `<td class="t" colspan="3">${nl(x.t + (x.c ? " : " + x.c : ""))}</td>`) + `<td class="t">${nl(note)}</td></tr>`;
      }).join("");
    }).join("");
  } else {
    pestBody = PEST.map((p, k) => {
      const list = ctx.filter(x => +x.k === k), n = Math.max(PEST_MIN[k], list.length);
      return Array.from({ length: n }, (_, i) => { const x = list[i] || {}; return `<tr>${i === 0 ? `<td class="c" rowspan="${n}" style="font-weight:700;font-size:9pt">${esc(p[0])}\n${esc(p[1])}</td>` : ""}<td class="t">${nl(x.a)}</td><td class="t">${nl(x.b)}</td><td class="t">${nl(x.c)}</td><td class="t">${nl(x.d)}</td></tr>`; }).join("");
    }).join("");
  }
  const p2 = `<div class="mgr pg pb">${H("1. 전회 경영검토결과 및 피드백")}<div class="box" style="min-height:${cxRows.length ? 12 : 24}mm">${feed}</div>
      ${H("2. 안전보건과 관련된 내·외부 현황사항")}<table class="pest" style="${cxRows.length ? pestCss + "" : ""}"><colgroup><col style="width:${cxRows.length ? 8 : 15}%"><col style="width:${cxRows.length ? 36 : 28}%"><col style="width:${cxRows.length ? 14 : 17}%"><col style="width:${cxRows.length ? 22 : 26}%"><col style="width:${cxRows.length ? 20 : 14}%"></colgroup><tr><th>구 분</th><th>내·외부\n현안사항</th><th>이해관계자</th><th>요구사항</th><th>비 고</th></tr>${pestBody}</table></div>`;

  /* 3. 목표 및 세부추진 성과측정 */
  const goals = X.goals || [], why = f.why || {};
  const gRows = goals.map((g, i) => {
    const first = i === 0 || goals[i - 1].site !== g.site; let n = 1; if(first) while(goals[i + n] && goals[i + n].site === g.site) n++;
    const miss = g.pct != null && g.pct < 100;
    return `<tr>${first ? `<td class="c" rowspan="${n}" style="font-weight:700">${esc(g.site)}</td>` : ""}<td class="t">${nl(g.goal)}</td><td class="t">${nl(g.tasks.map(t => "· " + t).join("\n"))}</td><td class="c">100</td><td class="c">${g.pct == null ? "" : g.pct}</td><td class="t">${miss ? nl(why[g.site + "||" + g.goal]) : ""}</td></tr>`;
  }).join("") + rows(Math.max(0, 8 - goals.length), () => `<tr><td></td><td></td><td></td><td></td><td></td><td></td></tr>`);
  const p3 = `<div class="mgr pg pb">${H("3. 안전보건경영 목표 및 세부추진 성과측정")}<table class="goal"><colgroup><col style="width:15%"><col style="width:20%"><col style="width:27%"><col style="width:9%"><col style="width:9%"><col style="width:20%"></colgroup>
      <tr><th rowspan="2">현장명</th><th rowspan="2">안전보건목표</th><th rowspan="2">세부추진계획</th><th colspan="2">추 진 실 적</th><th rowspan="2">미달성 원인</th></tr><tr><th>목표치\n(%)</th><th>달성률\n(%)</th></tr>${gRows}</table></div>`;

  /* 4. 본사 예산편성 사용 실적 (백만원) */
  const B = X.budget || { rows: [], totAnn: 0, totEx: 0, prevAnn: 0, prevEx: 0, totMonth: Array(13).fill(0), year: +Y };
  const bRows = B.rows.map(x => `<tr><td class="c">${esc(x.id)}</td><td>${nl(x.title)}</td><td>${nl([x.apply, x.note].filter(Boolean).join(" · "))}</td><td class="n">${mil(x.prevAnn)}</td><td class="n">${mil(x.prevEx)}</td><td class="n">${mil(x.ann)}</td><td class="n">${mil(x.ex)}</td></tr>`).join("") + rows(Math.max(0, 12 - B.rows.length), i => `<tr><td class="c">${B.rows.length + i + 1}</td><td></td><td></td><td></td><td></td><td></td><td></td></tr>`);
  const p4 = `<div class="mgr pg pb">${H(`4. ${Y}년도 본사 예산편성 사용 실적`)}<div class="unit">(단위 : 백만원)</div><table class="bud"><colgroup><col style="width:7%"><col style="width:30%"><col style="width:23%"><col style="width:10%"><col style="width:10%"><col style="width:10%"><col style="width:10%"></colgroup>
      <tr><th colspan="3" rowspan="2">구분</th><th colspan="2">${+Y - 1}</th><th colspan="2">${Y}</th></tr><tr><th>예산</th><th>집행</th><th>예산</th><th>집행</th></tr>
      <tr><th colspan="3">계</th><td class="n b">${mil(B.prevAnn)}</td><td class="n b">${mil(B.prevEx)}</td><td class="n b">${mil(B.totAnn)}</td><td class="n b">${mil(B.totEx)}</td></tr>
      <tr><th>NO</th><th>항목</th><th>세부항목</th><td></td><td></td><td></td><td></td></tr>${bRows}
      <tr><td colspan="7" class="note">※[특이사항] 산업안전보건관리비 별도</td></tr></table></div>`;

  /* (가로 1면) 본사 안전보건 예산 월별 관리표 — 「본사 경비·예산 관리」 인쇄본과 동일 (표 + 지출결의서 품의 내용 + 비고) */
  const PM = X.pumui || {}, pmL = PM.lines || [], nowD = new Date(), bm = +Y === nowD.getFullYear() ? nowD.getMonth() + 1 : 12, acct = n => n < 0 ? "(" + won(-n) + ")" : won(n);
  const bdR = B.rows.map(x => { const mm = x.mm.map((v, i) => i > bm ? 0 : v), ex = mm.slice(1).reduce((a, v) => a + v, 0); return { ...x, mm, ex }; });
  const bdTot = Array(13).fill(0); bdR.forEach(x => { for(let i = 1; i <= 12; i++) bdTot[i] += x.mm[i]; });
  const bdEx = bdR.reduce((a, x) => a + x.ex, 0);
  const BW = [4, 22, 8, 7, 11].concat(Array(12).fill(7.2), [10.5, 11, 6, 7]), BWS = BW.reduce((a, b) => a + b, 0);
  const bdRows = bdR.map(x => `<tr><td class="c">${esc(x.id)}</td><td class="l">${nl(x.title)}</td><td class="c">${nl(x.apply)}</td><td class="c">${nl(x.note)}</td><td class="n bl">${x.ann ? won(x.ann) : ""}</td>${x.mm.slice(1).map(v => `<td class="n">${v ? won(v) : ""}</td>`).join("")}<td class="n">${x.ex ? won(x.ex) : "-"}</td><td class="n rem">${acct(x.ann - x.ex)}</td><td class="c">${x.ann ? (x.ex / x.ann * 100).toFixed(1) + "%" : ""}</td><td></td></tr>`).join("");
  const land = `<div class="mgr pg pb bdp" data-land="1" style="page:land"><div class="bdtop"><div class="bdti">본사 안전보건 예산 월별 관리표 (${Y}년 ${bm}월)</div><table class="bdap"><tr><td rowspan="2" class="al">결<br>재</td><th>담 당</th><th>검 토</th><th>확 인</th><th>승 인</th></tr><tr><td></td><td></td><td></td><td></td></tr></table></div>
      <table class="bdt"><colgroup>${BW.map(w => `<col style="width:${(w / BWS * 100).toFixed(2)}%">`).join("")}</colgroup><tr class="hd"><th>No</th><th>항목</th><th>적용</th><th>비고</th><th>연간예산(원)</th>${Array.from({ length: 12 }, (_, i) => `<th>${i + 1}월</th>`).join("")}<th>집행 누계</th><th class="rem">잔여예산</th><th>집행률</th><th>비고</th></tr>${bdRows}
      <tr class="tot"><td></td><td>계</td><td></td><td></td><td class="n">${won(B.totAnn)}</td>${bdTot.slice(1).map(v => `<td class="n">${v ? won(v) : "-"}</td>`).join("")}<td class="n">${won(bdEx)}</td><td class="n rem">${acct(B.totAnn - bdEx)}</td><td class="c">${B.totAnn ? (bdEx / B.totAnn * 100).toFixed(1) + "%" : ""}</td><td></td></tr></table>
      <div class="bdblk bdfill"><div class="lab">지출결의서 품의 내용</div><div class="txt">${pmL.length ? pmL.map(x => esc(x)).join("<br>") : "&nbsp;"}</div></div><div class="bdblk"><div class="lab">비 고</div><div class="txt">${PM.memo ? nl(PM.memo) : "&nbsp;"}</div></div></div>`;
  const pumuiPg = "";

  /* 5. 재해발생 현황 */
  const cs = X.cases || [];
  const cRows = cs.map((x, i) => `<tr><td class="c">${i + 1}</td><td class="c">${esc(x.site)}</td><td class="c">${esc(x.co)}</td><td class="c">${fmt(x.date)}</td><td>${nl(x.what)}</td></tr>`).join("") + rows(Math.max(0, 20 - cs.length), i => `<tr><td class="c">${cs.length + i + 1}</td><td></td><td></td><td></td><td></td></tr>`);

  /* 6. 경영 검토 결과 / 7. 지시사항 */
  const ops = (c.items9 || []).filter(([k]) => ((r.opinions || {})[k] || "").trim()).map(([k, t]) => `<div class="ln">○ ${esc(t)} : ${esc(r.opinions[k].trim())}</div>`).join("");
  const dec = (r.decisions || []).filter(d => (d.text || "").trim()).map(d => `<div class="ln">○ ${esc(d.cat)} ${esc(d.text.trim())}${d.action ? " (조치 필요)" : ""}</div>`).join("");
  const resText = (f.result || "").trim() ? lines(f.result) : (ops || dec ? ops + (dec ? `<div class="ln sub">[결정사항]</div>` + dec : "") : "");
  const appr = r.approvedDate ? `<div class="ap">CSO 승인일 : ${fmt(r.approvedDate)}</div>` : "";
  const p5 = `<div class="mgr pg pb p5">${H("5. 재해발생 현황")}<table class="acc"><colgroup><col style="width:7%"><col style="width:19%"><col style="width:21%"><col style="width:14%"><col style="width:39%"></colgroup><tr><th>구분</th><th>현장명</th><th>협력업체</th><th>사고일</th><th>사 고 내 용</th></tr>${cRows}</table>
      ${H("6. 경영 검토 결과")}<div class="box">${resText}</div>
      ${H("7. 경영책임자 지시사항")}<div class="box">${lines(f.directive)}${appr}</div>
      ${H("8. 첨부")}<div class="att"><div>[붙임 1] 수급업체 안전보건수준 평가표 (별도 첨부)</div><div>[붙임 2] 내부심사 종합 결과 보고서</div><div>[붙임 3] 중처법 반기 1회 점검 결과보고서</div></div></div>`;

  /* 붙임 2 · 3 (홈페이지 점검 기록) */
  const pcv = v => v == null ? "-" : Math.round(v * 10) / 10 + "%";
  const ITN = c.itname || {};
  const a2 = `<div class="mgr pg pb">${H("[붙임 2] 내부심사 종합 결과 보고서")}<div class="unit">(${Y}년 하반기 · ISO 45001 내부심사)</div><table class="att2"><colgroup><col style="width:14%"><col style="width:17%"><col style="width:12%"><col style="width:8%"><col style="width:8%"><col style="width:41%"></colgroup><tr><th>대상</th><th>심사자</th><th>심사일</th><th>부적합</th><th>관찰</th><th>부적합 내용</th></tr>
      ${(A.audit || []).map(x => `<tr><td class="c">${esc(x.target)}</td><td class="c">${esc(x.auditor)}${x.auditorType ? " (" + esc(x.auditorType) + ")" : ""}</td><td class="c">${fmt(x.date)}</td><td class="c">${x.ng.length}</td><td class="c">${x.ob.length}</td><td class="t">${x.ng.length ? nl(x.ng.map(n => (ITN[n.id] || n.id) + (n.note ? " — " + n.note : "")).join("\n")) : "없음"}</td></tr>`).join("") || `<tr><td colspan="6" class="c">기록 없음</td></tr>`}</table></div>`;
  const a3 = `<div class="mgr pg pb">${H("[붙임 3] 중처법 반기 1회 점검 결과보고서")}<div class="unit">(${Y}년 하반기 · 중대재해처벌법 반기 이행점검)</div><table class="att2"><colgroup><col style="width:15%"><col style="width:12%"><col style="width:12%"><col style="width:11%"><col style="width:9%"><col style="width:41%"></colgroup><tr><th>현장</th><th>점검일</th><th>점검자</th><th>득점/배점</th><th>이행률</th><th>미흡 문항</th></tr>
      ${(A.insp || []).map(x => `<tr><td class="c">${esc(x.site)}</td><td class="c">${fmt(x.date)}</td><td class="c">${esc(x.inspector)}</td><td class="c">${x.score}/${x.weight}</td><td class="c">${pcv(x.pct)}</td><td class="t">${x.low.length ? nl(x.low.map(l => l.no + " " + l.title).join("\n")) : "없음"}</td></tr>`).join("") || `<tr><td colspan="6" class="c">기록 없음</td></tr>`}
      <tr><th colspan="4">평균</th><th>${pcv(A.avg)}</th><th></th></tr></table></div>`;

  const css = `<style>
.mgr{font-family:'Malgun Gothic','맑은 고딕','Noto Sans KR',sans-serif;color:#000;font-size:10pt;line-height:1.45}
.mgr{padding:0 .9mm;box-sizing:border-box}.mgr.pg.pb:not(.bdp){min-height:268mm;display:flex;flex-direction:column}.mgr.pg.pb:not(.bdp)>table.pest,.mgr.pg.pb:not(.bdp)>table.goal{flex:1 1 auto}.mgr .bud tr{height:14mm}.mgr .bud tr:last-child{height:9mm}.mgr.p5 .box{flex:1 1 0;min-height:28mm;margin-bottom:2mm}
.mgr.cover{display:flex;flex-direction:column;align-items:center;min-height:262mm}
.mgr .ct{margin-top:52mm;font-size:25pt;font-weight:700;text-align:center;letter-spacing:1pt}
.mgr .cy{margin-top:6mm;font-size:18pt;text-align:center}.mgr .cd{margin-top:70mm;font-size:13pt;text-align:center}.mgr .cd span{letter-spacing:3pt;margin-right:8pt}.mgr .cd b{font-weight:400}
.mgr .cl{margin-top:34mm;text-align:center}.mgr .cl img{width:150mm;height:auto}
.mgr .h{font-size:15pt;font-weight:700;margin:2mm 0 2.5mm}
.mgr .unit{text-align:right;font-size:9pt;margin:0 0 1mm}
.mgr .sbox{border:1px solid #000}.mgr .stt{border-bottom:1px solid #000;text-align:center;font-size:17pt;font-weight:700;padding:3.5mm 0;background:#fff}
.mgr .sbox{box-sizing:border-box;width:100%;flex:1;display:flex;flex-direction:column}.mgr .sbd{flex:1;padding:6mm 6mm 8mm;font-size:12.5pt}.mgr .sh{font-weight:700;margin-top:5mm}.mgr .sbd .sh:first-child{margin-top:0}
.mgr .ln{margin:1mm 0 1mm 4mm;white-space:pre-wrap;word-break:keep-all}.mgr .ln.sub{font-weight:700;margin-top:3mm}
.mgr .box{border:1px solid #000;padding:3.5mm 4mm;font-size:11pt;margin-bottom:3mm}.mgr .box .ln{margin-left:0}
.mgr .ap{text-align:right;margin-top:6mm;font-size:10.5pt}
.mgr .att{font-size:12pt;margin-left:3mm}.mgr .att div{margin:1.5mm 0}
.mgr table{width:100%;border-collapse:collapse;table-layout:fixed;margin:2mm 0 3mm}
.mgr th,.mgr td{border:1px solid #000;padding:1.5mm 2mm;vertical-align:middle;white-space:pre-wrap;word-break:keep-all;overflow-wrap:anywhere;font-size:10pt}
.mgr th{background:#f2f2f2;font-weight:700;text-align:center}
.mgr td.c{text-align:center}.mgr td.t{vertical-align:top}.mgr td.n{text-align:right}.mgr td.b{font-weight:700}
.mgr .t1 th,.mgr .t1 td{font-size:10.5pt}.mgr .t2 td{border:1px solid #000;font-size:12pt;padding:2mm 3mm}
.mgr .pest[style*='7.5pt'] td,.mgr .pest[style*='7.5pt'] th{font-size:7.5pt;padding:.8mm 1.2mm;line-height:1.25}
.mgr .goal th,.mgr .goal td{font-size:10.5pt}.mgr .bud th,.mgr .bud td{font-size:11pt}.mgr .bud td.note{font-size:10pt;text-align:left}
.mgr .acc td,.mgr .acc th{font-size:9.5pt;padding:.5mm 2mm;height:5.2mm;line-height:1.2}.mgr .att2 td,.mgr .att2 th{font-size:10pt}
.mgr.bdp{font-size:6pt;display:flex;flex-direction:column;height:187mm;box-sizing:border-box}.bdp .bdt{flex:0 0 auto}.bdp .bdblk.bdfill{flex:1}.bdp .bdtop{display:flex;justify-content:space-between;align-items:flex-start}.bdp .bdti{flex:1;text-align:center;font-size:15pt;font-weight:700;padding-top:6mm;white-space:nowrap}
.bdp table.bdap{border-collapse:collapse;width:72mm;font-size:8pt}.bdp .bdap th,.bdp .bdap td{border:1px solid #000;text-align:center;padding:0}.bdp .bdap th{height:5.5mm;font-weight:600}.bdp .bdap td{height:11mm}.bdp .bdap td.al{width:7mm;font-weight:600}
.bdp table.bdt{border-collapse:collapse;table-layout:fixed;width:100%;margin-top:3mm}.bdp .bdt th,.bdp .bdt td{border:1px solid #000;padding:0 .4mm;height:6.6mm;overflow:hidden;white-space:nowrap;font-size:6pt}
.bdp .bdt td.l,.bdp .bdt td.c{white-space:normal}.bdp .bdt td.n{text-align:right}.bdp .bdt td.c{text-align:center}.bdp .bdt td.l{text-align:left;font-size:7pt;line-height:1.15}.bdp .bdt td.bl{color:#1f5fbf}
.bdp .bdt tr.hd th{background:#1f4e79;color:#fff;height:7.5mm;font-size:7pt}.bdp .bdt .rem{border-left:2px solid #000;border-right:2px solid #000;font-weight:700}.bdp .bdt tr.tot td{background:#dbe5f1;font-weight:700;height:6.8mm}
.bdp .bdblk{display:flex;border:1px solid #000;border-top:none;font-size:7.5pt}.bdp .bdblk .lab{width:36mm;border-right:1px solid #000;display:flex;align-items:center;justify-content:center;text-align:center;padding:1mm;box-sizing:border-box}.bdp .bdblk .txt{flex:1;padding:1.2mm 2mm;line-height:1.38}
.mgr .lt{font-size:20pt;font-weight:700;text-align:center;margin:0 0 3mm}
.mgr .mon{font-size:7.5pt}.mgr .mon th,.mgr .mon td{font-size:7.5pt;padding:.8mm .6mm;white-space:nowrap}.mgr .mon td:nth-child(2),.mgr .mon td:nth-child(3){white-space:normal;text-align:left}.mgr .mon tr{height:6.6mm}
@page land{size:A4 landscape;margin:10mm}
</style>`;
  return css + cover + summary + p2 + p3 + p4 + land + pumuiPg + p5 + a2 + a3;
}

window.MGF = { build, defaults, PEST, SUM_LABELS };
})();
