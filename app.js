'use strict';
const C=window.CertCore,$=id=>document.getElementById(id);
const KEY='certforge-v1';let state,current=0;
try{state=C.sanitizeState(JSON.parse(localStorage.getItem(KEY)||'null'));}catch(e){state=C.defaultState();}
function save(){try{localStorage.setItem(KEY,JSON.stringify(state));}catch(e){}}
let toastT;function toast(m){const t=$('toast');t.textContent=m;t.classList.add('show');clearTimeout(toastT);toastT=setTimeout(()=>t.classList.remove('show'),2600);}
function esc(s){return String(s==null?'':s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));}
function tpl(){return C.TEMPLATES.find(t=>t.id===state.settings.template)||C.TEMPLATES[0];}
function ctxOf(r,i){const s=state.settings;return{name:r.name,course:r.course,award:r.award,date:C.dateZh(s.date),org:s.org,
 no:C.certNumber(s.prefix,s.start,i,s.pad)};}
function certHTML(r,i){
 const s=state.settings,t=tpl(),x=ctxOf(r,i);
 return `<div class="cert" data-border="${t.border}" style="background:${t.paper};color:${t.ink};--c-paper:${t.paper};--c-accent:${t.accent};--c-accent2:${t.accent2};--c-seal:${t.seal};--name-scale:${C.nameScale(r.name)}">
 <div class="frame"></div>${s.showNumber?`<div class="no">编号 ${esc(x.no)}</div>`:''}
 <svg class="medal" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="9" r="6"/><path d="m8.5 14-2 7 5.5-3 5.5 3-2-7"/><path d="m9.5 9 2 2 3.5-4"/></svg>
 <div class="title">${esc(s.title)}</div><div class="rule"></div>
 <div class="name">${esc(r.name)}</div>
 <div class="body">${esc(C.fillTemplate(s.body,x))}</div>
 ${s.showSeal?`<div class="seal"><span>${esc(s.sealText||s.org)}</span></div>`:''}
 <div class="foot"><span>${esc(s.org)}</span><span>${esc(s.signer)}<br>${esc(C.dateZh(s.date))}</span></div></div>`;
}
function render(){
 const n=state.recipients.length;current=Math.min(Math.max(0,current),Math.max(0,n-1));
 $('certWrap').innerHTML=n?certHTML(state.recipients[current],current)
  :'<p class="muted">名单为空——在下面粘贴姓名后点「解析名单」，或恢复示例。</p>';
 $('pagerInfo').textContent=n?`第 ${current+1} / ${n} 张 · ${ctxOf(state.recipients[current],current).no}`:'';
 $('prevBtn').disabled=current<=0;$('nextBtn').disabled=current>=n-1;
 $('pngBtn').disabled=!n;$('zipBtn').disabled=!n;$('printBtn').disabled=!n;$('csvBtn').disabled=!n;
 $('roster').innerHTML=state.recipients.map((r,i)=>
  `<button data-i="${i}" class="${i===current?'on':''}"><span class="no">${esc(ctxOf(r,i).no)}</span>${esc(r.name)}</button>`).join('');
 $('roster').querySelectorAll('button').forEach(b=>b.onclick=()=>{current=+b.dataset.i;render();});
 const issues=C.validateBatch(state.recipients,state.settings);
 $('issues').innerHTML=issues.slice(0,6).map(x=>`<div>${esc(x.msg)}</div>`).join('')
  +(issues.length>6?`<div>还有 ${issues.length-6} 条提醒（多为重名），请核对名单。</div>`:'');
 $('exportHint').textContent=n?`当前 ${n} 张，编号 ${ctxOf(state.recipients[0],0).no} … ${ctxOf(state.recipients[n-1],n-1).no}。`:'';
}
function syncForm(){
 const s=state.settings;
 $('preset').innerHTML=C.PRESETS.map(p=>`<option value="${p.id}">${p.name}</option>`).join('');
 $('template').innerHTML=C.TEMPLATES.map(t=>`<option value="${t.id}">${t.name}</option>`).join('');
 $('preset').value=s.preset||'graduation';$('template').value=s.template;
 for(const k of['title','org','signer','date','prefix','start','pad','sealText','body'])$(k).value=s[k];
 $('showSeal').checked=s.showSeal;$('showNumber').checked=s.showNumber;
 $('namesText').value=state.recipients.map(r=>[r.name,r.course,r.award].filter(Boolean).join(',')).join('\n');
}
function readForm(){
 const s=state.settings;
 s.template=$('template').value;
 for(const k of['title','org','signer','date','prefix','sealText','body'])s[k]=$(k).value.trim();
 s.start=Math.max(0,Math.floor(Number($('start').value)||1));
 s.pad=Math.min(8,Math.max(1,Math.floor(Number($('pad').value)||4)));
 s.showSeal=$('showSeal').checked;s.showNumber=$('showNumber').checked;
 save();render();
}
['template','title','org','signer','date','prefix','start','pad','sealText','body','showSeal','showNumber']
 .forEach(id=>$(id).addEventListener('input',readForm));
