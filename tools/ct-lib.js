/* =========================================================================
   ct-lib.js — 협력업체 투입 구간·반기 평가 대상 계산 (ct_partners)
   - 협력업체 관리(contractor.html) · 본사 협력업체(hq-contractor.html) · 현장 현황 집계(hq-dashboard.html)가 함께 씁니다.
   - 투입 구간: r.inputs = [{ from, to, memo }]  (to 비우면 투입 중)
   - 반기: "YYYY-상반기"(1/1~6/30) · "YYYY-하반기"(7/1~12/31)
   - 평가 대상 규칙 (2026.12.31 결정)
       · 그 반기에 투입 구간이 걸친 업체만 평가
       · 반기 투입일수가 30일 미만이면 「투입 짧음」 → 다음 반기로 넘겨 합산, 합계 30일 이상이 되는 반기에 평가
       · 단, 투입 짧음이어도 공사가 끝났으면(진행 중 해제 또는 공사 종료일이 그 반기 안) 그 반기에 평가
   ========================================================================= */
window.CT = (function(){
  const MIN = 30;
  const pad = n => String(n).padStart(2, "0");
  const iso = d => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
  const today = () => iso(new Date());
  const half = t => { t = t || today(); return `${t.slice(0, 4)}-${+t.slice(5, 7) <= 6 ? "상반기" : "하반기"}`; };
  const range = p => { const y = p.slice(0, 4); return /상반기/.test(p) ? [y + "-01-01", y + "-06-30"] : [y + "-07-01", y + "-12-31"]; };
  const next = p => { const y = +p.slice(0, 4); return /상반기/.test(p) ? `${y}-하반기` : `${y + 1}-상반기`; };
  const prev = p => { const y = +p.slice(0, 4); return /하반기/.test(p) ? `${y}-상반기` : `${y - 1}-하반기`; };
  const dd = (a, b) => Math.round((new Date(b + "T00:00:00") - new Date(a + "T00:00:00")) / 864e5) + 1;
  const inputs = r => (r.inputs || []).filter(x => x && x.from).slice().sort((a, b) => String(a.from).localeCompare(String(b.from)));
  const onSite = r => inputs(r).some(x => !x.to);
  /* 반기 p 안의 투입일수 (겹치는 날 중복 없이) */
  function days(r, p, t){
    t = t || today(); const [s, e] = range(p), end = e < t ? e : t; if(s > end) return 0;
    const set = new Set();
    inputs(r).forEach(x => { let a = x.from > s ? x.from : s, b = (x.to || t) < end ? (x.to || t) : end;
      if(a > b) return; const d = new Date(a + "T00:00:00"), B = new Date(b + "T00:00:00"); for(; d <= B; d.setDate(d.getDate() + 1)) set.add(iso(d)); });
    return set.size;
  }
  const evalOf = (r, p) => (r.evals || []).find(e => e.period === p);
  const finishedIn = (r, p) => { const [s, e] = range(p); if(onSite(r)) return false; return r.active === false || (r.end && r.end >= s && r.end <= e) || (r.end && r.end < s); };
  /* 반기 p의 평가 상태: { st: "완료"|"대상"|"짧음"|"제외", days, acc(합산 일수), ev } */
  function status(r, p, t){
    t = t || today(); const L = inputs(r);
    if(!L.length) return { st: "제외", days: 0, acc: 0, ev: evalOf(r, p), none: true };
    let q = half(L[0].from), acc = 0, out = null;
    for(let i = 0; i < 40; i++){
      const d = days(r, q, t), ev = evalOf(r, q);
      let st;
      if(!d && !acc) st = "제외";
      else if(!d) st = "제외";
      else { acc += d; st = ev ? "완료" : (acc >= MIN || finishedIn(r, q)) ? "대상" : "짧음"; }
      if(q === p){ out = { st, days: d, acc: d ? acc : 0, ev }; break; }
      if(st === "완료" || st === "대상") acc = 0;
      if(q > p) break; q = next(q);
    }
    return out || { st: "제외", days: 0, acc: 0, ev: evalOf(r, p) };
  }
  const periods = (n, t) => { let p = half(t), a = [p]; for(let i = 1; i < (n || 6); i++){ p = prev(p); a.push(p); } return a; };
  return { MIN, today, half, range, next, prev, inputs, onSite, days, status, periods, evalOf };
})();
