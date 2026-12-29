'use strict';
const C=require('./core.js');let pass=0,fail=0;
function eq(a,b,m){if(JSON.stringify(a)===JSON.stringify(b))pass++;else{fail++;console.log('FAIL',m,'got',JSON.stringify(a),'want',JSON.stringify(b));}}
function ok(v,m){if(v)pass++;else{fail++;console.log('FAIL',m);}}
/* parse */
let r=C.parseRecipients('姓名,课程,奖项\n王小明,Python班,优秀学员\n李小红\tPython班\n张小刚\n\n赵六，数学，三好学生');
eq(r.rows.length,4,'parse count');eq(r.skipped,1,'header skipped');
eq(r.rows[0],{name:'王小明',course:'Python班',award:'优秀学员'},'row0');
eq(r.rows[2],{name:'张小刚',course:'',award:''},'name only');
eq(C.parseRecipients('').rows.length,0,'empty');
eq(C.parseRecipients(Array.from({length:600},(_,i)=>'人'+i).join('\n')).rows.length,500,'cap 500');
ok(C.parseRecipients(Array.from({length:600},(_,i)=>'人'+i).join('\n')).truncated,'truncated flag');
/* numbering */
eq(C.certNumber('CERT-',1,0,4),'CERT-0001','num1');
eq(C.certNumber('CERT-',98,5,4),'CERT-0103','num carry');
eq(C.certNumber('',1,0,1),'1','num bare');
eq(C.certNumber('X',-5,0,99).length,9,'pad clamp');
/* date + fill */
eq(C.dateZh('2026-12-30'),'2026年12月30日','dateZh');
eq(C.dateZh('bad'),'bad','dateZh passthrough');
eq(C.fillTemplate('{name}完成{course}获{award}',{name:'王小明',course:'Python',award:'优秀'}),
 '王小明完成Python获优秀','fill');
ok(C.fillTemplate('{name}{course}',{name:'a'}).includes('＿＿＿'),'fill blank line');
/* width / scale / wrap */
eq(C.textWidth('王小明'),3,'cjk width');ok(C.textWidth('abc')<2,'latin width');
eq(C.nameScale('王小明'),1,'scale short');ok(C.nameScale('阿卜杜拉·买买提江')<0.6,'scale long');
let lines=C.wrapText('兹证明王小明已完成全部课程考核合格特发此证以资鼓励',10);
ok(lines.every(l=>C.textWidth(l)<=10.01),'wrap width');eq(lines.join(''),'兹证明王小明已完成全部课程考核合格特发此证以资鼓励','wrap lossless');
/* validate */
let iss=C.validateBatch([{name:'王小明',course:'',award:''},{name:'王小明',course:'',award:''}],{body:'{name}{course}'});
ok(iss.some(i=>i.type==='dup'),'dup detected');ok(iss.some(i=>i.type==='field'),'missing field');
ok(C.validateBatch([],{body:''}).some(i=>i.type==='none'),'empty batch');
/* csv */
let csv=C.rosterCsv([{name:'=cmd',course:'a"b',award:''}],C.defaultState().settings);
ok(csv.startsWith('\ufeff'),'csv bom');ok(csv.includes("'=cmd"),'csv formula guard');ok(csv.includes('"a""b"'),'csv quote');
ok(csv.includes('CERT-0001'),'csv number');
/* sanitize */
let st=C.sanitizeState({settings:{template:'nope',date:'x',start:-3,pad:99,title:'  奖状  '},
 recipients:[{name:'  王小明 '},{name:''},null]});
eq(st.settings.template,'classic','sanitize template');eq(st.settings.pad,8,'sanitize pad');
eq(st.recipients.length,1,'sanitize recipients');eq(st.settings.title,'奖状','sanitize trim');
eq(C.sanitizeState(null).recipients.length,3,'default sample');
eq(C.safeFileName('a/b:c*d'),'a_b_c_d','safe filename');
/* zip: verify structure + crc */
eq(C.crc32(new TextEncoder().encode('123456789')),0xCBF43926,'crc32 known vector');
let zip=C.zipStore([{name:'王小明.png',data:new TextEncoder().encode('PNGDATA')},
 {name:'b.txt',data:new TextEncoder().encode('hello')}]);
eq([...zip.slice(0,4)],[0x50,0x4b,3,4],'zip local sig');
eq([...zip.slice(zip.length-22,zip.length-18)],[0x50,0x4b,5,6],'zip end sig');
require('fs').writeFileSync('/tmp/certforge-test.zip',zip);
/* fuzz: numbering unique + parse roundtrip */
let seed=42;const rnd=()=>{seed=(seed*1103515245+12345)%2147483648;return seed/2147483648;};
for(let t=0;t<300;t++){
 const n=1+Math.floor(rnd()*80),start=Math.floor(rnd()*9000);
 const nums=new Set(Array.from({length:n},(_,i)=>C.certNumber('N-',start,i,5)));
 if(nums.size!==n){fail++;console.log('FAIL fuzz unique');break;}
 if(t===299)pass++;
 const names=Array.from({length:n},(_,i)=>'学员'+i+',课程'+Math.floor(rnd()*9));
 const parsed=C.parseRecipients(names.join('\n'));
 if(parsed.rows.length!==n){fail++;console.log('FAIL fuzz parse');break;}
 if(t===299)pass++;
}
console.log(`assertions pass=${pass} fail=${fail}`);
process.exit(fail?1:0);