$('preset').addEventListener('change',()=>{
 const p=C.PRESETS.find(x=>x.id===$('preset').value);if(!p)return;
 state.settings.preset=p.id;state.settings.title=p.title;state.settings.body=p.body;
 syncForm();save();render();toast('已套用「'+p.name+'」，正文可再改');
});
$('parseBtn').onclick=()=>{
 const r=C.parseRecipients($('namesText').value);
 if(!r.rows.length){$('parseMsg').textContent='没解析到姓名：每行写一个姓名即可。';return;}
 state.recipients=r.rows;current=0;save();render();
 $('parseMsg').textContent=`已导入 ${r.rows.length} 人`+(r.skipped?`，跳过 ${r.skipped} 行（表头/空行）`:'')
  +(r.truncated?`，超过 ${C.MAX_RECIPIENTS} 人已截断`:'');
 toast(`名单已更新：${r.rows.length} 张证书`);
};
$('demoBtn').onclick=()=>{state=C.defaultState();current=0;syncForm();save();render();toast('已恢复虚构示例');};
$('prevBtn').onclick=()=>{current--;render();};$('nextBtn').onclick=()=>{current++;render();};
$('copyNameBtn').onclick=async()=>{const r=state.recipients[current];if(!r)return;
 try{await navigator.clipboard.writeText(r.name);toast('已复制：'+r.name);}catch(e){toast('复制失败，请长按选中');}};
/* ---- canvas export ---- */
function drawCert(r,i){
 const s=state.settings,t=tpl(),x=ctxOf(r,i);
 const W=1754,H=1240,cv=document.createElement('canvas');cv.width=W;cv.height=H;
 const g=cv.getContext('2d');g.fillStyle=t.paper;g.fillRect(0,0,W,H);
 g.strokeStyle=t.accent;g.lineWidth=t.border==='line'?3:8;g.strokeRect(48,48,W-96,H-96);
 if(t.border==='double'||t.border==='band'){g.lineWidth=2.5;g.strokeStyle=t.accent2;g.strokeRect(72,72,W-144,H-144);}
 if(t.border==='dots'){g.fillStyle=t.accent;for(let px=70;px<W-60;px+=46){g.beginPath();g.arc(px,58,7,0,7);g.fill();g.beginPath();g.arc(px,H-58,7,0,7);g.fill();}}
 g.fillStyle=t.ink;g.textAlign='center';
 g.strokeStyle=t.accent;g.lineWidth=5;g.beginPath();g.arc(W/2,168,52,0,7);g.stroke();
 g.fillStyle=t.accent;g.font='64px serif';g.fillText('★',W/2,192);
 g.fillStyle=t.ink;g.font='700 112px "Songti SC","SimSun",serif';
 g.fillText(s.title.split('').join('  '),W/2,360);
 const grad=g.createLinearGradient(W/2-300,0,W/2+300,0);
 grad.addColorStop(0,'rgba(0,0,0,0)');grad.addColorStop(.5,t.accent2);grad.addColorStop(1,'rgba(0,0,0,0)');
 g.fillStyle=grad;g.fillRect(W/2-300,398,600,7);
 g.fillStyle=t.ink;g.font=`700 ${Math.round(118*C.nameScale(r.name))}px "Songti SC","SimSun",serif`;
 g.fillText(r.name.split('').join(' '),W/2,560);
 g.font='50px "Songti SC","SimSun",serif';g.textAlign='left';
 const lines=C.wrapText('　　'+C.fillTemplate(s.body,x),24);
 lines.slice(0,4).forEach((ln,k)=>g.fillText(ln,190,680+k*88));
 g.font='46px "Songti SC","SimSun",serif';
 g.fillText(s.org,150,H-120);g.textAlign='right';
 g.fillText(s.signer,W-150,H-175);g.fillText(C.dateZh(s.date),W-150,H-105);
 if(s.showNumber){g.textAlign='left';g.font='34px system-ui,sans-serif';g.globalAlpha=.65;
  g.fillText('编号 '+x.no,110,118);g.globalAlpha=1;}
 if(s.showSeal){const cx=W-360,cy=H-255;g.strokeStyle=t.seal;g.fillStyle=t.seal;g.globalAlpha=.88;
  g.lineWidth=7;g.beginPath();g.arc(cx,cy,128,0,7);g.stroke();
  g.textAlign='center';g.font='58px serif';g.fillText('★',cx,cy-18);
  g.font='700 40px "Songti SC","SimSun",serif';
  C.wrapText(s.sealText||s.org,6).slice(0,2).forEach((ln,k)=>g.fillText(ln,cx,cy+52+k*48));
  g.globalAlpha=1;}
 return cv;
}
function download(blob,name){const a=document.createElement('a');a.href=URL.createObjectURL(blob);a.download=name;
 document.body.appendChild(a);a.click();setTimeout(()=>{URL.revokeObjectURL(a.href);a.remove();},800);}
