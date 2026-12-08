/* 노사협의체 구성 서류 (선임계·위촉장·선출 동의서·위임장) — 인쇄용 HTML 생성
   입력: site(현장명), d = { proj, date, cos:[{id,name,ceo,kind,agentTitle,agentName,repName,repBirth,repTrade}] }, workers(근로자위원 목록)
   council-roster.html(업체별 출력)과 council.html(회의 출력에 첨부)이 함께 씁니다. FL(field-lib.js) 뒤에 불러오세요. */
(function(){
  const esc = s => window.FL.esc(s);
  const dot = d => { const v = d || window.FL.today(); const m = /^(\d{4})-(\d\d)-(\d\d)$/.exec(v); return m ? `${m[1]}. ${m[2]}. ${m[3]}.` : v; };
  const CSS = `<style>.fm .pgfill{display:flex;flex-direction:column;min-height:262mm}.fm .grow{flex:1;display:flex;align-items:center;justify-content:center;text-align:center}.fm .pgfill>.bot{margin-top:auto}</style>`;
  const T = (t, ls) => `<h1 style="font-size:24pt;letter-spacing:${ls || 10}pt;margin:10pt 0 26pt;padding-bottom:10pt;border-bottom:2px solid #000">${t}</h1>`;
  const rep = (co, workers) => { const w = (workers || []).find(x => x.org && x.org === co.name); return { name: co.repName || (w && w.name) || "", birth: co.repBirth || "", trade: co.repTrade || "" }; };
  const TB = "margin-bottom:0;font-size:11.5pt";
  const row = (label, val, h) => `<tr><th style="width:22%;height:${h || 38}pt;font-size:11.5pt">${label}</th><td style="padding-left:10pt;font-size:12pt">${esc(val || "")}</td></tr>`;
  const sub = ob => `<table style="${TB}"><tr><th style="width:22%;height:30pt">성 명</th><th style="width:28%">생 년 월 일</th><th style="width:28%">소 속(업체명)</th><th>공 종</th></tr><tr><td class="c" style="height:42pt;font-size:12pt">${esc(ob.name)}</td><td class="c">${esc(ob.birth)}</td><td class="c">${esc(ob.org)}</td><td class="c">${esc(ob.trade)}</td></tr></table>`;
  const box = (html, fs, extra) => `<div class="grow" style="box-sizing:border-box;width:100%;min-height:110pt;font-size:${fs || 15}pt;line-height:1.9;border:1px solid #000;border-top:0;padding:10pt;${extra || ""}">${html}</div>`;
  const sign = lines => `<div class="bot" style="text-align:right;padding-right:10pt;margin-bottom:40pt"><div style="text-align:center;font-size:15pt;margin:56pt 0 46pt;letter-spacing:2pt">${lines.date}</div>${lines.rows.map(r => `<div style="font-size:14pt;line-height:2.3;letter-spacing:1pt">${r}</div>`).join("")}</div>`;
  const D = {
    CSS,
    agent(site, d, co){ // 사업주 대리인 선임계
      return `<div class="pb pgfill">${T("사업주 대리인 선임계")}
        <table style="${TB}">${row("공 사 명", d.proj || site)}${row("현 장 명", site)}<tr><th style="height:52pt;font-size:11.5pt">대리인<br>(총괄책임자)</th><td style="padding-left:10pt;font-size:12pt">소속 : ${esc(co.name)}　　직책 : ${esc(co.agentTitle || "")}　　성명 : <b>${esc(co.agentName || "")}</b></td></tr></table>
        ${box("상기인을 당 현장의 노사협의체<br>사업주 대리인으로 선임 합니다.", 16)}
        ${sign({ date: dot(d.date), rows: [`<b>${esc(co.name)}</b>`, `대　표　　<b>${esc(co.ceo || "")}</b>　　(인)`] })}</div>`;
    },
    elect(site, d, co, workers){ // 근로자대표 선출 동의서
      const r = rep(co, workers), rows = []; for(let i = 0; i < 10; i++) rows.push(`<tr><td class="c" style="height:46pt"></td><td></td><td class="c"></td><td></td></tr>`);
      return `<div class="pb pgfill">${T("전체 근로자 대표 선출 동의서", 3)}
        ${sub({ name: r.name, birth: r.birth, org: co.name, trade: r.trade })}
        ${box("상기인을 당 현장의 노사협의체 근로자 대표로 선출하는데 동의 합니다.", 14, "flex:none;min-height:64pt;line-height:1.6")}
        <table style="margin-top:14pt;flex:1;font-size:11.5pt"><tr><th style="height:26pt">성 명</th><th>서 명</th><th>성 명</th><th>서 명</th></tr>${rows.join("")}</table>
        <div class="bot" style="font-size:9pt;margin-top:6pt">※ 현장 : ${esc(site)} · 업체 : ${esc(co.name)} — 노사협의체 진행 시 각 협력사별로 근로자대표를 선출합니다.</div></div>`;
    },
    appoint(site, d, co, workers){ // 근로자 위촉장 (노사협의체)
      const r = rep(co, workers);
      return `<div class="pb pgfill">${T("위　　촉　　장", 20)}
        <div style="font-size:13pt;margin:0 0 10pt">현장명 : <b>${esc(site)}</b></div>
        ${sub({ name: r.name, birth: r.birth, org: co.name, trade: r.trade })}
        ${box("상기인을 산업안전보건법 시행령 제64조에 의거<br>노사협의체 근로자 대표로 위촉(지명)합니다.", 16)}
        ${sign({ date: dot(d.date), rows: [`${esc(co.name)}　${esc(site)}`, `사업주 대리인　<b>${esc(co.agentName || "")}</b>　　(인)`, `<span style="font-size:13pt">상기 근로자 위원 위촉(지명)에 동의합니다</span>`, `근로자 위원　<b>${esc(r.name)}</b>　　(인)`] })}</div>`;
    },
    proxy(site, d, co){ // 위임장
      return `<div class="pb pgfill">${T("위　　임　　장", 16)}
        <table style="${TB}"><tr><th style="width:18%;height:30pt">구 분</th><th>소 속</th><th style="width:20%">직 책</th><th style="width:22%">성 명</th></tr>
        <tr><th style="height:42pt">위임하는사람</th><td class="c" style="font-size:12pt">${esc(co.name)}</td><td class="c">대표</td><td class="c">${esc(co.ceo || "")}</td></tr>
        <tr><th style="height:42pt">위임받는사람</th><td class="c" style="font-size:12pt">${esc(co.name)}</td><td class="c">${esc(co.agentTitle || "")}</td><td class="c">${esc(co.agentName || "")}</td></tr>
        <tr><th style="height:150pt">사 유</th><td colspan="3" class="t" style="padding:10pt;font-size:12.5pt">${esc(site)} 노사협의체 사업주 대리인 업무</td></tr></table>
        ${box("위 위임하는사람은 위 위임받는 사람에게<br>모든 권리와 의무를 위임합니다.", 14, "min-height:80pt")}
        ${sign({ date: dot(d.date), rows: [`위임하는 사람　<b>${esc(co.ceo || "")}</b>　　(서명 또는 인)`] })}</div>`;
    },
    all(site, d, workers){ // 업체별로 선임계 → 위촉장 → 선출 동의서 (회의 출력 첨부용)
      return CSS + (d.cos || []).map(co => D.agent(site, d, co) + D.appoint(site, d, co, workers) + D.elect(site, d, co, workers)).join("");
    }
  };
  window.CDOC = D;
})();
