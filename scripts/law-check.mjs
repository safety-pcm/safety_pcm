// 법제처 국가법령정보 OPEN API 로 감시 대상 법령의 최신(현행) 공포·시행 정보를 읽어 data/law-latest.json 에 저장합니다.
// 인증키(OC)는 저장소 Secret LAW_OC 로만 받습니다(파일에 쓰지 않음).
import { writeFileSync, mkdirSync } from "node:fs";
const OC = process.env.LAW_OC;
if(!OC){ console.error("LAW_OC 가 설정되지 않았습니다."); process.exit(1); }
const WATCH = [
  { t: "law", name: "산업안전보건법" }, { t: "law", name: "산업안전보건법 시행령" }, { t: "law", name: "산업안전보건법 시행규칙" },
  { t: "law", name: "산업안전보건기준에 관한 규칙" },
  { t: "law", name: "중대재해 처벌 등에 관한 법률" }, { t: "law", name: "중대재해 처벌 등에 관한 법률 시행령" },
  { t: "admrul", name: "사업장 위험성평가에 관한 지침" }, { t: "admrul", name: "건설업 산업안전보건관리비 계상 및 사용기준" }
];
const items = [], errors = [];
for(const w of WATCH){
  try{
    const u = `https://www.law.go.kr/DRF/lawSearch.do?OC=${encodeURIComponent(OC)}&target=${w.t}&type=JSON&display=50&query=${encodeURIComponent(w.name)}`;
    const r = await fetch(u); const j = JSON.parse(await r.text());
    if(w.t === "law"){
      const arr = [].concat((j.LawSearch || {}).law || []).filter(x => x["법령명한글"] === w.name);
      if(!arr.length) throw new Error("검색 결과 없음");
      arr.forEach(x => items.push({ name: x["법령명한글"], target: "law", kind: x["법령구분명"], promDate: x["공포일자"], effDate: x["시행일자"], no: x["공포번호"], type: x["제개정구분명"], status: x["현행연혁코드"], link: `https://www.law.go.kr/법령/${encodeURIComponent(w.name)}` }));
    }else{
      const arr = [].concat((j.AdmRulSearch || {}).admrul || []).filter(x => x["행정규칙명"] === w.name && /고용노동부/.test(x["소관부처명"] || ""));
      if(!arr.length) throw new Error("검색 결과 없음");
      arr.forEach(x => items.push({ name: x["행정규칙명"], target: "admrul", kind: x["행정규칙종류"], promDate: x["발령일자"], effDate: x["시행일자"], no: x["발령번호"], type: x["제개정구분명"], status: x["현행연혁구분"], link: `https://www.law.go.kr/행정규칙/${encodeURIComponent(w.name)}` }));
    }
  }catch(e){ errors.push(`${w.name}: ${e.message}`); }
}
mkdirSync("data", { recursive: true });
writeFileSync("data/law-latest.json", JSON.stringify({ checkedAt: new Date().toISOString(), items, errors }, null, 1) + "\n");
console.log(`법령 ${items.length}건 저장, 오류 ${errors.length}건`); errors.forEach(e => console.log(" - " + e));
if(!items.length) process.exit(1);
