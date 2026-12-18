/* 노사협의체 구성 서류 (선임계·위촉장·선출 동의서·위임장) — 인쇄용 HTML 생성
   입력: site(현장명), d = { proj, date, cos:[{id,name,ceo,kind,agentTitle,agentName,repName,repBirth,repTrade}] }, workers(근로자위원 목록)
   council-roster.html(업체별 출력)과 council.html(회의 출력에 첨부)이 함께 씁니다. FL(field-lib.js) 뒤에 불러오세요. */
(function(){
  const esc = s => window.FL.esc(s);
  const dot = d => { const v = d || window.FL.today(); const m = /^(\d{4})-(\d\d)-(\d\d)$/.exec(v); return m ? `${m[1]}. ${m[2]}. ${m[3]}.` : v; };
  const CSS = `<style>.fm .pgfill{display:flex;flex-direction:column;min-height:262mm}.fm .grow{flex:1;display:flex;align-items:center;justify-content:center;text-align:center}.fm .pgfill>.bot{margin-top:auto}</style>`;
  /* 엑셀 원본(붙임 1 관련 노사협의체 선임계 등) 모양에 맞춤: 제목 / 표 / 안내 문구(박스 없음) / 날짜 / 서명 */
  const BG = "background:#dbe5f1";
  const T = (t, ls, fs) => `<h1 style="font-size:${fs || 22}pt;letter-spacing:${ls || 3}pt;margin:18pt 0 40pt;border:0">${t}</h1>`;
  const rep = (co, workers) => { const w = (workers || []).find(x => x.org && x.org === co.name); return { name: co.repName || (w && w.name) || "", birth: co.repBirth || "", trade: co.repTrade || "" }; };
  const TB = "margin:0 auto;width:86%;font-size:11.5pt";
  const th = (label, w, h) => `<th style="${BG};${w ? "width:" + w + ";" : ""}${h ? "height:" + h + "pt;" : ""}font-size:11pt">${label}</th>`;
  const sub = ob => `<table style="width:100%;margin:0;font-size:11.5pt"><tr>${th("성 명", "22%", 28)}${th("생 년 월 일", "28%")}${th("소 속(업체명)", "28%")}${th("공 종")}</tr><tr><td class="c" style="height:46pt;font-size:12.5pt">${esc(ob.name)}</td><td class="c">${esc(ob.birth)}</td><td class="c">${esc(ob.org)}</td><td class="c">${esc(ob.trade)}</td></tr></table>`;
  const stmt = (html, fs, mt) => `<div style="text-align:center;font-size:${fs}pt;font-weight:700;line-height:1.75;margin-top:${mt || 70}pt">${html}</div>`;
  const spacer = `<div style="flex:1"></div>`;
  /* 근로자대표 선출 근거: 선출일·선출방법·투표 참여 인원 (비어 있으면 손으로 쓰도록 빈칸/체크칸으로 인쇄) */
  const elInfo = co => { const M = ["거수", "비밀투표", "기타"], box = m => `${co.elMethod === m ? "☑" : "☐"} ${m}`, u = (v, w) => v ? `<b>${esc(v)}</b>` : "&emsp;".repeat(w || 2);
    return `<table style="width:100%;margin:6pt 0 0;font-size:11.5pt"><tr>${th("선 출 일", "16%", 30)}<td class="c" style="width:22%">${co.elDate ? dot(co.elDate) : "20　　.　　.　　."}</td>${th("선 출 방 법", "16%")}<td class="c">${M.map(box).join("　")}</td></tr>
      <tr>${th("투표(동의) 참여", "", 30)}<td colspan="3" class="c">전체 근로자 ${u(co.elTotal, 3)}명 중 ${u(co.elJoin, 3)}명 참여 (과반수 ${co.elTotal && co.elJoin ? (+co.elJoin * 2 > +co.elTotal ? "충족" : "미달") : "확인"})</td></tr></table>`; };
  /* 도장: 현장 기본정보 > 본사 공통정보에 올린 도장을 우리 회사(본사 사업장명과 같은 업체) 선임계에만 찍음 */
  const nm = s => String(s || "").replace(/㈜|\(주\)|\s/g, "");
  const isOwn = co => { const h = D.hq || {}; return [h.name].concat(D.own || []).some(n => n && nm(n) === nm(co.name)); };
  const stampOf = co => { const h = D.hq || {}; return h.stamp && isOwn(co) ? `<img src="${h.stamp}" alt="" style="position:absolute;left:50%;top:50%;height:62pt;transform:translate(-50%,-58%);mix-blend-mode:multiply;pointer-events:none">` : ""; };
  const D = {
    CSS, hq: {}, own: ["대라수건설(주)"],
    agent(site, d, co){ // 사업주 대리인 선임계 (현장명 칸 없음: 원본과 동일)
      return `<div class="pb pgfill">${T("사업주 대리인 선임계", 3, 24)}
        <table style="${TB}"><tr>${th("공 사 명", "24%", 44)}<td style="padding-left:10pt;font-size:12.5pt">${esc(d.proj || site)}</td></tr>
        <tr>${th("대리인<br>(총괄책임자)", "24%", 52)}<td style="padding-left:10pt;font-size:12.5pt">소속 : ${esc(co.name)}　　직책 : ${esc(co.agentTitle || "")}　　성명 : <b>${esc(co.agentName || "")}</b></td></tr></table>
        ${stmt("상기인을 당 현장의 노사협의체<br>사업주 대리인으로 선임 합니다.", 21, 90)}
        ${spacer}
        <div style="text-align:center;font-weight:700;font-size:21pt;letter-spacing:2pt;margin-bottom:70pt">${dot(co.apDate || d.date)}</div>
        <div style="text-align:center;font-weight:700;font-size:21pt;letter-spacing:1pt;margin-bottom:120pt;word-spacing:4pt">${esc(co.name)}<br><span style="display:inline-block;margin-top:18pt">${esc(co.ceo || "")}　　<span style="position:relative;display:inline-block">(인)${stampOf(co)}</span></span></div></div>`;
    },
    elect(site, d, co, workers){ // 근로자대표 선출 동의서
      const r = rep(co, workers), rows = []; for(let i = 0; i < 10; i++) rows.push(`<tr><td class="c" style="height:28pt"></td><td></td><td class="c"></td><td></td></tr>`);
      return `<div class="pb pgfill">${T("전체 근로자 대표 선출 동의서", 2, 22)}
        ${sub({ name: r.name, birth: r.birth, org: co.name, trade: r.trade })}
        ${elInfo(co)}
        ${stmt("상기인을 당 현장의 노사협의체 근로자 대표로<br>선출하는데 동의 합니다.", 17, 18)}
        <table style="margin-top:20pt;font-size:11.5pt;flex:1"><tr>${th("성 명", "", 26)}${th("서 명")}${th("성 명")}${th("서 명")}</tr>${rows.join("")}</table>
        <div style="font-size:9pt;margin-top:6pt">※ 현장 : ${esc(site)} · 업체 : ${esc(co.name)} — 노사협의체 진행 시 각 협력사별로 근로자대표를 선출합니다.</div></div>`;
    },
    appoint(site, d, co, workers){ // 근로자 위촉장 (노사협의체)
      const r = rep(co, workers);
      return `<div class="pb pgfill">${T("위　촉　장", 16, 26)}
        <div style="font-size:11pt;margin:0 0 6pt">현장명 : ${esc(site)}</div>
        ${sub({ name: r.name, birth: r.birth, org: co.name, trade: r.trade })}
        <div style="text-align:center;font-size:16pt;line-height:2;margin-top:60pt">상기인을 산업안전보건법 시행령 제64조에 의거<br>노사협의체 근로자 대표로 위촉(지명)합니다.</div>
        ${spacer}
        <div style="text-align:center;font-weight:700;font-size:15pt;margin-bottom:34pt">${dot(co.repDate || d.date)}</div>
        <div style="text-align:center;font-size:14pt;line-height:2.2">${esc(co.name)}　${esc(site)}<br>사업주 대리인　<b>${esc(co.agentName || "")}</b>　(인)</div>
        <div style="text-align:center;font-size:14pt;line-height:2.2;margin:34pt 0 80pt">상기 근로자 위원 위촉(지명)에 동의합니다<br>근로자 위원　<b>${esc(r.name)}</b>　(인)</div></div>`;
    },
    proxy(site, d, co){ // 위임장
      return `<div class="pb pgfill">${T("위　임　장", 14, 26)}
        <table style="width:100%;margin:0;font-size:11.5pt"><tr>${th("구 분", "18%", 34)}${th("소 속")}${th("직 책", "20%")}${th("성 명", "22%")}</tr>
        <tr>${th("위임하는사람", "", 46)}<td class="c" style="font-size:12.5pt">${esc(co.name)}</td><td class="c">대표</td><td class="c">${esc(co.ceo || "")}</td></tr>
        <tr>${th("위임받는사람", "", 46)}<td class="c" style="font-size:12.5pt">${esc(co.name)}</td><td class="c">${esc(co.agentTitle || "")}</td><td class="c">${esc(co.agentName || "")}</td></tr>
        <tr>${th("사 유", "", 190)}<td colspan="3" class="t" style="padding:10pt;font-size:12.5pt">${esc(site)} 노사협의체 사업주 대리인 업무</td></tr></table>
        <div style="font-size:11pt;margin-top:8pt">위 위임하는사람은 위 위임받는 사람에게 모든 권리와 의무를 위임합니다.</div>
        ${spacer}
        <div style="text-align:right;font-size:13pt;line-height:2.4;margin-bottom:90pt">${dot(co.apDate || d.date)}<br>위임하는 사람　<b>${esc(co.ceo || "")}</b>　　(서명 또는 인)</div></div>`;
    },
    all(site, d, workers){ // 업체별로 선임계 → 위촉장 → 선출 동의서 (회의 출력 첨부용)
      return CSS + (d.cos || []).map(co => (co.noAgent ? "" : D.agent(site, d, co)) + (co.noRep ? "" : D.appoint(site, d, co, workers) + D.elect(site, d, co, workers))).join("");
    }
  };
  /* 본사 도장: 위원 명단·회의 화면이 낡은 캐시여도 서류 쪽에서 직접 읽어 옴(로그인 전이면 몇 번 재시도) */
  let tries = 0; const loadHq = () => { try{ window.firebase.firestore().collection("ap_records").doc("_config").onSnapshot(s => { if(s.exists) D.hq = s.data().hq || {}; }, () => { if(++tries < 6) setTimeout(loadHq, 2500); }); }catch(e){ if(++tries < 6) setTimeout(loadHq, 2500); } };
  loadHq();
  window.CDOC = D;
})();
