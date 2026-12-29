'use strict';
/* CertForge core — pure logic, no DOM. Browser: window.CertCore; Node: module.exports */
const TEMPLATES=[
 {id:'classic',name:'经典金边',paper:'#fffdf4',ink:'#2b2118',accent:'#b8862b',accent2:'#8a5a12',border:'double',seal:'#c0392b'},
 {id:'navy',name:'深海蓝',paper:'#f7faff',ink:'#16283f',accent:'#1d4e89',accent2:'#c9a227',border:'band',seal:'#c0392b'},
 {id:'kids',name:'童趣彩虹',paper:'#fffaf0',ink:'#3a2a1a',accent:'#e67e22',accent2:'#27ae60',border:'dots',seal:'#e74c3c'},
 {id:'minimal',name:'极简黑白',paper:'#ffffff',ink:'#111111',accent:'#111111',accent2:'#999999',border:'line',seal:'#c0392b'},
 {id:'emerald',name:'翡翠绿',paper:'#f4fbf7',ink:'#123528',accent:'#0f7a55',accent2:'#c9a227',border:'double',seal:'#c0392b'},
 {id:'rose',name:'玫瑰粉',paper:'#fff7f9',ink:'#40202c',accent:'#c24b74',accent2:'#e0a458',border:'band',seal:'#b03a5b'},
];
const PRESETS=[
 {id:'graduation',name:'结业证书',title:'结业证书',body:'兹证明 {name} 已完成「{course}」全部课程，考核合格，特发此证，以资鼓励。'},
 {id:'honor',name:'荣誉证书',title:'荣誉证书',body:'兹授予 {name}「{award}」荣誉称号，以表彰其突出表现。特发此证，以资鼓励。'},
 {id:'award',name:'奖状',title:'奖 状',body:'{name} 同学在本学期表现优异，荣获「{award}」，特发此状，以资鼓励。'},
 {id:'excellent',name:'优秀学员',title:'优秀学员证书',body:'{name} 在「{course}」学习中态度认真、成绩优异，被评为优秀学员。特发此证，以资鼓励。'},
 {id:'volunteer',name:'志愿者证书',title:'志愿服务证书',body:'感谢 {name} 参与「{course}」志愿服务，累计服务 {award} 小时。特发此证，以资感谢。'},
 {id:'participation',name:'参与证明',title:'参与证明',body:'兹证明 {name} 参加了「{course}」活动并全程参与。特此证明。'},
];
const MAX_RECIPIENTS=500;
function clean(s,max){return String(s==null?'':s).replace(/\s+/g,' ').trim().slice(0,max||200);}
function parseRecipients(text){
 const rows=[];let skipped=0,truncated=false;
 const lines=String(text||'').split(/\r?\n/);
 for(const raw of lines){
  const line=raw.trim(); if(!line)continue;
  const parts=line.split(/\t|,|，|;|；|\|/).map(p=>clean(p,80));
  const name=parts[0]||'';
  if(/^(姓名|名字|name|学员|学生)$/i.test(name)){skipped++;continue;}
  if(!name){skipped++;continue;}
  if(rows.length>=MAX_RECIPIENTS){truncated=true;break;}
  rows.push({name,course:parts[1]||'',award:parts[2]||''});
 }
 return {rows,skipped,truncated};
}
function certNumber(prefix,start,index,pad){
 const n=Math.max(0,Math.floor(Number(start)||1))+index;
 const width=Math.min(8,Math.max(1,Math.floor(Number(pad)||4)));
 return clean(prefix,20)+String(n).padStart(width,'0');
}
function dateZh(iso){
 const m=/^(\d{4})-(\d{2})-(\d{2})$/.exec(String(iso||''));
 if(!m)return clean(iso,20);
 return `${+m[1]}年${+m[2]}月${+m[3]}日`;
}
function fillTemplate(body,ctx){
 return String(body||'')
  .replaceAll('{name}',ctx.name||'＿＿＿')
  .replaceAll('{course}',ctx.course||'＿＿＿')
  .replaceAll('{award}',ctx.award||'＿＿＿')
  .replaceAll('{date}',ctx.date||'')
  .replaceAll('{org}',ctx.org||'');
}
/* Estimate display width: CJK/fullwidth = 1, latin/digit = .55, space=.3 */
function textWidth(s){let w=0;for(const ch of String(s||'')){const c=ch.codePointAt(0);w+=(c>=0x1100&&(c<=0x115f||c>=0x2e80))?1:(ch===' '?0.3:0.55);}return w;}
function nameScale(name){const w=textWidth(name);if(w<=4)return 1;if(w<=6)return .85;if(w<=8)return .72;if(w<=12)return .58;return .45;}
function wrapText(text,maxUnits){
 const out=[];let line='';
 for(const ch of String(text||'')){
  if(ch==='\n'){out.push(line);line='';continue;}
  if(textWidth(line+ch)>maxUnits&&line){out.push(line);line=ch===' '? '':ch;}
  else line+=ch;
 }
 if(line||!out.length)out.push(line);
 return out;
}
function validateBatch(recipients,settings){
 const issues=[];const seen=new Map();
 recipients.forEach((r,i)=>{
  if(!r.name)issues.push({index:i,type:'empty',msg:`第 ${i+1} 行姓名为空`});
  if(textWidth(r.name)>12)issues.push({index:i,type:'long',msg:`「${r.name}」名字较长，字号会自动缩小`});
  const k=r.name; if(k&&seen.has(k))issues.push({index:i,type:'dup',msg:`「${r.name}」与第 ${seen.get(k)+1} 行重名，请确认是否同一人`});
  else if(k)seen.set(k,i);
 });
 if(!recipients.length)issues.push({index:-1,type:'none',msg:'还没有名单，先粘贴姓名或恢复示例'});
 if(settings&&/\{(course|award)\}/.test(settings.body||'')){
  const miss=recipients.filter(r=>!r.course&&!r.award).length;
  if(miss)issues.push({index:-1,type:'field',msg:`有 ${miss} 人没填课程/奖项，正文对应处会显示空白线`});
 }
 return issues;
}
function csvCell(v){let s=String(v==null?'':v);if(/^[=+\-@\t\r]/.test(s))s="'"+s;return '"'+s.replaceAll('"','""')+'"';}
function rosterCsv(recipients,settings){
 const head=['编号','姓名','课程/项目','奖项/备注','证书标题','颁发单位','日期'];
 const lines=[head.map(csvCell).join(',')];
 recipients.forEach((r,i)=>lines.push([
  certNumber(settings.prefix,settings.start,i,settings.pad),r.name,r.course,r.award,
  settings.title,settings.org,dateZh(settings.date)].map(csvCell).join(',')));
 return '\ufeff'+lines.join('\r\n');
}
function safeFileName(s){return (clean(s,60).replace(/[\\/:*?"<>|]/g,'_')||'certificate');}
function sanitizeState(raw){
 const d=defaultState(); if(!raw||typeof raw!=='object')return d;
 const s=Object.assign({},d,raw.settings&&typeof raw.settings==='object'?raw.settings:{});
 for(const k of ['title','body','org','signer','prefix','sealText'])s[k]=clean(s[k],k==='body'?400:60);
 if(!TEMPLATES.some(t=>t.id===s.template))s.template='classic';
 if(!/^\d{4}-\d{2}-\d{2}$/.test(s.date||''))s.date=d.settings.date;
 s.start=Math.min(999999,Math.max(0,Math.floor(Number(s.start)||1)));
 s.pad=Math.min(8,Math.max(1,Math.floor(Number(s.pad)||4)));
 s.showSeal=!!s.showSeal;s.showNumber=s.showNumber!==false;
 const recips=Array.isArray(raw.recipients)?raw.recipients.slice(0,MAX_RECIPIENTS)
  .map(r=>({name:clean(r&&r.name,80),course:clean(r&&r.course,80),award:clean(r&&r.award,80)}))
  .filter(r=>r.name):d.recipients;
 return {settings:s,recipients:recips};
}
function defaultState(){
 const today=new Date();const iso=today.toISOString().slice(0,10);
 return {settings:{template:'classic',preset:'graduation',title:'结业证书',
  body:PRESETS[0].body,org:'星火培训中心（示例）',signer:'校长 李明（示例）',date:iso,
  prefix:'CERT-',start:1,pad:4,sealText:'星火培训中心',showSeal:true,showNumber:true},
  recipients:[{name:'王小明',course:'Python 入门班',award:'优秀学员'},
   {name:'李小红',course:'Python 入门班',award:''},
   {name:'张小刚',course:'Python 入门班',award:''}]};
}
/* ---- ZIP (store, no compression) ---- */
const CRC_TABLE=(()=>{const t=new Int32Array(256);for(let n=0;n<256;n++){let c=n;for(let k=0;k<8;k++)c=c&1?0xEDB88320^(c>>>1):c>>>1;t[n]=c;}return t;})();
function crc32(bytes){let c=-1;for(let i=0;i<bytes.length;i++)c=(c>>>8)^CRC_TABLE[(c^bytes[i])&255];return (c^-1)>>>0;}
function zipStore(files){ /* files: [{name, data:Uint8Array}] */
 const enc=new TextEncoder();const chunks=[];const central=[];let offset=0;
 const u16=v=>[v&255,(v>>>8)&255],u32=v=>[v&255,(v>>>8)&255,(v>>>16)&255,(v>>>24)&255];
 for(const f of files){
  const name=enc.encode(f.name),data=f.data,crc=crc32(data);
  const local=new Uint8Array([0x50,0x4b,3,4,...u16(20),...u16(0x0800),...u16(0),...u16(0),...u16(0x21),
   ...u32(crc),...u32(data.length),...u32(data.length),...u16(name.length),...u16(0),...name]);
  chunks.push(local,data);
  central.push(new Uint8Array([0x50,0x4b,1,2,...u16(20),...u16(20),...u16(0x0800),...u16(0),...u16(0),...u16(0x21),
   ...u32(crc),...u32(data.length),...u32(data.length),...u16(name.length),...u16(0),...u16(0),...u16(0),...u16(0),
   ...u32(0),...u32(offset),...name]));
  offset+=local.length+data.length;
 }
 const cdSize=central.reduce((a,c)=>a+c.length,0);
 const end=new Uint8Array([0x50,0x4b,5,6,...u16(0),...u16(0),...u16(files.length),...u16(files.length),
  ...u32(cdSize),...u32(offset),...u16(0)]);
 const total=offset+cdSize+end.length;const out=new Uint8Array(total);let p=0;
 for(const c of [...chunks,...central,end]){out.set(c,p);p+=c.length;}
 return out;
}
const api={TEMPLATES,PRESETS,MAX_RECIPIENTS,clean,parseRecipients,certNumber,dateZh,fillTemplate,
 textWidth,nameScale,wrapText,validateBatch,rosterCsv,safeFileName,sanitizeState,defaultState,crc32,zipStore};
if(typeof module!=='undefined'&&module.exports)module.exports=api;
if(typeof window!=='undefined')window.CertCore=api;
