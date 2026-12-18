/* =========================================================================
   구글 드라이브 저장 (FL.drive)
   - 파일 본문은 로그인한 구글 계정의 드라이브에 저장합니다.
       안전관리 툴박스 / <현장> / <파일철 번호> / 파일
   - 권한 범위는 drive.file(이 앱이 만든 파일만)이라 드라이브의 다른 파일은 보지 못합니다.
   - Firestore에는 파일 이름·드라이브 파일 ID·보기 링크만 저장합니다. (본문은 저장하지 않음)
   - 로그인(토큰)은 약 1시간 유지됩니다. 업로드를 시작하는 클릭 안에서 ensureToken() 을 먼저 호출해야
     브라우저가 로그인 창을 막지 않습니다.
   - CLIENT_ID 는 공개 값입니다(구글 클라우드 프로젝트 safety-pcm 의 웹 클라이언트, 허용 주소 https://safety-pcm.github.io).
   ========================================================================= */
(function(){
  const CLIENT_ID = "476522688529-vji0vei3s4rmo5go0jnfpf6ar4et5ljl.apps.googleusercontent.com";
  const SCOPE = "https://www.googleapis.com/auth/drive.file";
  const ROOT = "안전관리 툴박스", API = "https://www.googleapis.com";
  let tok = "", exp = 0, gsiP = null;
  const fcache = {};
  const ready = () => !!(window.google && google.accounts && google.accounts.oauth2);

  function preload(){
    if(ready()) return Promise.resolve();
    if(gsiP) return gsiP;
    gsiP = new Promise((res, rej) => {
      const s = document.createElement("script"); s.src = "https://accounts.google.com/gsi/client"; s.async = true;
      s.onload = () => res(); s.onerror = () => { gsiP = null; rej(new Error("구글 로그인 스크립트를 불러오지 못했습니다. 인터넷 연결을 확인해 주세요.")); };
      document.head.appendChild(s);
    });
    return gsiP;
  }
  /* 클릭 이벤트 안에서 가장 먼저 호출하세요. */
  function ensureToken(){
    if(tok && Date.now() < exp - 60000) return Promise.resolve(tok);
    return new Promise((res, rej) => {
      const go = () => {
        const tc = google.accounts.oauth2.initTokenClient({
          client_id: CLIENT_ID, scope: SCOPE,
          callback: r => { if(r.error || !r.access_token) rej(new Error("구글 드라이브 접근을 허용해야 파일을 저장할 수 있습니다.")); else { tok = r.access_token; exp = Date.now() + (+r.expires_in || 3600) * 1000; res(tok); } },
          error_callback: () => rej(new Error("구글 로그인 창이 닫혔거나 차단되었습니다. 팝업 차단을 풀고 다시 시도해 주세요."))
        });
        tc.requestAccessToken({ prompt: "" });
      };
      if(ready()) go(); else preload().then(go, rej);
    });
  }
  async function api(path, opt){
    const r = await fetch(API + path, Object.assign({}, opt, { headers: Object.assign({ Authorization: "Bearer " + tok }, (opt && opt.headers) || {}) }));
    if(r.status === 401){ tok = ""; exp = 0; throw new Error("구글 로그인이 만료되었습니다. 다시 시도해 주세요."); }
    if(!r.ok){
      let m = ""; try{ m = (await r.json()).error.message; }catch(e){}
      if(r.status === 403 && /not been used|disabled/i.test(m)) throw new Error("구글 드라이브 API가 꺼져 있습니다. 관리자에게 문의해 주세요.");
      throw new Error("드라이브 저장 오류(" + r.status + ")" + (m ? ": " + m : ""));
    }
    return r;
  }
  const clean = s => String(s || "기타").replace(/[\\/:*?"<>|]/g, "_").trim() || "기타";
  async function folder(name, parent){
    const key = (parent || "root") + "/" + name; if(fcache[key]) return fcache[key];
    const q = `name='${name.replace(/\\/g, "\\\\").replace(/'/g, "\\'")}' and mimeType='application/vnd.google-apps.folder' and trashed=false and '${parent || "root"}' in parents`;
    const f = await (await api("/drive/v3/files?q=" + encodeURIComponent(q) + "&fields=files(id)&pageSize=1&spaces=drive")).json();
    let id = f.files && f.files[0] && f.files[0].id;
    if(!id){ const c = await (await api("/drive/v3/files?fields=id", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ name, mimeType: "application/vnd.google-apps.folder", parents: [parent || "root"] }) })).json(); id = c.id; }
    return (fcache[key] = id);
  }
  const FIELDS = "id,name,mimeType,size,webViewLink";
  /* 저장할 폴더 id 를 만듭니다. cab 은 문자열 또는 하위 폴더 배열(위에서 아래 순서). */
  async function dest(opts){
    const root = await folder(ROOT), s = await folder(clean(opts.site), root); let c = s;
    for(const n of (Array.isArray(opts.cab) ? opts.cab : (opts.cab ? [opts.cab] : []))) c = await folder(clean(n), c);
    return c;
  }
  /* 이미 올린 파일의 부모 폴더 {id,name} */
  async function parentOf(fileId){
    const g = await (await api("/drive/v3/files/" + fileId + "?fields=parents")).json(), pid = (g.parents || [])[0]; if(!pid) return null;
    const p = await (await api("/drive/v3/files/" + pid + "?fields=id,name")).json(); return { id: p.id, name: p.name };
  }
  /* 파일을 opts 가 가리키는 폴더로 옮깁니다. fromId: 지금 부모 폴더 id */
  async function relocate(fileId, opts, fromId){
    const c = await dest(opts); if(c === fromId) return false;
    await api("/drive/v3/files/" + fileId + "?addParents=" + c + "&removeParents=" + fromId + "&fields=id", { method: "PATCH" }); return true;
  }
  /* 비어 있으면 휴지통으로 */
  async function trashIfEmpty(id){
    const r = await (await api("/drive/v3/files?q=" + encodeURIComponent("'" + id + "' in parents and trashed=false") + "&fields=files(id)&pageSize=1")).json();
    if(r.files && r.files.length) return false;
    await api("/drive/v3/files/" + id + "?fields=id", { method: "PATCH", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ trashed: true }) }); return true;
  }
  /* file: File 객체. opts: { site, cab(문자열 또는 하위 폴더 배열), name } → { id, name, mime, bytes, link } */
  async function upload(file, opts){
    opts = opts || {};
    if(!tok || Date.now() >= exp - 30000) throw new Error("구글 로그인이 필요합니다. 다시 시도해 주세요.");
    const c = await dest(opts);
    const meta = { name: opts.name || file.name, parents: [c] };
    let r;
    if(file.size <= 5 * 1024 * 1024){
      const fd = new FormData(); fd.append("metadata", new Blob([JSON.stringify(meta)], { type: "application/json" })); fd.append("file", file);
      r = await api("/upload/drive/v3/files?uploadType=multipart&fields=" + FIELDS, { method: "POST", body: fd });
    } else {
      const init = await api("/upload/drive/v3/files?uploadType=resumable&fields=" + FIELDS, { method: "POST", headers: { "Content-Type": "application/json; charset=UTF-8", "X-Upload-Content-Type": file.type || "application/octet-stream" }, body: JSON.stringify(meta) });
      const loc = init.headers.get("Location"); if(!loc) throw new Error("드라이브 업로드를 시작하지 못했습니다.");
      r = await fetch(loc, { method: "PUT", headers: { "Content-Type": file.type || "application/octet-stream" }, body: file });
      if(!r.ok) throw new Error("드라이브 업로드 실패(" + r.status + ")");
    }
    const d = await r.json();
    return { id: d.id, name: d.name, mime: d.mimeType || file.type, bytes: +d.size || file.size, link: d.webViewLink || ("https://drive.google.com/file/d/" + d.id + "/view") };
  }
  /* 이 앱이 올린 파일 본문 내려받기(읽기). ensureToken() 이후에 호출. */
  async function download(id){ const r = await api("/drive/v3/files/" + encodeURIComponent(id) + "?alt=media"); return r.blob(); }
  window.FL = window.FL || {};
  window.FL.drive = { ensureToken, hasToken: () => !!(tok && Date.now() < exp - 60000), download, upload, preload, parentOf, relocate, trashIfEmpty, nested: true, CLIENT_ID };
  preload().catch(() => {});
})();
