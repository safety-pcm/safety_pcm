/* ==========================================================================
   문서 내보내기 공통 (엑셀 .xlsx · PDF 저장)
   - 출력 화면(FL.showDoc)에 보이는 문서를 그대로 파일로 내려받습니다. 현장에 비치하는 서류용.
   - 엑셀: 문서 안의 표·제목·글을 시트로 옮깁니다(병합 칸·테두리·사진 포함, A4 한 쪽 너비 인쇄 설정).
   - PDF : 화면의 문서를 A4 쪽 단위로 나눠 .pdf 파일로 저장합니다.
   - 필요한 라이브러리(ExcelJS, html2pdf)는 처음 누를 때 한 번만 불러옵니다.
   - 사용: DocExport.xlsx(html, land) / DocExport.pdf(element, html, land)
   ========================================================================== */
(function(){
"use strict";
const CDN_XL = "https://cdnjs.cloudflare.com/ajax/libs/exceljs/4.4.0/exceljs.min.js";
const CDN_PDF = "https://cdnjs.cloudflare.com/ajax/libs/html2pdf.js/0.10.1/html2pdf.bundle.min.js";
const loaded = {};
const load = src => loaded[src] || (loaded[src] = new Promise((res, rej) => {
  const s = document.createElement("script"); s.src = src; s.onload = res;
  s.onerror = () => { delete loaded[src]; rej(new Error("내보내기 도구를 불러오지 못했습니다. 인터넷 연결을 확인하고 다시 시도해 주세요.")); };
  document.head.appendChild(s);
}));
const today = () => { const d = new Date(); return d.getFullYear() + String(d.getMonth() + 1).padStart(2, "0") + String(d.getDate()).padStart(2, "0"); };
const txt = el => {
  const c = el.cloneNode(true);
  c.querySelectorAll("br").forEach(b => b.replaceWith("\n"));
  c.querySelectorAll("script,style").forEach(x => x.remove());
  return c.textContent.replace(/\u00a0/g, " ").replace(/[ \t]+/g, " ").replace(/ *\n */g, "\n").trim();
};
const parse = html => { const d = document.createElement("div"); d.innerHTML = html; return d; };
const titleOf = html => { const h = parse(html).querySelector("h1,h2,.sec"); let t = h ? txt(h) : ""; t = t.replace(/[\\\/:*?"<>|\n]/g, " ").replace(/\s+/g, " ").trim(); return (t || "문서").slice(0, 40); };
const fname = (html, ext) => titleOf(html) + "_" + today() + "." + ext;
const save = (blob, name) => {
  const a = document.createElement("a"); a.href = URL.createObjectURL(blob); a.download = name;
  document.body.appendChild(a); a.click(); setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 1500);
};
const loadImg = src => new Promise(res => { const i = new Image(); i.onload = () => res(i); i.onerror = () => res(null); i.src = src; });

/* ---------- 문서 → 블록 목록 ---------- */
const isBreak = el => el.classList.contains("pb") || /page-break-before:\s*always|break-before:\s*page/.test(el.getAttribute("style") || "");
function blocks(root){
  const out = [];
  (function walk(n){
    for(const el of n.children){
      if(el.tagName === "STYLE" || el.tagName === "SCRIPT") continue;
      const n0 = out.length;
      if(isBreak(el)) out.push({ t: "brk" });
      const st = el.getAttribute("style") || "";
      if(el.tagName === "TABLE") out.push({ t: "tbl", el });
      else if(el.tagName === "IMG") out.push({ t: "img", el });
      else if(el.querySelector("table")) walk(el);
      else if(el.querySelector("img")){ const s = txt(el); if(s) out.push({ t: "txt", s }); el.querySelectorAll("img").forEach(i => out.push({ t: "img", el: i })); }
      else { const s = txt(el); if(s) out.push({ t: "txt", s, h1: el.tagName === "H1", big: /^H[1-4]$/.test(el.tagName) || el.classList.contains("sec") || /font-weight:\s*(700|800|900|bold)/.test(st) }); }
      if(el.hasAttribute("data-land")) for(let q = n0; q < out.length; q++) out[q].land = true;   /* 가로 쪽(혼합 방향 문서) */
    }
  })(root);
  return out;
}
function gridOf(table){
  const occ = [], cells = []; let cols = 0;
  Array.from(table.rows).forEach((tr, r) => {
    occ[r] = occ[r] || []; let c = 0;
    Array.from(tr.cells).forEach(td => {
      while(occ[r][c]) c++;
      const rs = Math.max(1, parseInt(td.getAttribute("rowspan")) || 1), cs = Math.max(1, parseInt(td.getAttribute("colspan")) || 1);
      for(let i = 0; i < rs; i++) for(let j = 0; j < cs; j++){ occ[r + i] = occ[r + i] || []; occ[r + i][c + j] = true; }
      cells.push({ r, c, rs, cs, el: td }); c += cs; cols = Math.max(cols, c);
    });
  });
  return { cells, cols, rows: table.rows.length };
}
const NUM = /^-?\d{1,3}(,\d{3})+(\.\d+)?$/;
const BORDER = { top: { style: "thin" }, left: { style: "thin" }, bottom: { style: "thin" }, right: { style: "thin" } };
const fnt = { name: "맑은 고딕", size: 10 };

async function fillSheet(wb, ws, items, land){
  let r = 1; const widths = [];
  const maxC = Math.max(1, ...items.filter(i => i.t === "tbl").map(i => gridOf(i.el).cols));
  for(const it of items){
    if(it.t === "txt"){
      const c = ws.getCell(r, 1); c.value = it.s;
      c.font = { ...fnt, bold: !!(it.big || it.h1), size: it.h1 ? 16 : 10 };
      c.alignment = { horizontal: it.h1 ? "center" : "left", vertical: "middle", wrapText: true };
      if(maxC > 1) ws.mergeCells(r, 1, r, maxC);
      ws.getRow(r).height = Math.max(it.h1 ? 28 : 18, it.s.split("\n").length * 16);
      r++;
    } else if(it.t === "tbl"){
      const g = gridOf(it.el);
      g.cells.forEach(({ r: rr, c: cc, rs, cs, el }) => {
        const th = el.tagName === "TH", st = el.getAttribute("style") || "", cls = el.classList;
        let s = txt(el), val = s;
        if(NUM.test(s)) val = parseFloat(s.replace(/,/g, ""));
        const cell = ws.getCell(r + rr, cc + 1); cell.value = val === "" ? null : val;
        if(typeof val === "number") cell.numFmt = /\./.test(s) ? "#,##0.00" : "#,##0";
        const center = th || cls.contains("c") || /text-align:\s*center/.test(st), right = /text-align:\s*right/.test(st);
        const bold = th || /font-weight:\s*(700|800|900|bold)/.test(st);
        const bg = /background(?:-color)?:\s*#([0-9a-f]{6})/i.exec(st);
        for(let i = 0; i < rs; i++) for(let j = 0; j < cs; j++){
          const x = ws.getCell(r + rr + i, cc + 1 + j); if(el.hasAttribute("data-nb")) continue; x.border = BORDER;
          if(th) x.fill = { type: "pattern", pattern: "solid", fgColor: { argb: "FFEEEEEE" } };
          if(bg) x.fill = { type: "pattern", pattern: "solid", fgColor: { argb: "FF" + bg[1].toUpperCase() } };
        }
        cell.font = { ...fnt, bold }; cell.alignment = { horizontal: center ? "center" : right ? "right" : "left", vertical: cls.contains("t") ? "top" : "middle", wrapText: true };
        if(rs > 1 || cs > 1) ws.mergeCells(r + rr, cc + 1, r + rr + rs - 1, cc + cs);
        else { const len = Math.max(...s.split("\n").map(l => Array.from(l).reduce((a, ch) => a + (ch.charCodeAt(0) > 255 ? 2 : 1.1), 0)), 0); widths[cc] = Math.max(widths[cc] || 0, Math.min(46, len + 3)); }
      });
      r += g.rows + 1;
    } else if(it.t === "img"){
      const src = it.el.getAttribute("src") || "", m = /^data:image\/(png|jpe?g|gif);base64,/i.exec(src);
      if(!m) continue;
      const im = await loadImg(src); if(!im) continue;
      let w = Math.min(520, im.naturalWidth || 480), h = w * (im.naturalHeight || 360) / (im.naturalWidth || 480);
      if(h > 700){ w = w * 700 / h; h = 700; }
      try{ const id = wb.addImage({ base64: src, extension: m[1].toLowerCase().replace("jpg", "jpeg") }); ws.addImage(id, { tl: { col: 0, row: r - 1 }, ext: { width: Math.round(w), height: Math.round(h) } }); r += Math.ceil(h / 20) + 1; }catch(e){}
    }
  }
  for(let c = 0; c < maxC; c++) ws.getColumn(c + 1).width = Math.max(7, widths[c] || 12);
  ws.pageSetup = { paperSize: 9, orientation: land ? "landscape" : "portrait", fitToPage: true, fitToWidth: 1, fitToHeight: 0, margins: { left: .4, right: .4, top: .5, bottom: .5, header: .3, footer: .3 } };
}

async function xlsx(html, land){
  await load(CDN_XL);
  const root = parse(html), bl = blocks(root), secs = [[]];
  bl.forEach(b => { if(b.t === "brk"){ if(secs[secs.length - 1].length) secs.push([]); } else secs[secs.length - 1].push(b); });
  const list = secs.filter(s => s.length); if(!list.length) throw new Error("내보낼 내용이 없습니다.");
  const wb = new ExcelJS.Workbook(); wb.creator = "안전관리 툴박스"; const used = {};
  for(let i = 0; i < list.length; i++){
    const first = list[i].find(b => b.t === "txt"); let nm = (first ? first.s.split("\n")[0] : "문서 " + (i + 1)).replace(/[\\\/?*\[\]:]/g, " ").trim().slice(0, 28) || "문서 " + (i + 1);
    if(used[nm]) nm = nm.slice(0, 25) + " " + (++used[nm]); else used[nm] = 1;
    await fillSheet(wb, wb.addWorksheet(nm), list[i], land || list[i].some(b => b.land));
  }
  const buf = await wb.xlsx.writeBuffer();
  save(new Blob([buf], { type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet" }), fname(html, "xlsx"));
}

async function pdf(el, html, land, asBuf){
  if(html && !asBuf && /data-land/.test(html)) return pdfMixed(html);
  await load(CDN_PDF);
  if(!el && !html) throw new Error("저장할 문서가 없습니다.");
  /* 화면(모달) 크기가 아니라 인쇄와 같은 A4 폭의 별도 화면을 만들어 캡처 → 선·글자 위치가 인쇄와 같아짐 */
  const W = land ? 277 : 186, M = land ? 10 : 12;
  const wrap = document.createElement("div"), box = document.createElement("div");
  wrap.style.cssText = "position:fixed;left:-20000px;top:0";
  box.className = "fm"; box.style.cssText = "background:#fff;width:" + W + "mm";
  if(html) box.innerHTML = html; else box.appendChild(el.cloneNode(true));
  wrap.appendChild(box); document.body.appendChild(wrap);
  try{
    await Promise.all([...box.querySelectorAll("img")].map(im => im.complete ? 0 : new Promise(r => { im.onload = im.onerror = r; })));
    await new Promise(r => setTimeout(r, 150));
    const out = await window.html2pdf().set({
      margin: [M, M, M, M], filename: fname(html || el.innerHTML, "pdf"), image: { type: "jpeg", quality: 0.98 },
      html2canvas: { scale: 2.5, useCORS: true, backgroundColor: "#ffffff", scrollX: 0, scrollY: 0,
        onclone: d => { d.querySelectorAll("*").forEach(e => { const c = d.defaultView.getComputedStyle(e); ["Top","Right","Bottom","Left"].forEach(x => { const w = parseFloat(c["border"+x+"Width"]); if (w > 0.5) e.style["border"+x+"Width"] = "0.5px"; }); }); } },
      jsPDF: { unit: "mm", format: "a4", orientation: land ? "landscape" : "portrait" },
      pagebreak: { mode: ["css", "legacy"], before: ".pb", avoid: ["tr", "img"] }
    }).from(box)[asBuf ? "outputPdf" : "save"](asBuf ? "arraybuffer" : undefined);
    return asBuf ? out : undefined;
  } finally { wrap.remove(); }
}

/* 가로·세로 쪽이 섞인 문서(최상위 요소에 data-land 표시) → 방향별로 PDF 를 만들어 한 파일로 합침 */
const CDN_PDFLIB = "https://cdnjs.cloudflare.com/ajax/libs/pdf-lib/1.17.1/pdf-lib.min.js";
async function pdfMixed(html){
  await Promise.all([load(CDN_PDF), load(CDN_PDFLIB)]);
  const root = parse(html), styles = Array.from(root.children).filter(e => e.tagName === "STYLE").map(e => e.outerHTML).join(""), segs = [];
  Array.from(root.children).forEach(el => {
    if(el.tagName === "STYLE" || el.tagName === "SCRIPT") return;
    const L = el.hasAttribute("data-land"), last = segs[segs.length - 1];
    if(last && last.land === L) last.els.push(el); else segs.push({ land: L, els: [el] });
  });
  const merged = await PDFLib.PDFDocument.create();
  for(const sg of segs){
    const first = sg.els[0]; first.classList.remove("pb"); first.style.pageBreakBefore = "auto";   /* 쪽 맨 앞의 강제 쪽나눔은 빈 쪽을 만들므로 제거 */
    const buf = await pdf(null, styles + sg.els.map(e => e.outerHTML).join(""), sg.land, true);
    const part = await PDFLib.PDFDocument.load(buf), pages = await merged.copyPages(part, part.getPageIndices());
    pages.forEach(p => merged.addPage(p));
  }
  save(new Blob([await merged.save()], { type: "application/pdf" }), fname(html, "pdf"));
}

/* 출력 화면 버튼 연결 (공통): 버튼 id 로 연결 */
function wire(o){
  const run = (btn, fn) => { btn.onclick = async () => { const t = btn.textContent; btn.disabled = true; btn.textContent = "만드는 중…"; try{ await fn(); }catch(e){ alert((e && e.message) || "저장하지 못했습니다."); } btn.disabled = false; btn.textContent = t; }; };
  if(o.xls) run(o.xls, () => xlsx(o.html(), o.land()));
  if(o.pdf) run(o.pdf, () => pdf(o.el(), o.html(), o.land()));
}

window.DocExport = { xlsx, pdf, wire, _blocks: blocks, _gridOf: gridOf };
})();