const pngBytes=cv=>new Promise(res=>cv.toBlob(async b=>res(new Uint8Array(await b.arrayBuffer())),'image/png'));
$('pngBtn').onclick=async()=>{const r=state.recipients[current];if(!r)return;
 download(new Blob([await pngBytes(drawCert(r,current))],{type:'image/png'}),
  C.safeFileName(ctxOf(r,current).no+'-'+r.name)+'.png');toast('PNG 已生成');};
$('zipBtn').onclick=async()=>{
 const n=state.recipients.length;if(!n)return;
 if(n>200&&!confirm(`共 ${n} 张 PNG，打包可能较慢，继续吗？`))return;
 $('zipBtn').disabled=true;$('zipBtn').textContent='打包中…';
 try{const files=[];
  for(let i=0;i<n;i++){const r=state.recipients[i];
   files.push({name:C.safeFileName(ctxOf(r,i).no+'-'+r.name)+'.png',data:await pngBytes(drawCert(r,i))});}
  download(new Blob([C.zipStore(files)],{type:'application/zip'}),'certforge-'+n+'张.zip');
  toast(`已打包 ${n} 张 PNG`);
 }catch(e){toast('打包失败：'+e.message);}
 $('zipBtn').disabled=false;$('zipBtn').textContent='全部 PNG 打包 ZIP';render();
};
$('printBtn').onclick=()=>{
 $('printArea').innerHTML=state.recipients.map((r,i)=>certHTML(r,i)).join('');
 toast('打印对话框选 A4 / 横向 / 无边距');setTimeout(()=>window.print(),350);
};
$('csvBtn').onclick=()=>{download(new Blob([C.rosterCsv(state.recipients,state.settings)],{type:'text/csv;charset=utf-8'}),
 '发证名单.csv');toast('发证名单 CSV 已导出');};
$('jsonBtn').onclick=()=>{download(new Blob([JSON.stringify(state,null,2)],{type:'application/json'}),
 'certforge-backup.json');toast('备份 JSON 已导出');};
$('jsonFile').addEventListener('change',async e=>{
 const f=e.target.files[0];if(!f)return;
 try{state=C.sanitizeState(JSON.parse(await f.text()));current=0;syncForm();save();render();toast('备份已导入');}
 catch(err){toast('导入失败：不是有效的备份 JSON');}
 e.target.value='';
});
/* theme: light default, dark follows system, button toggles */
function applyTheme(m){document.documentElement.dataset.theme=m;try{localStorage.setItem('certforge-theme',m);}catch(e){}}
applyTheme(localStorage.getItem('certforge-theme')
 ||(matchMedia('(prefers-color-scheme: dark)').matches?'dark':'light'));
$('themeBtn').onclick=()=>applyTheme(document.documentElement.dataset.theme==='dark'?'light':'dark');
syncForm();render();
if('serviceWorker'in navigator&&location.protocol.startsWith('http'))navigator.serviceWorker.register('sw.js').catch(()=>{});
