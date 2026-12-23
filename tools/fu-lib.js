/* =========================================================================
   fu-lib.js — 후속조치 관리대장(fu_items) 공통 계산·자동 등록
   - 후속조치 관리대장(followup.html) · 이행점검(disaster-review.html) · 경영자검토(mgmt-review.html)가 함께 씁니다.
   - 대장 1줄 = 점검(또는 지시전) 1회. 지적사항 건별 내용은 점검표·회신 문서로 갈음합니다.
   - 회신 기한 = 변경 기한이 있으면 그 날짜, 없으면 통보일 + 14일
   - 상태: 회신 없음 → 기한 전 「진행」 / 기한 지남 「지연」
           회신 있음 + 확인 전 → 「확인 중」
           확인 후 완료 건수 ≥ 지적 건수 → 「완료」, 아니면 「재조치」
           (지적 0건이면 회신할 내용이 없으므로 「완료」)
   ========================================================================= */
window.FU = (function(){
  const COL = "fu_items";
  const KINDS = ["본사 담당점검", "CSO 점검", "반기 이행점검", "내부심사", "경영자검토", "지시전"];
  const pad = n => String(n).padStart(2, "0");
  const iso = d => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
  const today = () => iso(new Date());
  const addDays = (s, n) => { if(!s) return ""; const d = new Date(s + "T00:00:00"); d.setDate(d.getDate() + n); return iso(d); };
  const diffDays = (a, b) => Math.round((new Date(a + "T00:00:00") - new Date(b + "T00:00:00")) / 864e5);
  function calc(r, t){
    t = t || today();
    const due = r.changeDue || addDays(r.noticeDate, 14), f = +r.findings || 0, d = +r.doneCount || 0, open = Math.max(0, f - d);
    let st;
    if(f === 0) st = "완료";
    else if(!r.replyDate) st = due && t > due ? "지연" : "진행";
    else if(!r.confirmDate) st = "확인 중";
    else st = d >= f ? "완료" : "재조치";
    return { due, open, st, late: st === "지연" ? diffDays(t, due) : 0 };
  }
  /* 점검 결과를 저장할 때 대장에 1줄 자동 등록 (이미 있으면 지적 건수·근거 문서만 갱신, 사람이 입력한 칸은 건드리지 않음) */
  async function upsertAuto(db, o){
    const ref = db.collection(COL).doc(o.id), s = await ref.get(), now = new Date().toISOString();
    if(s.exists){ await ref.set({ findings: o.findings, doc: o.doc || s.data().doc || "", site: o.site, kind: o.kind, updatedAt: now }, { merge: true }); return "update"; }
    await ref.set({ noticeDate: o.noticeDate || today(), kind: o.kind, site: o.site, doc: o.doc || "", findings: o.findings, longTerm: false, changeDue: "", replyDate: "", doneCount: 0, confirmDate: "", confirmer: "", meetingDate: "", note: "", auto: true, src: o.src || "", createdAt: now, updatedAt: now });
    return "create";
  }
  return { COL, KINDS, today, addDays, diffDays, calc, upsertAuto };
})();
