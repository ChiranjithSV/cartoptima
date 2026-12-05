var CartOptima=(function(){
const ALIASES={dolo:"paracetamol",crocin:"paracetamol",calpol:"paracetamol",brufen:"ibuprofen"};
const FORMS={tablet:"tablet",tablets:"tablet",tab:"tablet",caplet:"tablet",caplets:"tablet",capsule:"capsule",capsules:"capsule",syrup:"syrup",suspension:"syrup",gel:"gel",cream:"cream",injection:"injection",drops:"drops"};
const norm=s=>String(s||"").toLowerCase().replace(/[^a-z0-9.+µ]+/g," ").replace(/\s+/g," ").trim();
function parseStrength(t){const out=[],re=/(\d+(?:\.\d+)?)\s*(mg|mcg|µg|g)\b/gi;let m;
 while((m=re.exec(String(t||"")))){let v=parseFloat(m[1]),u=m[2].toLowerCase();
  if(u==="g"){v*=1000;u="mg"}if(u==="µg")u="mcg";out.push(+v.toFixed(3)+" "+u)}
 return [...new Set(out)].sort()}
function parseForm(t){for(const w of norm(t).split(" "))if(FORMS[w])return FORMS[w];return null}
function parseRelease(t){const n=norm(t);
 if(/\b(sr|xr|er|cr|xl|sustained|extended|prolonged|modified|controlled|retard)\b/.test(n))return"extended";
 if(/\bimmediate release\b|\bir\b/.test(n))return"immediate";return null}
function parsePack(t,form){const s=String(t||"");let m;
 if((m=/(?:strip|pack|bottle|box|packet|vial|tube)\s+of\s+(\d+)\s*(tablets?|capsules?)?/i.exec(s)))return{qty:+m[1],unit:m[2]?FORMS[m[2].toLowerCase()]:form};
 if((m=/(\d+)\s*(?:'s|’s)(?![a-z])/i.exec(s)))return{qty:+m[1],unit:form};
 if((m=/(?:^|\s-\s)(\d+)\s*(tablets?|capsules?)\s*$/i.exec(s)))return{qty:+m[1],unit:FORMS[m[2].toLowerCase()]};
 if((m=/(\d+)\s*(tablets?|capsules?)\s+(?:in|per)\b/i.exec(s)))return{qty:+m[1],unit:FORMS[m[2].toLowerCase()]};
 if((m=/(?<![\/\d.])(\d+(?:\.\d+)?)\s*ml\b/i.exec(s)))return{qty:+m[1],unit:"ml"};
 return{qty:null,unit:null}}
function parseIngredient(t){
 const m=/(?:salt composition|composition|active ingredients?|ingredients?)\s*[:\-]?\s*([A-Za-z][^\n]{2,120})/i.exec(t||"");if(!m)return null;
 const value=m[1].replace(/\([^)]*\)/g,"").split(/[,+&]|\band\b/i).map(s=>norm(s).replace(/\b(ip|bp|usp)\b/g,"").trim()).filter(Boolean).sort().join(" + ");
 return value?{value,line:m[1]}:null}
function buildSource(title,price,text){
 const ing=parseIngredient(text),line=ing?ing.line:"";let ingredient=ing?ing.value:null,ingSrc=ing?"page":null;
 if(!ingredient)for(const w of norm(title).split(" "))if(ALIASES[w]){ingredient=ALIASES[w];ingSrc="alias";break}
 const form=parseForm(title)||parseForm(line),pack=parsePack(title,form);
 return{title,price,currency:"INR",ingredient,ingSrc,strength:parseStrength(title+" "+line),form,
  release:parseRelease(title+" "+line),qty:pack.qty,unit:pack.unit}}
const unitPrice=(p,q)=>p>0&&q>0?p/q:null;
function compat(s,c){const rev=[];
 if(!s.ingredient)return{status:"review",reasons:["ingredient not found on page"]};
 if(s.ingredient!==c.generic_name)return{status:"rejected",reasons:["different ingredient"]};
 if(s.ingSrc==="alias")rev.push("ingredient inferred from brand name");
 if(!s.strength.length)rev.push("strength not found");
 else if(s.strength.join("|")!==c.strength.join("|"))return{status:"rejected",reasons:["different strength"]};
 if(!s.form)rev.push("dosage form not found");
 else if(s.form!==c.dosage_form)return{status:"rejected",reasons:["different dosage form"]};
 if(s.release&&c.release_type&&s.release!==c.release_type)return{status:"rejected",reasons:["different release type"]};
 if(!s.release)rev.push("release type not stated on page");
 if(!(s.qty&&s.unit))rev.push("pack size not found");
 else if(s.unit!==c.unit_type)rev.push("pack units differ");
 return rev.length?{status:"review",reasons:rev}:{status:"match",reasons:[]}}
function compare(s,c){if(s.currency!==c.currency)return null;
 const a=unitPrice(s.price,s.qty),b=unitPrice(c.price,c.pack_quantity);if(!a||!b||b>=a)return null;
 return{srcUnit:+a.toFixed(2),candUnit:+b.toFixed(2),saveUnit:+(a-b).toFixed(2),savePack:+((a-b)*s.qty).toFixed(2),pct:+(((a-b)/a)*100).toFixed(1)}}
function search(s,catalog){const items=[];
 for(const c of catalog){if(s.ingredient&&c.generic_name!==s.ingredient)continue;
  const r=compat(s,c);items.push({c,status:r.status,reasons:r.reasons,cmp:r.status==="match"?compare(s,c):null})}
 return{items,matches:items.filter(i=>i.cmp).sort((x,y)=>y.cmp.pct-x.cmp.pct),
  review:items.filter(i=>i.status==="review"),rejected:items.filter(i=>i.status==="rejected").length}}
const api={norm,parseStrength,parseForm,parseRelease,parsePack,parseIngredient,buildSource,unitPrice,compat,compare,search};
if(typeof module!=="undefined")module.exports=api;
return api})();
