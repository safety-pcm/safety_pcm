/* 노사협의체 구성 서류 (선임계·위촉장·선출 동의서·위임장) — 인쇄용 HTML 생성
   입력: site(현장명), d = { proj, date, cos:[{id,name,ceo,kind,agentTitle,agentName,repName,repBirth,repTrade}] }, workers(근로자위원 목록)
   council-roster.html(업체별 출력)과 council.html(회의 출력에 첨부)이 함께 씁니다. FL(field-lib.js) 뒤에 불러오세요. */
(function(){
  const esc = s => window.FL.esc(s);
  const dot = d => { const v = d || window.FL.today(); const m = /^(\d{4})-(\d\d)-(\d\d)$/.exec(v); return m ? `${m[1]}. ${m[2]}. ${m[3]}.` : v; };
  const T = (t, ls) => `<h1 style="font-size:20pt;letter-spacing:${ls || 8}pt;margin:18pt 0 22pt">${t}</h1>`;
  const rep = (co, workers) => { const w = (workers || []).find(x => x.org && x.org === co.name); return { name: co.repName || (w && w.name) || "", birth: co.repBirth || "", trade: co.repTrade || "" }; };
  const row = (label, val) => `<tr><th style="width:22%;height:34pt">${label}</th><td style="padding-left:8pt">${esc(val || "")}</td></tr>`;
  const sub = (ob) => `<table style="margin-top:8pt"><tr><th style="width:22%">성 명</th><th style="width:28%">생 년 월 일</th><th style="width:28%">소 속(업체명)</th><th>공 종</th></tr><tr><td class="c" style="height:34pt">${esc(ob.name)}</td><td class="c">${esc(ob.birth)}</td><td class="c">${esc(ob.org)}</td><td class="c">${esc(ob.trade)}</td></tr></table>`;
  const D = {
    agent(site, d, co){ // 사업주 대리인 선임계
      return `<div class="pb">${T("사업주 대리인 선임계")}
        <table>${row("공 사 명", d.proj || site)}${row("현 장 명", site)}<tr><th style="height:48pt">대리인<br>(총괄책임자)</th><td style="padding-left:8pt">${esc(co.name)}　${esc(co.agentTitle || "")}　<b>${esc(co.agentName || "")}</b></td></tr></table>
        <div style="height:120pt;display:flex;align-items:center;justify-content:center;font-size:13pt;border:1px solid #000;border-top:0">상기인을 당 현장의 노사협의체 사업주 대리인으로 선임 합니다.</div>
        <div style="text-align:center;font-size:13pt;margin:50pt 0 40pt">${dot(d.date)}</div>
        <div style="text-align:center;font-size:14pt;font-weight:700;letter-spacing:1pt">${esc(co.name)}　　${esc(co.ceo || "")}　　(인)</div></div>`;
    },
    elect(site, d, co, workers){ // 근로자대표 선출 동의서
      const r = rep(co, workers), rows = []; for(let i = 0; i < 10; i++) rows.push(`<tr><td class="c" style="height:30pt"></td><td></td><td class="c"></td><td></td></tr>`);
      return `<div class="pb">${T("전체 근로자 대표 선출 동의서", 3)}
        ${sub({ name: r.name, birth: r.birth, org: co.name, trade: r.trade })}
        <div style="height:60pt;display:flex;align-items:center;justify-content:center;font-size:12.5pt;border:1px solid #000;border-top:0">상기인을 당 현장의 노사협의체 근로자 대표로 선출하는데 동의 합니다.</div>
        <table style="margin-top:12pt"><tr><th>성 명</th><th>서 명</th><th>성 명</th><th>서 명</th></tr>${rows.join("")}</table>
        <div style="font-size:8.5pt">※ 현장: ${esc(site)} · 업체: ${esc(co.name)} — 노사협의체 진행 시 각 협력사별로 근로자대표를 선출합니다.</div></div>`;
    },
    appoint(site, d, co, workers){ // 근로자 위촉장 (노사협의체)
      const r = rep(co, workers);
      return `<div class="pb">${T("위　　촉　　장", 14)}
        <div style="font-size:12pt;margin:0 0 8pt">현장명 : <b>${esc(site)}</b></div>
        ${sub({ name: r.name, birth: r.birth, org: co.name, trade: r.trade })}
        <div style="height:90pt;display:flex;align-items:center;justify-content:center;font-size:12.5pt;border:1px solid #000;border-top:0;text-align:center">상기인을 산업안전보건법 시행령 제64조에 의거<br>노사협의체 근로자 대표로 위촉(지명)합니다.</div>
        <div style="text-align:center;font-size:13pt;margin:50pt 0 30pt">${dot(d.date)}</div>
        <div style="text-align:center;font-size:12.5pt;line-height:2">${esc(co.name)}　${esc(site)}<br>사업주 대리인　<b>${esc(co.agentName || "")}</b>　(인)</div>
        <div style="text-align:center;font-size:12pt;margin-top:40pt;line-height:2">상기 근로자 위원 위촉(지명)에 동의합니다<br>근로자 위원　<b>${esc(r.name)}</b>　(인)</div></div>`;
    },
    proxy(site, d, co){ // 위임장
      return `<div class="pb">${T("위　　임　　장", 12)}
        <table><tr><th style="width:18%">구 분</th><th>소 속</th><th style="width:20%">직 책</th><th style="width:22%">성 명</th></tr>
        <tr><th style="height:34pt">위임하는사람</th><td class="c">${esc(co.name)}</td><td class="c">대표</td><td class="c">${esc(co.ceo || "")}</td></tr>
        <tr><th style="height:34pt">위임받는사람</th><td class="c">${esc(co.name)}</td><td class="c">${esc(co.agentTitle || "")}</td><td class="c">${esc(co.agentName || "")}</td></tr>
        <tr><th style="height:100pt">사 유</th><td colspan="3" class="t" style="padding:6pt">${esc(site)} 노사협의체 사업주 대리인 업무</td></tr></table>
        <div style="margin:14pt 0;font-size:12pt">위 위임하는사람은 위 위임받는 사람에게 모든 권리와 의무를 위임합니다.</div>
        <div style="text-align:center;font-size:13pt;margin:70pt 0 40pt">${dot(d.date)}</div>
        <div style="font-size:12.5pt">위임하는 사람　${esc(co.ceo || "")}　　　　　　　(서명 또는 인)</div></div>`;
    },
    all(site, d, workers){ // 업체별로 선임계 → 위촉장 → 선출 동의서 (회의 출력 첨부용)
      return (d.cos || []).map(co => D.agent(site, d, co) + D.appoint(site, d, co, workers) + D.elect(site, d, co, workers)).join("");
    }
  };
  window.CDOC = D;
})();
