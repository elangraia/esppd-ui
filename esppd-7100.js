

'use strict';
const $=id=>document.getElementById(id),esc=v=>String(v??'').replace(/[&<>"']/g,x=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[x]));
const unmoney=v=>{const a=String(v??'').trim().replace(/^Rp\s*/i,'');return /^\d{1,3}(?:\.\d{3})+$/.test(a)?a.replace(/\./g,''):a;};
const n=x=>Number(unmoney(x))||0,rp=x=>'Rp '+n(x).toLocaleString('id-ID',{maximumFractionDigits:0});
const roleNames={SUPER_ADMIN:'Super Admin / Pengelola Utama',ADMIN:'Administrator Dinas',HEAD:'Pimpinan Dinas',APPROVER:'Kepala Bidang / Kabid',FINANCE:'Keuangan / Bendahara',OPERATOR:'Staf / Operator',PEGAWAI:'Pegawai / Pelaksana',VIEWER:'Auditor / Baca saja'};
const moneyKeys=new Set(['rate','pp','daily','hotelMax','transport','hotel','fuel','toll','other','actualDaily','actualFuel','actualToll','actualOther','actualHotel','paid','meeting','representation','taxi','rental','hotelRate','hotelAmount','outPrice','inPrice']);
function moneyInput(name,value,disabled=false,required=true){
 return '<input class="moneyInput rupiah-input" data-money="1" type="text" inputmode="numeric" autocomplete="off" name="'+esc(name)+'" value="'+esc(value===''?'':rp(value))+'" '+(disabled?'disabled ':'')+(required?'required ':'')+' aria-label="Nominal rupiah" placeholder="Rp 0">';
}
function validateMoney(el,format=true){
 const raw=String(el.value??'').trim().replace(/^Rp\s*/i,'');const clean=raw.replace(/\./g,'');
 const valid=raw===''||(/^\d[\d.]*$/.test(raw)&&/^\d+$/.test(clean)&&Number(clean)<=1e12);
 if(el.setCustomValidity)el.setCustomValidity(valid?'':'Masukkan nominal rupiah bulat, maksimal Rp 1.000.000.000.000.');
 if(valid&&format&&raw!=='')el.value=rp(Number(clean));
 return valid;
}
const mo=['Januari','Februari','Maret','April','Mei','Juni','Juli','Agustus','September','Oktober','November','Desember'];
const statusLabel={DRAFT:'Draft',SUBMITTED:'Menunggu persetujuan',APPROVED:'Disetujui',SPJ:'Verifikasi SPJ',FINISHED:'Selesai',CANCELLED:'Dibatalkan'};
const S={data:null,page:'dashboard',month:new Date().getMonth()+1,unit:'',query:'',status:'',master:'employees',detail:null,tab:'info',bpk:null,from:'',to:'',agendaMonth:0,agendaDate:'',listPage:1,pageSize:10,masterQuery:'',referenceTab:'hotelRefs',referenceQuery:'',riilMode:'PENERIMAAN_RIIL',trash:[]};
let inFlight=0,noticeActive=null;const noticeQueue=[];
function busy(on){inFlight=Math.max(0,inFlight+(on?1:-1));$('busy').classList.toggle('show',inFlight>0);$('shell').setAttribute?.('aria-busy',String(inFlight>0));$('initial').setAttribute?.('aria-busy',String(inFlight>0));}
function showNotice(msg,options={}){
 return new Promise(resolve=>{noticeQueue.push({msg:String(msg??''),options,resolve});pumpNotice();});
}
function pumpNotice(){
 if(noticeActive||!noticeQueue.length)return;
 const item=noticeQueue.shift(),o=item.options,d=$('noticeDialog');noticeActive=item;
 d.dataset?d.dataset.kind=o.kind||'info':null;
 $('noticeTitle').textContent=o.title||(o.kind==='error'?'Periksa kembali':o.kind==='success'?'Berhasil':o.kind==='confirm'?'Konfirmasi tindakan':'Informasi');
 $('noticeIcon').textContent=o.kind==='error'?'!':o.kind==='success'?'✓':o.kind==='confirm'?'?':'i';
 $('noticeText').textContent=item.msg;$('noticeAccept').textContent=o.accept||'OK / Mengerti';
 $('noticeCancel').hidden=!o.cancel;$('noticeCancel').textContent=o.cancel||'Batal';
 $('noticeReasonWrap').hidden=!o.reason;$('noticeReason').value='';$('noticeValidation').textContent='';
 if(!d.open)d.showModal();
 if(o.reason)$('noticeReason').focus?.();else (o.cancel?$('noticeCancel'):$('noticeAccept')).focus?.();
}
function settleNotice(ok){
 if(!noticeActive)return;
 const item=noticeActive,o=item.options;
 const reason=String($('noticeReason').value||'').trim();
 if(ok&&o.reason&&!reason){$('noticeValidation').textContent='Alasan wajib diisi.';$('noticeReason').focus?.();return;}
 noticeActive=null;if($('noticeDialog').open)$('noticeDialog').close();
 item.resolve(ok?{ok:true,reason}:null);pumpNotice();
}
$('noticeAccept').addEventListener('click',()=>settleNotice(true));
$('noticeCancel').addEventListener('click',()=>settleNotice(false));
$('noticeDialog').addEventListener('cancel',e=>{e.preventDefault();settleNotice(!noticeActive?.options.cancel);});
function toast(msg,bad=false){void showNotice(msg,{kind:bad?'error':/tersimpan|disimpan|diperbarui|diarsipkan|status diperbarui/i.test(msg)?'success':'info'});}
async function confirmBox(msg,opts={}){return showNotice(msg,{kind:'confirm',cancel:'Batal',accept:'Setujui / Lanjutkan',...opts});}
function call(action,p={}){
  const begin=Date.now(),timing=()=>console.info('[E-SPPD]',action,Date.now()-begin,'ms');const epoch=v6Epoch;busy(true);return new Promise((resolve,reject)=>google.script.run.withSuccessHandler(r=>{timing();busy(false);if(epoch!==v6Epoch){reject(new Error('Sesi telah berubah.'));return;}resolve(r);}).withFailureHandler(e=>{timing();busy(false);const msg=e.message||String(e);if(epoch===v6Epoch&&msg.includes('SESI_LOGIN:'))v6ShowLogin(msg.replace(/^.*SESI_LOGIN:\s*/,''));const err=new Error(msg);if(/Identitas penandatangan belum lengkap/.test(msg)&&p.id){const trip=S.data?.trips?.find(t=>t.id===p.id)||(S.detail?.trip.id===p.id?S.detail.trip:null);if(trip)err.officerUnit=trip.unit;}reject(err);}).api(action,{...p,_session:v6Token}));
}
async function act(fn){try{await fn();}catch(e){await v65HandleError(e);}}
function role(...rs){const r=S.data?.user?.role;return rs.includes(r)||(r==='SUPER_ADMIN'&&rs.includes('ADMIN'));}
function superRole(){return S.data?.user?.role==='SUPER_ADMIN';}
function correctionButton(t){return superRole()?btn('Koreksi','openCorrection',{id:t.id},'sm'):'';}
function unitKey(v){return String(v??'').trim().replace(/\s+/g,' ').toLowerCase();}
function sameUnit(a,b){const x=unitKey(a),y=unitKey(b);return !!x&&x===y;}
function employeeActive(e){return ['YES','AKTIF','TRUE','YA','1'].includes(String(e.active??'').trim().toUpperCase());}
function participantDirectory(){return Array.isArray(S.data.participantDirectory)?S.data.participantDirectory:[];}
function eligibleEmployees(activityId){
 const a=S.data.master.activities.find(x=>x.id===activityId);
 return a?participantDirectory().filter(e=>e.id&&employeeActive(e)):[]; 
}
function participantName(p){return '<strong>'+esc(p.name)+'</strong><span class="muted">'+esc(p.employeeUnit||'Unit asal belum tercatat')+'</span>';}
function directoryUnits(){const m=new Map();participantDirectory().forEach(e=>{if(unitKey(e.unit)&&!m.has(unitKey(e.unit)))m.set(unitKey(e.unit),e.unit);});return Array.from(m.values()).sort((a,b)=>a.localeCompare(b,'id'));}
function scheduleRoster(ts,ps){const ids=new Set(ts.map(t=>t.id));const roster=new Map(S.data.master.employees.filter(e=>(!S.unit||sameUnit(e.unit,S.unit))&&employeeActive(e)).map(e=>[e.id,e]));
 ps.filter(p=>ids.has(p.tripId)).forEach(p=>{if(!roster.has(p.employeeId))roster.set(p.employeeId,{id:p.employeeId,name:p.name,unit:p.employeeUnit||'Unit asal belum tercatat',active:'YES'});});
 return Array.from(roster.values()).sort((a,b)=>String(a.unit).localeCompare(String(b.unit),'id')||a.name.localeCompare(b.name,'id'));}
function badge(s){return '<span class="badge b-'+esc(s)+'">'+esc(statusLabel[s]||s||'-')+'</span>';}
function btn(txt,a,extra={},cls=''){return '<button type="button" class="btn '+cls+'" data-act="'+esc(a)+'" '+Object.entries(extra).map(([k,v])=>'data-'+k+'="'+esc(v)+'"').join(' ')+'>'+esc(txt)+'</button>';}
function field(name,label,value='',type='text',opts={}){
  const attr=(opts.required?' required':'')+(opts.disabled?' disabled':'')+(opts.min!==undefined?' min="'+esc(opts.min)+'"':'')+(opts.max!==undefined?' max="'+esc(opts.max)+'"':'')+(type==='number'?' step="1"':'');
  let html;
  if(type==='select'){html='<select name="'+esc(name)+'"'+attr+'>'+opts.options.map(o=>'<option value="'+esc(o[0])+'" '+(String(value)===String(o[0])?'selected':'')+'>'+esc(o[1])+'</option>').join('')+'</select>';}
  else if(type==='textarea')html='<textarea name="'+esc(name)+'"'+attr+'>'+esc(value)+'</textarea>';
  else if(type==='number'&&moneyKeys.has(name))html=moneyInput(name,value,opts.disabled,opts.required);
  else html='<input name="'+esc(name)+'" type="'+type+'" value="'+esc(value)+'"'+attr+'>';
  return '<div class="field '+(opts.wide?'wide':'')+'"><label>'+esc(label)+'</label>'+html+'</div>';
}
function formData(f){const data=Object.fromEntries(new FormData(f).entries());if(f.querySelectorAll)f.querySelectorAll('[data-money]').forEach(el=>{if(el.disabled)return;if(!validateMoney(el,false))throw Error('Nominal rupiah tidak valid.');data[el.name]=unmoney(el.value);});return data;}
function table(headers,rows){return '<div class="tablewrap"><table><thead><tr>'+headers.map(h=>'<th>'+esc(h)+'</th>').join('')+'</tr></thead><tbody>'+ (rows.length?rows.map(r=>'<tr>'+r.map(c=>'<td>'+c+'</td>').join('')+'</tr>').join(''):'<tr><td colspan="'+headers.length+'" class="empty">Belum ada data</td></tr>')+'</tbody></table></div>';}
function panel(title,content){return '<section class="panel"><h3>'+esc(title)+'</h3>'+content+'</section>';}
function heading(t,d,actions=''){return '<div class="heading"><div><h1>'+esc(t)+'</h1><p>'+esc(d)+'</p></div><div class="toolbar">'+actions+'</div></div>';}
function selectHtml(id,choices,v){return '<select id="'+id+'">'+choices.map(([a,b])=>'<option value="'+esc(a)+'" '+(String(a)===String(v)?'selected':'')+'>'+esc(b)+'</option>').join('')+'</select>';}
function metric(l,v,sub=''){return '<div class="metric"><small>'+esc(l)+'</small><div class="num">'+esc(v)+'</div><small>'+esc(sub)+'</small></div>';}
function costs(p,actual=false){const k=x=>n(p[actual?'actual'+x[0].toUpperCase()+x.slice(1):x]);return {daily:k('daily'),transport:k('fuel')+k('toll')+k('other'),hotel:k('hotel'),total:k('daily')+k('fuel')+k('toll')+k('other')+k('hotel')};}
let partSource=null,partIndex=new Map();
function parts(t){if(partSource!==S.data.participants){partSource=S.data.participants;partIndex=new Map();partSource.forEach(p=>{if(!partIndex.has(p.tripId))partIndex.set(p.tripId,[]);partIndex.get(p.tripId).push(p);});}return partIndex.get(t.id)||[];}
function total(t,actual=t.status==='FINISHED'){return parts(t).reduce((a,p)=>a+costs(p,actual).total,0);}
let v68TripSource=null,v68ParticipantSource=null,v68TripList=[],v68Search=new Map();
function tripRows(){
 if(v68TripSource!==S.data.trips||v68ParticipantSource!==S.data.participants){
  v68TripSource=S.data.trips;v68ParticipantSource=S.data.participants;
  v68TripList=S.data.trips.slice().sort((a,b)=>b.start.localeCompare(a.start));v68Search=new Map();
 }
 const query=String(S.query||'').toLowerCase();
 return v68TripList.filter(t=>{
  if((S.unit&&!sameUnit(t.unit,S.unit))||(S.status&&t.status!==S.status))return false;
  if(!query)return true;
  if(!v68Search.has(t.id))v68Search.set(t.id,[t.title,t.destination,t.venue,t.type,t.stNo,t.unit,...parts(t).flatMap(p=>[p.name,p.sppdNo,p.employeeUnit])].join(' ').toLowerCase());
  return v68Search.get(t.id).includes(query);
 });
}
function unitNames(){const seen=new Map();[...S.data.master.activities.map(x=>x.unit),...S.data.master.employees.map(x=>x.unit),...(S.data.trips||[]).map(x=>x.unit),...(S.data.master.unitProfiles||[]).map(x=>x.unit),S.data.config.defaultUnit].filter(v=>unitKey(v)&&v!=='*').forEach(v=>{if(!seen.has(unitKey(v)))seen.set(unitKey(v),String(v).trim());});return Array.from(seen.values()).sort((a,b)=>a.localeCompare(b,'id'));}
function unitOptions(){const m=new Map();[...S.data.master.activities.map(x=>x.unit),...S.data.trips.map(x=>x.unit)].filter(Boolean).forEach(v=>{if(!m.has(unitKey(v)))m.set(unitKey(v),v);});return [['','Semua unit penanggung jawab'],...Array.from(m.values()).sort((a,b)=>a.localeCompare(b,'id')).map(v=>[v,v])];}
function filters(month=false){return '<div class="toolbar">'+(month?selectHtml('month',mo.map((v,i)=>[i+1,v]),S.month):'')+selectHtml('unit',unitOptions(),S.unit)+'</div>';}
function tripsTable(ts){return table(['Kegiatan / Tujuan','Tanggal','Peserta','Estimasi/Realisasi','Status',''],ts.map(t=>['<strong>'+esc(t.title)+'</strong><span class="muted">'+esc(t.type+' · '+t.destination+' · Penanggung jawab: '+t.unit)+'</span>',esc(t.start)+' – '+esc(t.end),String(parts(t).length),esc(rp(total(t))),badge(t.status),btn('Buka','open',{id:t.id},'sm')+correctionButton(t)]));}
function modal(title,html){releasePreview();$('modalTitle').textContent=title;$('modalBody').innerHTML=html;if(!$('modal').open)$('modal').showModal();$('modalBody').scrollTop=0;}
function closeModal(){v65ClearJob();v64ClearJob();releasePreview();if($('modal').open)$('modal').close();S.detail=null;}
const NAV=[['dashboard','Beranda','⌂','RUANG KERJA'],['control','Pusat Kendali','▣'],['planning','Perencanaan perjalanan','▦'],['trips','Pengajuan & SPJ','↗'],['spt','Surat Tugas','ST'],['sppd','SPPD & Biaya','PD'],['riil','Daftar Riil','≡'],['reference','Referensi perjalanan','▧'],['spjCenter','Penyelesaian SPJ','✓','PERTANGGUNGJAWABAN'],['reports','Laporan perjalanan','▤'],['reviewCenter','Review & Evaluasi 360°','◎'],['followupCenter','Tindak lanjut','↪'],['schedule','Matriks Jadwal','▦','MONITORING'],['nominatif','Nominatif','▤'],['budget','Monitoring Anggaran','Rp'],['travelAnalytics','Analitik perjalanan','▥'],['bpk','Rekap BPK / Auditor','✓'],['templates','Master Dokumen','▤'],['master','Master Data','▥','ADMINISTRASI'],['importCenter','Import data massal','⇩'],['yearArchive','Arsip tahunan','▣'],['accounts','Akun & akses','☷'],['settings','Pengaturan','⚙'],['audit','Audit Trail','⏱'],['trash','Riwayat hapus','⌫']];
function nav(){
 const rs=S.data.user.role;let h='';
 NAV.filter(x=>!(x[0]==='importCenter'&&!role('ADMIN','OPERATOR'))&&!(['master','settings','audit'].includes(x[0])&&!role('ADMIN'))&&!(x[0]==='bpk'&&rs==='PEGAWAI')&&!(['trash','templates','accounts'].includes(x[0])&&!superRole())).forEach(([k,t,icon,group])=>{
 if(group)h+='<span class="sep">'+esc(group)+'</span>';
 h+='<button class="'+(S.page===k?'active':'')+'" '+(S.page===k?'aria-current="page" ':'')+'data-act="nav" data-page="'+k+'" title="'+esc(t)+'" aria-label="'+esc(t)+'"><span class="nav-symbol" aria-hidden="true">'+esc(icon)+'</span><span class="v610-nav-label">'+esc(t)+'</span></button>';
 });
 $('nav').innerHTML=h;$('profile').innerHTML='<b>'+esc(S.data.user.name)+'</b><br><small>'+esc(S.data.user.email)+'</small><br><span class="badge">'+esc((roleNames[rs]||rs)+' · '+(S.data.user.unit==='*'?'Seluruh dinas':S.data.user.unit))+'</span><br><small>v'+esc(S.data.version)+'</small><div class="v6-account-actions">'+btn('Password','myPassword',{},'sm')+btn('Keluar','logout',{},'sm')+'</div>';
 if($('agencyBrand'))$('agencyBrand').textContent='v'+S.data.version+' · '+(S.data.config.agency||'Dinas Sosial');
 $('avatar').textContent=String(S.data.user.name||'E').split(/\s+/).filter(Boolean).slice(0,2).map(x=>x[0]).join('').toUpperCase();$('avatar').title=S.data.user.name+' · '+(roleNames[rs]||rs);
}
function applyBootstrap(data){v615Reset();S.data=data;v68LastSync=Date.now();const selected=data.year;let ys=Array.from(new Set([selected,...Array.from({length:11},(_,i)=>2024+i)])).sort((a,b)=>a-b);$('year').innerHTML=ys.map(y=>'<option '+(y===selected?'selected':'')+'>'+y+'</option>').join('');$('initial').hidden=true;$('shell').hidden=false;render();}
const V68_UI_GROUPS={master:['config','types','roles','master','participantDirectory'],ledger:['trips','participants','budgets','checks']};
let v68RefreshSerial=0,v68LastSync=0;
function v68MergeBootstrap(r,prior){
 if(!r?.omitted?.length)return r;
 if(!prior||prior.version!==r.version||String(prior.year)!==String(r.year)||['email','role','unit'].some(k=>prior.user?.[k]!==r.user?.[k]))return null;
 const out={...r};
 for(const g of r.omitted){const keys=V68_UI_GROUPS[g];if(!keys||!r.deltaTags?.[g]||prior.deltaTags?.[g]!==r.deltaTags[g]||keys.some(k=>!Object.prototype.hasOwnProperty.call(prior,k)))return null;keys.forEach(k=>out[k]=prior[k]);}
 delete out.omitted;return out;
}
async function refresh(year=S.data?.year){
 const seq=++v68RefreshSerial,prior=S.data,same=prior&&String(prior.year)===String(year);
 const args={...(year?{year}:{}),delta:true,...(same&&prior.deltaTags?{known:prior.deltaTags}:{})};
 let r=await call('bootstrap',args);if(seq!==v68RefreshSerial)return;
 r=v68MergeBootstrap(r,prior);
 if(!r){r=await call('bootstrap',{...(year?{year}:{}),delta:true});if(seq!==v68RefreshSerial)return;}
 if(r?.omitted?.length&&!r.master)throw Error('Data sinkron belum lengkap. Muat ulang aplikasi.');
 applyBootstrap(r);
}

function render(){
  const name=NAV.find(x=>x[0]===S.page)?.[1]||'Dashboard';$('pageTitle').textContent=name;nav();
  const c=$('content');if(V71_PAGES[S.page]){c.innerHTML=v71Shell();if(S.page!=='importCenter')void v71Load();}
  else if(S.page==='dashboard')c.innerHTML=dashboard();
  else if(S.page==='control'){c.innerHTML=v615Shell();v615AfterRender();}
  else if(S.page==='schedule')c.innerHTML=schedule();
  else if(S.page==='nominatif')c.innerHTML=nominatif();
  else if(S.page==='trips')c.innerHTML=tripList();
  else if(S.page==='spt')c.innerHTML=sptPage();
  else if(S.page==='sppd')c.innerHTML=sppdPage();
  else if(S.page==='riil')c.innerHTML=riilPage();
  else if(S.page==='reference')c.innerHTML=referencePage();
  else if(S.page==='trash')c.innerHTML=trashPage();
  else if(S.page==='templates')c.innerHTML=masterTemplatesPage();
   else if(S.page==='accounts')c.innerHTML=v6AccountsPage();
  else if(S.page==='budget')c.innerHTML=budgetPage();
  else if(S.page==='master')c.innerHTML=masterPage();
  else if(S.page==='settings')c.innerHTML=configPage();
  else if(S.page==='bpk')c.innerHTML=bpkPage();
  renderAgenda();
}
function canCreate(){return role('ADMIN','OPERATOR','PEGAWAI');}
function canIssue(t){return ['APPROVED','SPJ','FINISHED'].includes(t.status)&&!t.crossUnitGuest&&!role('VIEWER','HEAD');}
function todayISO(){const d=new Intl.DateTimeFormat('en-CA',{timeZone:'Asia/Jakarta',year:'numeric',month:'2-digit',day:'2-digit'}).formatToParts(new Date());return ['year','month','day'].map(k=>d.find(x=>x.type===k).value).join('-');}
function dateLabel(d){const a=String(d||'').split('-');return a.length===3?Number(a[2])+' '+(mo[Number(a[1])-1]||'')+' '+a[0]:'—';}
function dateRange(t){return t.start===t.end?dateLabel(t.start):dateLabel(t.start)+' – '+dateLabel(t.end);}
function tripLead(t){const p=parts(t);return p.find(x=>x.employeeId===t.leadEmployeeId)||null;}
function quickCard(icon,title,desc,act,extra={}){
 return '<button type="button" class="quick-card" data-act="'+esc(act)+'" '+Object.entries(extra).map(([k,v])=>'data-'+k+'="'+esc(v)+'"').join(' ')+'><span class="quick-icon">'+esc(icon)+'</span><span><strong>'+esc(title)+'</strong><small>'+esc(desc)+'</small></span><span class="quick-arrow">›</span></button>';
}
function budgetOverview(ts,budgets){
 let cap=0,used=0,com=0;
 budgets.forEach(x=>{cap+=['daily','transport','hotel'].reduce((a,k)=>a+n(x.cap[k]),0);used+=n(x.used.total);com+=n(x.committed.total);});
 const ratio=x=>cap?Math.max(0,Math.min(100,x/cap*100)):0,usedPct=ratio(used),comPct=Math.min(100-usedPct,ratio(com));
 const legend=(color,label,v)=>'<div class="legend-row"><span><i style="background:'+color+'"></i>'+esc(label)+'</span><strong>'+esc(rp(v))+'</strong></div>';
 const h='<div class="sub">Pagu tahun anggaran</div><div style="font-size:23px;font-weight:750;color:#26394d;overflow-wrap:anywhere">'+esc(rp(cap))+'</div><div class="budget-stack"><i class="used" style="width:'+usedPct+'%"></i><i class="committed" style="width:'+comPct+'%"></i></div><div class="budget-legend">'+legend('#246b58','Realisasi final',used)+legend('#d9a34d','Komitmen',com)+legend('#e8edf1','Sisa tersedia',cap-com-used)+'</div>';
 const order=['DRAFT','SUBMITTED','APPROVED','SPJ','FINISHED','CANCELLED'],count=Object.fromEntries(order.map(k=>[k,ts.filter(t=>t.status===k).length])),max=Math.max(1,...Object.values(count));
 const sb='<div class="status-bars">'+order.map(k=>'<div class="status-row"><span>'+esc(statusLabel[k])+'</span><div><i style="width:'+count[k]/max*100+'%;background:'+({DRAFT:'#9dacbc',SUBMITTED:'#d6a04e',APPROVED:'#43876f',SPJ:'#d6a04e',FINISHED:'#246b58',CANCELLED:'#b85770'}[k])+'"></i></div><b>'+count[k]+'</b></div>').join('')+'</div>';
 return '<div class="dashboard-bottom">'+panel('Serapan anggaran',h)+panel('Status perjalanan',sb)+'</div>';
}
// Executive reporting uses existing scoped server budgets. Monthly group = journey start month, not a bank cash-flow report.
function v69DashboardModel(ts,bs,activities,year){
 const labels=['daily','transport','hotel'],acts=new Map(activities.map(a=>[a.id,a])),group=new Map();
 const z={cap:0,used:0,committed:0,remaining:0,draft:0,paid:0,pending:0,components:labels.map(k=>({key:k,cap:0,used:0,committed:0,remaining:0})),units:[],months:Array.from({length:12},(_,i)=>({month:i+1,final:0,trips:0})),status:{DRAFT:0,SUBMITTED:0,APPROVED:0,SPJ:0,FINISHED:0,CANCELLED:0},unconfigured:0};
 for(const b of bs){
  const a=acts.get(b.activityId),u=a?.unit||'Unit belum tercatat',key=unitKey(u);
  if(!group.has(key))group.set(key,{unit:u,cap:0,used:0,committed:0,remaining:0,n:0,unconfigured:0});
  const g=group.get(key);g.n++;if(!b.configured){g.unconfigured++;z.unconfigured++;}
  for(const f of ['cap','used','committed','remaining','draft','pending']){const val=bValue(b,f,'total');z[f]+=val;if(f in g)g[f]+=val;}
  z.paid+=n(b.paid);
  z.components.forEach(c=>['cap','used','committed','remaining'].forEach(f=>c[f]+=bValue(b,f,c.key)));
 }
 for(const t of ts){
  if(Object.prototype.hasOwnProperty.call(z.status,t.status))z.status[t.status]++;
  const i=Number(String(t.start||'').slice(5,7))-1;
  if(t.status==='CANCELLED'||!String(t.start||'').startsWith(String(year)+'-')||!Number.isInteger(i)||i<0||i>11)continue;
  z.months[i].trips++;
  const ps=parts(t);
  if(t.status==='FINISHED'&&ps.length&&ps.every(p=>['actualDaily','actualFuel','actualToll','actualOther','actualHotel'].every(k=>p[k]!==''&&p[k]!==null&&p[k]!==undefined)))z.months[i].final+=ps.reduce((s,p)=>s+costs(p,true).total,0);
 }
 z.units=[...group.values()].sort((a,b)=>b.cap-a.cap||a.unit.localeCompare(b.unit,'id'));
 return z;
}
function v69Pct(x,y){return y>0?(x/y*100).toLocaleString('id-ID',{maximumFractionDigits:1})+'%':'—';}
function v69Stack(used,committed,cap){
 const a=cap>0?Math.max(0,Math.min(100,used/cap*100)):0,b=cap>0?Math.max(0,Math.min(100-a,committed/cap*100)):0;
 return '<div class="v69-stack" role="img" aria-label="'+esc('Realisasi '+rp(used)+', komitmen '+rp(committed)+', pagu '+rp(cap))+'"><i style="width:'+a+'%"></i><i style="width:'+b+'%"></i></div>';
}
function v69Kpi(label,value,sub,kind=''){
 return '<div class="v69-kpi '+kind+'"><span>'+esc(label)+'</span><strong>'+esc(value)+'</strong><small>'+esc(sub)+'</small></div>';
}
function v69Trend(z){
 const max=Math.max(1,...z.months.map(x=>x.final));
 const bars=z.months.map(x=>'<div class="v69-month" title="'+esc(mo[x.month-1]+': '+rp(x.final)+' / '+x.trips+' perjalanan')+'"><div class="v69-track"><div style="height:'+Math.max(0,x.final/max*100)+'%"></div></div><span>'+esc(mo[x.month-1].slice(0,3))+'</span></div>').join('');
 const rows=z.months.map(x=>[esc(mo[x.month-1]),esc(rp(x.final)),String(x.trips)]);
 return '<p class="v69-muted">Realisasi final perjalanan menurut bulan berangkat. Bukan arus kas bulanan.</p><div class="v69-chart" aria-label="Grafik realisasi final bulanan">'+bars+'</div><div class="v69-chart-foot"><span>Total realisasi perjalanan terlihat</span><strong>'+esc(rp(z.months.reduce((a,x)=>a+x.final,0)))+'</strong></div><details class="v69-details"><summary>Lihat angka per bulan</summary>'+table(['Bulan','Realisasi final','Perjalanan'],rows)+'</details>';
}
function v69Units(z){
 if(!z.units.length)return '<div class="empty">Belum ada kegiatan anggaran dalam cakupan ini.</div>';
 return '<div class="v69-unit-list">'+z.units.map(g=>'<div class="v69-unit"><div><strong>'+esc(g.unit)+'</strong><span>'+esc(v69Pct(g.used,g.cap))+'</span></div>'+v69Stack(g.used,g.committed,g.cap)+'<div class="v69-unit-sub"><span>Final '+esc(rp(g.used))+'</span><span class="'+(g.remaining<0?'red':'')+'">Sisa '+esc(rp(g.remaining))+'</span></div>'+(g.unconfigured?'<small class="red">'+g.unconfigured+' kegiatan tanpa pagu</small>':'')+'</div>').join('')+'</div>';
}
function dashboard(){
 const ts=S.data.trips.filter(t=>!S.unit||sameUnit(t.unit,S.unit)),acts=new Map(S.data.master.activities.map(a=>[a.id,a])),bs=S.data.budgets.filter(b=>!S.unit||sameUnit(acts.get(b.activityId)?.unit,S.unit)),z=v69DashboardModel(ts,bs,S.data.master.activities,S.data.year);
 const quick=quickCard('▣','Pusat Kendali','Tugas, SPJ, pemeriksaan','nav',{page:'control'})+(canCreate()?quickCard('+','Buat pengajuan','Surat tugas dan peserta','newTrip'):quickCard('ST','Surat Tugas','Lihat penugasan','nav',{page:'spt'}))+quickCard('PD','Dokumen SPPD','Per peserta & biaya','nav',{page:'sppd'})+quickCard('≈','Daftar Riil','Pembayaran & rincian','nav',{page:'riil'});
 const recent=ts.slice().sort((a,b)=>String(b.updated).localeCompare(String(a.updated))).slice(0,6);
 const recentHtml=recent.length?recent.map(t=>'<div class="recent-row"><div class="doc-mark">ST</div><div class="recent-main"><strong>'+esc(t.title||t.destination)+'</strong><small>'+esc(t.destination+' · '+dateRange(t)+' · '+parts(t).length+' peserta')+'</small></div>'+badge(t.status)+btn('Buka','open',{id:t.id},'sm')+correctionButton(t)+'</div>').join(''):'<div class="empty">Belum ada perjalanan dalam cakupan ini.</div>';
 const statusCards=[['Perjalanan aktif',ts.filter(t=>t.status!=='CANCELLED').length,'','trips'],['Persetujuan',z.status.SUBMITTED,'SUBMITTED','trips'],['Verifikasi SPJ',z.status.SPJ,'SPJ','trips'],['Selesai',z.status.FINISHED,'FINISHED','trips']].map(([label,val,status])=>'<button class="v69-stat" data-act="queueFilter" data-status="'+status+'"><span>'+esc(label)+'</span><strong>'+val+'</strong><small>Lihat daftar ›</small></button>').join('');
 const components=z.components.map(c=>'<div class="v69-component"><div class="v69-unit-head"><strong>'+esc(budgetLabels[c.key])+'</strong><span>'+esc(v69Pct(c.used,c.cap))+'</span></div>'+v69Stack(c.used,c.committed,c.cap)+'<div class="v69-component-amount"><span>Pagu <b>'+esc(rp(c.cap))+'</b></span><span>Final <b>'+esc(rp(c.used))+'</b></span><span>Komitmen <b>'+esc(rp(c.committed))+'</b></span><span>Sisa <b class="'+(c.remaining<0?'red':'')+'">'+esc(rp(c.remaining))+'</b></span></div></div>').join('');
 const warning=z.unconfigured?'<div class="notice warning">'+z.unconfigured+' kegiatan belum memiliki pagu. Angka agregat tidak menjamin ketersediaan tiap kategori.</div>':'';
 const scope=S.unit|| (S.data.user.unit==='*'?'Seluruh bidang yang dapat diakses':S.data.user.unit);
 const stamp=v68LastSync?new Date(v68LastSync).toLocaleTimeString('id-ID',{timeZone:'Asia/Jakarta',hour:'2-digit',minute:'2-digit'}):'—';
 return '<div class="v69-dashboard"><section class="hero v69-hero"><div><div class="v69-hero-date">TA '+esc(S.data.year)+' <span>·</span> '+esc(scope)+'</div><h1>Ruang kerja perjalanan dinas</h1><p>'+esc(S.data.config.agency||'Dinas Sosial')+'</p><span class="v610-role">'+esc(roleNames[S.data.user.role]||S.data.user.role)+'</span><small>Sinkron terakhir '+esc(stamp)+' WIB</small></div>'+(canCreate()?btn('＋ Pengajuan baru','newTrip',{},'primary'):btn('Lihat perjalanan','nav',{page:'trips'},'primary'))+'</section>'+
 v71DashboardStrip(ts)+'<div class="v69-filter"><div><h2>Ringkasan anggaran</h2><span class="v69-muted">Pagu, realisasi dan komitmen per bidang</span></div>'+filters()+btn('Detail anggaran','nav',{page:'budget'},'sm')+'</div>'+warning+
 '<div class="v69-kpis">'+v69Kpi('Pagu anggaran',rp(z.cap),bs.length+' kegiatan')+v69Kpi('Realisasi final',rp(z.used),v69Pct(z.used,z.cap)+' serapan','used')+v69Kpi('Komitmen',rp(z.committed),'Termasuk SPJ '+rp(z.pending),'commit')+v69Kpi('Sisa tersedia',rp(z.remaining),'Pagu − final − komitmen',z.remaining<0?'danger':'available')+'</div>'+
 '<div class="v69-split">'+panel('Komposisi anggaran','<div class="v69-legend"><span><i></i>Final</span><span><i></i>Komitmen</span><span><i></i>Sisa</span></div>'+components)+panel('Simulasi penggunaan','<p class="v69-muted">Jika seluruh komitmen terealisasi (bukan perkiraan kas).</p><div class="v69-forecast"><strong>'+esc(rp(z.used+z.committed))+'</strong><span>'+esc(v69Pct(z.used+z.committed,z.cap))+' dari pagu</span></div>'+v69Stack(z.used,z.committed,z.cap)+'<div class="v69-scenario"><span>Draft belum mengikat</span><b>'+esc(rp(z.draft))+'</b><span>Sisa jika semua draft digunakan*</span><b class="'+(z.remaining-z.draft<0?'red':'')+'">'+esc(rp(z.remaining-z.draft))+'</b><span>Pembayaran tercatat (informasi)</span><b>'+esc(rp(z.paid))+'</b></div><p class="v69-muted">*Simulasi aritmetika; tetap wajib validasi pagu per kegiatan dan komponen.</p>')+'</div>'+
 '<div class="v69-split">'+panel('Tren realisasi bulanan',v69Trend(z))+panel('Serapan menurut bidang',v69Units(z))+'</div>'+
 '<div class="v69-filter"><div><h2>Aktivitas perjalanan</h2><span class="v69-muted">Data perjalanan yang dapat diakses</span></div></div><div class="v69-stats">'+statusCards+'</div>'+
 workflowQueue(ts,bs)+'<div class="v69-filter"><h2>Layanan cepat</h2></div><div class="quick-grid">'+quick+'</div><div class="v69-filter"><h2>Perjalanan terkini</h2>'+btn('Lihat semua ›','nav',{page:'trips'},'sm')+'</div><section class="panel v69-recent">'+recentHtml+'</section></div>';
}
function initAgenda(){
 const today=todayISO();if(!S.agendaDate||!S.agendaDate.startsWith(String(S.data.year)+'-')){const same=today.startsWith(String(S.data.year)),first=S.data.trips.filter(t=>t.status!=='CANCELLED').slice().sort((a,b)=>a.start.localeCompare(b.start))[0];S.agendaMonth=same?Number(today.slice(5,7)):first?Number(first.start.slice(5,7)):1;S.agendaDate=same?today:first?first.start:S.data.year+'-01-01';}
}
function renderAgenda(){
 const rail=$('agendaRail'),withAgenda=['dashboard','trips','spt','sppd','budget'].includes(S.page);rail.hidden=!withAgenda;$('workspace').classList.toggle('with-agenda',withAgenda);
 if(!withAgenda)return;initAgenda();
 const year=Number(S.data.year),m=S.agendaMonth,selected=S.agendaDate,today=todayISO(),prefix=year+'-'+String(m).padStart(2,'0')+'-',days=new Date(year,m,0).getDate(),start=(new Date(Date.UTC(year,m-1,1)).getUTCDay()+6)%7;
 const ts=S.data.trips.filter(t=>t.status!=='CANCELLED'&&(!S.unit||sameUnit(t.unit,S.unit))),hol=new Set(S.data.master.holidays.map(x=>x.date));
 let cells=['Sen','Sel','Rab','Kam','Jum','Sab','Min'].map(d=>'<span class="dow">'+d+'</span>').join('')+'<span></span>'.repeat(start);
 for(let i=1;i<=days;i++){
   const d=prefix+String(i).padStart(2,'0'),events=ts.filter(t=>t.start<=d&&t.end>=d),weekend=[0,6].includes(new Date(d+'T00:00:00Z').getUTCDay())||hol.has(d);
   cells+='<button type="button" class="day '+(d===selected?'selected ':'')+(d===today?'today ':'')+(weekend?'weekend':'')+'" aria-label="'+esc(dateLabel(d)+', '+events.length+' agenda')+'" aria-pressed="'+(d===selected)+'" data-act="agendaDay" data-date="'+d+'">'+i+(events.length?'<i class="cal-dot"></i>':'')+'</button>';
 }
 const events=ts.filter(t=>t.start<=selected&&t.end>=selected).sort((a,b)=>a.start.localeCompare(b.start));
 let list=events.length?events.map(t=>'<button class="day-event" data-act="open" data-id="'+esc(t.id)+'"><b>'+esc(t.destination)+'</b><small>'+esc(t.title)+'</small><small>'+esc(dateRange(t)+' · '+parts(t).length+' peserta')+'</small><small>'+esc(t.stNo||'Belum bernomor')+'</small>'+badge(t.status)+'</button>').join(''):'<div class="agenda-none">Tidak ada agenda yang terlihat pada tanggal ini.</div>';
 rail.innerHTML='<div class="agenda-card"><div><h3 class="agenda-title">Kalender dinas</h3><p class="agenda-subtitle">Pilih tanggal untuk melihat agenda.</p><div class="cal-head">'+btn('‹','agendaMonth',{delta:-1},'sm')+'<strong>'+mo[m-1]+' '+year+'</strong>'+btn('›','agendaMonth',{delta:1},'sm')+'</div><div class="mini-cal">'+cells+'</div><div class="toolbar" style="margin:9px 0 0">'+btn('Hari ini','agendaToday',{},'sm')+btn('Matriks jadwal','nav',{page:'schedule'},'sm')+'</div></div><div class="agenda-agenda"><div class="agenda-day"><span>'+esc(dateLabel(selected))+'</span><span>'+events.length+' agenda</span></div>'+list+'</div></div>';
}
function moveAgenda(delta){
 const next=S.agendaMonth+delta;if(next<1||next>12){toast('Gunakan pilihan tahun anggaran untuk membuka tahun lain.');return;}
 S.agendaMonth=next;S.agendaDate=S.data.year+'-'+String(next).padStart(2,'0')+'-01';renderAgenda();
}
function listFilter(){
 return '<div class="toolbar"><input id="query" placeholder="Cari nomor, tujuan, nama pegawai…" value="'+esc(S.query)+'">'+selectHtml('status',[['','Semua status'],...Object.entries(statusLabel)],S.status)+selectHtml('unit',unitOptions(),S.unit)+btn('Cari','search')+'</div>';
}
function paginatedTable(headers,rows,rowFn=null){
 const size=S.pageSize||10,total=rows.length,max=Math.max(1,Math.ceil(total/size));S.listPage=Math.min(Math.max(1,S.listPage||1),max);const first=(S.listPage-1)*size,last=Math.min(first+size,total);
 return table(headers,rowFn?rows.slice(first,last).map(rowFn):rows.slice(first,last))+'<div class="list-controls"><label>Tampilkan '+selectHtml('pageSize',[['10','10'],['25','25'],['50','50']],size)+' · '+(total?first+1:0)+'–'+last+' dari '+total+'</label><div class="list-actions"><button class="btn sm" type="button" data-act="listPage" data-delta="-1" '+(S.listPage===1?'disabled':'')+'>‹ Sebelumnya</button><span style="align-self:center">'+S.listPage+' / '+max+'</span><button class="btn sm" type="button" data-act="listPage" data-delta="1" '+(S.listPage===max?'disabled':'')+'>Berikutnya ›</button></div></div>';
}
function sptPage(){
 v65BeginRegister('SPT');const ts=tripRows();
 const rows=ts.map(t=>{const lead=tripLead(t),person=lead?lead.name:(parts(t).length?'Belum ditetapkan':'—');return[v65RegisterCheck(t,null,'SPT',true),
 '<strong>'+esc(t.stNo||'Belum bernomor')+'</strong><span class="muted">'+esc(t.unit)+'</span>',esc(dateRange(t)), '<strong>'+esc(t.destination)+'</strong><span class="muted">'+esc(t.venue||t.title)+'</span>',esc(person)+'<br><small class="muted">'+parts(t).length+' peserta</small>',badge(t.status),
 '<div class="list-actions">'+btn('Detail','open',{id:t.id},'sm')+correctionButton(t)+(canIssue(t)||['APPROVED','SPJ','FINISHED'].includes(t.status)?btn('Preview / Cetak','quickDoc',{id:t.id,kind:'SPT'},'sm')+btn('Word','quickWord',{id:t.id,kind:'SPT'},'sm')+btn('PDF','quickPdf',{id:t.id,kind:'SPT'},'sm'):'')+'</div>'];});
 return heading('Surat Tugas','Penugasan rombongan, nomor surat, dan status persetujuan',btn('CSV','exportRegister',{kind:'SPT',format:'CSV'},'sm')+btn('Excel','exportRegister',{kind:'SPT',format:'XLSX'},'sm')+(canCreate()?btn('＋ Buat pengajuan','newTrip',{},'primary'):''))+panel('Daftar Surat Tugas',listFilter()+v65RegisterTable(['Pilih','Nomor / Unit','Pelaksanaan','Tujuan / Tempat','Pegawai utama','Status','Aksi'],rows));
}
function sppdPage(){
 v65BeginRegister('SPPD');const ts=tripRows(),query=S.query.trim().toLowerCase(),all=[];
 ts.forEach(t=>parts(t).forEach(p=>{
  if(query&&![t.title,t.destination,t.venue,t.type,t.stNo,t.unit,p.name,p.sppdNo,p.employeeUnit].join(' ').toLowerCase().includes(query))return;
  const actual=p.actualDaily!==''&&p.actualDaily!==undefined,tot=costs(p,actual).total;
  all.push([v65RegisterCheck(t,p,'SPPD',true),'<strong>'+esc(p.sppdNo||'Belum bernomor')+'</strong><span class="muted">'+esc(t.stNo||'ST belum bernomor')+'</span>',participantName(p),'<strong>'+esc(t.venue||t.destination)+'</strong><span class="muted">'+esc(dateRange(t)+' · '+p.days+' hari')+'</span>','<strong>'+esc(rp(tot))+'</strong><span class="muted">'+(actual?'Realisasi':'Rencana')+'</span>',badge(t.status),'<div class="list-actions">'+btn('Biaya','openActual',{id:t.id},'sm')+(superRole()?btn('Koreksi','openCorrection',{id:t.id,part:p.id},'sm'):'')+(['APPROVED','SPJ','FINISHED'].includes(t.status)?btn('Preview / Cetak','quickDoc',{id:t.id,kind:'SPPD',part:p.id},'sm')+btn('Word','quickWord',{id:t.id,kind:'SPPD',part:p.id},'sm')+btn('PDF','quickPdf',{id:t.id,kind:'SPPD',part:p.id},'sm'):'')+'</div>']);
 }));
 return heading('SPPD & biaya peserta','Satu baris per peserta, termasuk penugasan lintas bidang',btn('CSV','exportRegister',{kind:'SPPD',format:'CSV'},'sm')+btn('Excel','exportRegister',{kind:'SPPD',format:'XLSX'},'sm'))+panel('Daftar SPPD',listFilter()+v65RegisterTable(['Pilih','Nomor SPPD','Pegawai / unit asal','Tujuan / durasi','Biaya peserta','Status','Aksi'],all));
}

function monthTrips(){const start=S.data.year+'-'+String(S.month).padStart(2,'0')+'-01',nDays=new Date(S.data.year,S.month,0).getDate(),end=start.slice(0,8)+String(nDays).padStart(2,'0');return S.data.trips.filter(t=>t.status!=='CANCELLED'&&(!S.unit||sameUnit(t.unit,S.unit))&&t.start<=end&&t.end>=start);}
function schedule(){
  const days=new Date(S.data.year,S.month,0).getDate(),ts=monthTrips(),ps=S.data.participants;
  const emp=scheduleRoster(ts,ps),byEmployee=new Map();
  ts.forEach(t=>{const unique=new Set(parts(t).map(p=>p.employeeId));unique.forEach(id=>{if(!byEmployee.has(id))byEmployee.set(id,[]);byEmployee.get(id).push(t);});});
  const range=Array.from({length:days},(_,i)=>i+1),hol=new Set(S.data.master.holidays.map(x=>x.date)),dates=range.map(d=>S.data.year+'-'+String(S.month).padStart(2,'0')+'-'+String(d).padStart(2,'0'));
  const off=d=>[0,6].includes(new Date(d+'T00:00:00Z').getUTCDay())||hol.has(d);
  let h='<div class="tablewrap"><table class="calendar"><thead><tr><th>Pegawai</th>'+dates.map((d,i)=>'<th class="'+(off(d)?'off':'')+'">'+esc(['Min','Sen','Sel','Rab','Kam','Jum','Sab'][new Date(d+'T00:00:00Z').getUTCDay()])+'<br>'+range[i]+'</th>').join('')+'<th>Hari</th></tr></thead><tbody>';
  emp.forEach(e=>{let count=0;const my=byEmployee.get(e.id)||[];h+='<tr><td>'+esc(e.name)+'<br><small class="muted">'+esc(e.unit||'')+'</small></td>'+dates.map(d=>{const z=my.filter(t=>t.start<=d&&t.end>=d);if(z.length)count++;return '<td class="'+(off(d)?'off ':'')+(z.length?'event':'')+'">'+z.map(t=>'<button class="k-'+esc(t.type)+'" data-act="open" data-id="'+esc(t.id)+'" title="'+esc(t.title+' · '+statusLabel[t.status])+'">'+esc(t.type+' '+t.destination+(t.status==='DRAFT'?' (R)':''))+'</button>').join('')+'</td>';}).join('')+'<td><b>'+count+'</b></td></tr>';});
  h+='</tbody></table></div>';return heading('Matriks jadwal',mo[S.month-1]+' '+S.data.year,btn('Excel','export',{kind:'Schedule',format:'XLSX'})+btn('Word','export',{kind:'Schedule',format:'DOCX'})+btn('PDF','export',{kind:'Schedule',format:'PDF'})+(role('ADMIN','OPERATOR','PEGAWAI')?btn('＋ Jadwal baru','newTrip',{},'primary'):''))+filters(true)+panel('Penjadwalan pegawai',h+'<p class="muted">R = draft · Merah = hari libur/akhir pekan · Klik kegiatan untuk membuka dokumen dan detail. Filter unit penanggung jawab tetap menampilkan peserta dari unit lain. Jumlah hari dihitung sesuai bulan, tidak menggandakan tanggal yang beririsan.</p>');
}
function nominatif(){
 const ts=monthTrips().sort((a,b)=>a.start.localeCompare(b.start));let rows=[],sum=0;
 ts.forEach(t=>{const ps=parts(t),actual=t.status==='FINISHED';ps.forEach((p,i)=>{const v=costs(p,actual);sum+=v.total;rows.push([i===0?btn(t.destination,'open',{id:t.id},'sm'):'',esc(t.type),participantName(p),esc(t.start+' / '+t.end),esc(p.days),esc(rp(v.daily)),esc(rp(p[actual?'actualFuel':'fuel'])),esc(rp(p[actual?'actualToll':'toll'])),esc(rp(p[actual?'actualOther':'other'])),esc(rp(v.hotel)),esc(rp(v.total)),i===0?esc(rp(total(t))):'',badge(t.status),esc(t.unit)+(superRole()?'<br>'+btn('Koreksi','openCorrection',{id:t.id,part:p.id},'sm'):'')]);});});
 return heading('Nominatif perjalanan dinas',mo[S.month-1]+' '+S.data.year,btn('Excel','export',{kind:'Nominatif',format:'XLSX'})+btn('PDF','export',{kind:'Nominatif',format:'PDF'}))+filters(true)+panel('Daftar rincian biaya','<div class="notice">Total periode ini: <b>'+esc(rp(sum))+'</b>. Rencana untuk belum final, realisasi untuk selesai. Perjalanan yang melintasi bulan muncul utuh; jangan menjumlahkan periode bulanan sebagai rekap tahunan.</div>'+table(['Lokasi','Jenis','Penerima','Tanggal','O/H','UH','BBM','Tol','Transport lain','Hotel','Jumlah','Total kegiatan','Status','Unit penanggung jawab'],rows));
}
function tripList(){
 const ts=tripRows(),rowFn=t=>['<strong>'+esc(t.title)+'</strong><span class="muted">'+esc((t.stNo||'Belum bernomor')+' · '+t.destination+' · '+t.unit)+'</span>',esc(dateRange(t)),String(parts(t).length),esc(rp(total(t))),badge(t.status),btn('Buka','open',{id:t.id},'sm')+correctionButton(t)+tripDeleteButton(t)+(['APPROVED','SPJ','FINISHED'].includes(t.status)?btn('Checklist '+(S.data.checks?.[t.id]?S.data.checks[t.id].ready+'/'+S.data.checks[t.id].total:''),'openChecklist',{id:t.id},'sm'):'')];
 return heading('Pengajuan & SPJ','Kelola pengajuan, perjalanan, laporan, dan pertanggungjawaban',canCreate()?btn('＋ Pengajuan baru','newTrip',{},'primary')+(role('ADMIN','OPERATOR')?btn('Import Excel','v7OpenImport'):''):'')+panel('Daftar perjalanan',listFilter()+paginatedTable(['Kegiatan / Tujuan','Tanggal','Peserta','Estimasi/Realisasi','Status','Aksi'],ts,rowFn));
}
const budgetKeys=['daily','transport','hotel','total'],budgetLabels={daily:'Uang harian',transport:'Transportasi',hotel:'Penginapan',total:'TOTAL'};
const metricsBudget=['cap','used','pending','reserved','recorded','balance','remaining','draft'];
function bValue(b,f,k){if(f==='balance'&&!b.balance)return bValue(b,'cap',k)-bValue(b,'used',k);if(f==='reserved'&&!b.reserved)return bValue(b,'committed',k)-bValue(b,'pending',k);if(k==='total')return b[f]&&['daily','transport','hotel'].some(c=>b[f][c]!==undefined)?['daily','transport','hotel'].reduce((a,c)=>a+n(b[f]?.[c]),0):n(b[f]?.total);return n(b[f]?.[k]);}
function budgetSum(list){const z={paid:0,configured:list.length>0&&list.every(b=>b.configured),incomplete:0};metricsBudget.forEach(f=>{z[f]={};budgetKeys.forEach(k=>z[f][k]=list.reduce((sum,b)=>sum+bValue(b,f,k),0));});list.forEach(b=>{z.paid+=n(b.paid);z.incomplete+=n(b.incomplete);});return z;}
function budgetRows(b,label,detail=''){return budgetKeys.map(k=>{
 const cap=bValue(b,'cap',k),used=bValue(b,'used',k),pend=bValue(b,'pending',k),res=bValue(b,'reserved',k),rec=bValue(b,'recorded',k),balance=bValue(b,'balance',k),available=bValue(b,'remaining',k),draft=bValue(b,'draft',k),pct=cap?used/cap*100:0;
 const money=v=>'<span class="budget-money '+(v<0?'red':'')+'">'+esc(rp(v))+'</span>';
 const progress='<div class="budget-progress"><i style="width:'+Math.min(100,Math.max(0,pct))+'%"></i></div>'+esc(cap?pct.toLocaleString('id-ID',{maximumFractionDigits:2})+'%':used?'Tanpa pagu':'—');
 return [k==='daily'?'<strong>'+esc(label)+'</strong><small class="muted">'+esc(detail)+'</small>'+(superRole()&&b.activityId?btn('Edit pagu','editBudget',{id:b.activityId},'sm'):''):'',k==='total'?'<strong>TOTAL</strong>':esc(budgetLabels[k]),money(cap),money(used),money(pend),money(res),money(balance),money(available),progress,money(rec),money(draft),b.configured?'Terpasang':'<span class="red">Belum lengkap</span>'];
 });}
function budgetPage(){
 const acts=new Map(S.data.master.activities.map(a=>[a.id,a])),all=S.data.budgets.filter(b=>!S.unit||sameUnit(acts.get(b.activityId)?.unit,S.unit)),bs=all.filter(b=>!S.budgetActivity||b.activityId===S.budgetActivity),z=budgetSum(bs);
 const groups=new Map();bs.forEach(b=>{const a=acts.get(b.activityId);if(!a)return;const key=unitKey(a.unit);if(!groups.has(key))groups.set(key,{unit:a.unit,bs:[]});groups.get(key).bs.push(b);});
 const groupRows=[...groups.values()].sort((a,b)=>a.unit.localeCompare(b.unit,'id')).flatMap(g=>budgetRows(budgetSum(g.bs),g.unit,g.bs.length+' kegiatan'));
 const activityRows=bs.flatMap(b=>{const a=acts.get(b.activityId);return budgetRows(b,(a?.code||'')+' · '+(a?.name||''),a?.unit||'');});
 const h=['Bidang / Kegiatan','Komponen','Pagu','Realisasi final','SPJ verifikasi','Cadangan lain','Sisa pagu','Sisa tersedia','Serapan final','Aktual belum SPJ (info)','Draft (info)','Pagu'];
 const cap=z.cap.total,used=z.used.total,pending=z.pending.total,reserve=z.reserved.total,avail=z.remaining.total;
 const options=[['','Semua kegiatan'],...all.map(b=>[b.activityId,(acts.get(b.activityId)?.code||'')+' · '+(acts.get(b.activityId)?.name||'')])];
 const chart=budgetKeys.slice(0,3).map(k=>{const c=z.cap[k],u=z.used[k],p=z.pending[k],r=z.reserved[k],ratio=v=>c?Math.max(0,Math.min(100,v/c*100)):0;const a=ratio(u),bb=Math.min(100-a,ratio(p)),cc=Math.min(100-a-bb,ratio(r));
 return '<div class="budget-component"><div class="legend-row"><strong>'+esc(budgetLabels[k])+'</strong><span>'+esc(rp(c))+'</span></div><div class="budget-stack"><i class="used" style="width:'+a+'%"></i><i style="background:#4683ac;width:'+bb+'%"></i><i class="committed" style="width:'+cc+'%"></i></div><div class="component-values"><span>Final '+esc(rp(u))+'</span><span>SPJ '+esc(rp(p))+'</span><span>Cadangan '+esc(rp(r))+'</span><strong>Sisa '+esc(rp(z.remaining[k]))+'</strong></div></div>';}).join('');
 const low=budgetAlerts(bs);const warning=bs.some(b=>!b.configured)?'<div class="notice warning">Ada kegiatan tanpa pagu. Lengkapi Master Data sebelum pengajuan.</div>':'';
 return heading('Monitoring perjalanan dinas','Pagu dan serapan berdasarkan tahun anggaran & bidang penanggung jawab',!role('PEGAWAI')?btn('Unduh Excel','exportBudget',{},'primary'):'')+
 '<div class="toolbar">'+selectHtml('unit',unitOptions(),S.unit)+selectHtml('budgetActivity',options,S.budgetActivity||'')+'</div>'+warning+low+(z.incomplete?'<div class="notice warning">'+z.incomplete+' perjalanan historis belum memiliki realisasi lengkap; nominal rencana dicadangkan, bukan dianggap realisasi.</div>':'')+
 '<div class="grid budget-metrics">'+metric('Pagu',rp(cap),'Anggaran aktif')+metric('Realisasi final',rp(used),cap?(used/cap*100).toLocaleString('id-ID',{maximumFractionDigits:2})+'% serapan':'Pagu belum tersedia')+metric('SPJ verifikasi',rp(pending),'Belum final')+metric('Cadangan lain',rp(reserve),'Usulan/disetujui, tidak termasuk SPJ')+metric('Sisa pagu',rp(z.balance.total),'Pagu − final')+metric('Sisa tersedia',rp(avail),'Pagu − final − SPJ − cadangan')+metric('Aktual belum SPJ',rp(z.recorded.total),'Informasi, bagian dari perjalanan disetujui')+metric('Pembayaran tercatat',rp(z.paid),'Informasi, bukan tambahan biaya')+'</div>'+
 panel('Komposisi per jenis belanja','<div class="component-legend"><span><i style="background:#246b58"></i>Realisasi final</span><span><i style="background:#4683ac"></i>SPJ verifikasi</span><span><i style="background:#d9a34d"></i>Cadangan lain</span><span><i style="background:#e8edf1"></i>Sisa tersedia</span></div>'+chart)+
 panel('Rekap total filter',table(h,budgetRows(z,'TOTAL DINAS / FILTER',bs.length+' kegiatan')))+panel('Rekap menurut bidang',table(h,groupRows))+panel('Rincian per kegiatan',table(h,activityRows))+
 '<p class="muted">Realisasi final = SPJ selesai dan pembayaran cocok. SPJ verifikasi = nominal aktual menunggu finalisasi. Cadangan lain mencakup pengajuan dan perjalanan disetujui. Aktual belum SPJ, pembayaran dan draft hanya informasi; tidak dijumlah ulang. Pagu tidak berpindah antar kategori.</p>';
}
// ================= MASTER ===================
const M={
 employees:['Pegawai',[['name','Nama lengkap'],['nip','NIP'],['rank','Pangkat/Golongan'],['position','Jabatan'],['unit','Unit'],['email','Email Google'],['active','Aktif','active']]],
 activities:['Kegiatan',[['year','Tahun','number'],['code','Kode kegiatan/rekening'],['name','Nama kegiatan'],['dpa','Nomor DPA'],['unit','Unit'],['active','Aktif','active']]],
 rates:['Standar biaya',[['year','Tahun','number'],['type','Jenis tarif'],['destination','Wilayah tarif'],['daily','Uang harian (Rp)','number'],['hotelMax','Maksimum hotel per malam (Rp)','number'],['active','Aktif','active']]],
 unitProfiles:['Pejabat per bidang',[['unit','Bidang/unit'],['kpaTitle','Jabatan KPA'],['kpaName','Nama KPA'],['kpaRank','Pangkat KPA'],['kpaNip','NIP KPA'],['treasurerTitle','Jabatan bendahara'],['treasurerName','Nama bendahara'],['treasurerNip','NIP bendahara'],['teamTitle','Jabatan tim'],['teamName','Nama tim'],['teamNip','NIP tim'],['kabidTitle','Jabatan Kepala Bidang (matriks jadwal)'],['kabidName','Nama Kepala Bidang'],['kabidRank','Pangkat Kepala Bidang'],['kabidNip','NIP Kepala Bidang']]],
 budgets:['Pagu anggaran',[['activityId','Kegiatan','activity'],['daily','Pagu uang harian','number'],['transport','Pagu transportasi','number'],['hotel','Pagu penginapan','number']]],
 holidays:['Hari libur',[['date','Tanggal','date'],['name','Keterangan']]],
 regulations:['Dasar hukum',[['year','Tahun','number'],['text','Uraian regulasi','textarea'],['active','Aktif','active']]],
 hotelRefs:['Referensi hotel',[['city','Kabupaten/kota'],['name','Nama hotel'],['rate','Harga per kamar/malam (Rp)','number'],['address','Alamat'],['contact','Kontak'],['source','Sumber tarif'],['checked','Tanggal verifikasi','date'],['active','Aktif','active']]],
 tollRefs:['Referensi tol PP',[['origin','Asal'],['destination','Tujuan'],['route','Rute/gerbang'],['vehicle','Golongan kendaraan'],['pp','Tarif tol PP (Rp)','number'],['source','Sumber tarif'],['checked','Tanggal verifikasi','date'],['active','Aktif','active']]],
 users:['Pengguna',[['email','Email Google'],['name','Nama'],['role','Hak akses','role'],['unit','Unit (* untuk lintas unit)'],['active','Aktif','active']]]
};
function canEditUser(r){if(r.isOwner)return !!S.data.user.isOwner;if(r.role==='SUPER_ADMIN')return !!S.data.user.isOwner;if(r.role==='ADMIN')return superRole();return role('ADMIN');}
function masterPage(){
 const k=S.master,[label,fs]=M[k],q=S.masterQuery.trim().toLowerCase(),rs=(S.data.master[k]||[]).filter(r=>!q||fs.map(([key])=>r[key]).join(' ').toLowerCase().includes(q));
 return heading('Master Data','Data referensi dan konfigurasi tahun anggaran',btn('＋ Tambah '+label,'newMaster',{},'primary'))+(k==='users'?panel('Pembagian peran','<div class="notice">Login memakai username/password aplikasi dan akun Google Workspace terdaftar. Setelah role ditetapkan, Super Admin membuat kredensial di menu Akun & akses. Kabid/Operator/Pegawai dibatasi bidang. Pimpinan Dinas bersifat baca lintas bidang; hanya Kabid menyetujui usulan bidang, Keuangan memfinalisasi SPJ, Admin mengatur master.</div>'+table(['Role','Tanggung jawab'],[['Super Admin','Koreksi data lintas bidang, buka ulang rencana/SPJ, audit; hanya pemilik menetapkan Super Admin'],['Administrator','Konfigurasi dan seluruh unit tanpa koreksi khusus'],['Pimpinan Dinas','Monitoring seluruh dinas; baca/ekspor'],['Kabid','Persetujuan dan pengembalian usulan pada bidangnya'],['Keuangan','Verifikasi, pembayaran dan finalisasi SPJ sesuai cakupan'],['Operator','Draft, pengajuan, realisasi, dokumen, SPJ'],['Pegawai','Pengajuan sendiri dan akses penugasan'],['Auditor','Baca dan rekap sesuai cakupan']])):'')+'<div class="tabs">'+Object.keys(M).map(key=>btn(M[key][0],'masterTab',{key},key===k?'active':'')).join('')+'</div>'+(k==='unitProfiles'?v65ProfileCoverage():'')+panel(label,'<div class="toolbar"><input id="masterQuery" placeholder="Cari master '+esc(label.toLowerCase())+'…" value="'+esc(S.masterQuery)+'">'+btn('Cari','masterSearch')+'</div>'+paginatedTable([...fs.map(f=>f[1]),''],rs.map(r=>[...fs.map(f=>esc(f[2]==='activity'?(S.data.master.activities.find(a=>a.id===r[f[0]])?.name||r[f[0]]):f[2]==='role'?(roleNames[r[f[0]]]||r[f[0]]):moneyKeys.has(f[0])?rp(r[f[0]]):r[f[0]])),(k==='users'&&!canEditUser(r)?'<small class="muted">Dilindungi</small>':btn('Edit','editMaster',{id:k==='users'?r.email:r.id},'sm')+masterDeleteButton(k,r))])));
}
function masterForm(id,presetUnit='',presetActivity=''){
 const k=S.master,[label,fs]=M[k],old=(S.data.master[k]||[]).find(r=>(k==='users'?r.email:r.id)===id)||{};
 if(k==='users'&&id&&!canEditUser(old)){toast('Akun ini dilindungi. Hubungi pemilik/Super Admin.',true);return;}
 const fields=fs.map(([key,lab,type='text'])=>{
   let val=old[key]??(key==='year'?S.data.year:key==='unit'?(presetUnit||S.data.config.defaultUnit||''):key==='active'?'YES':key==='activityId'?presetActivity:key==='role'?'OPERATOR':key==='checked'?todayISO():'');
   if(key==='unit'){
     const unitList=[...unitNames(),...(k==='users'?['*']:[])];
     return '<div class="field"><label>'+esc(lab)+'</label><input name="unit" list="knownUnits" value="'+esc(val)+'" required '+(k==='unitProfiles'&&(id||presetUnit)?'readonly':'')+'><datalist id="knownUnits">'+unitList.map(z=>'<option value="'+esc(z)+'"></option>').join('')+'</datalist><small class="muted">'+(k==='unitProfiles'?'Gunakan unit PENANGGUNG JAWAB perjalanan, bukan unit asal pejabat.':presetUnit?'Unit asal pegawai dapat berbeda dari unit kegiatan. Ubah bila perlu.':'Pilih nama unit yang sudah ada, atau ketik unit baru bila diperlukan.')+'</small>'+(k==='users'?'<small id="roleUnitHint" class="muted"></small>':'')+'</div>';
   }
   if(key==='active'&&k==='employees'&&id)val=employeeActive(old)?'YES':'NO';
   const options=type==='active'?[['YES','Aktif'],['NO','Nonaktif']]:type==='activity'?[['','Pilih kegiatan'],...S.data.master.activities.map(a=>[a.id,a.code+' · '+a.name])]:type==='role'?S.data.roles.filter(a=>a==='SUPER_ADMIN'?S.data.user.isOwner:a==='ADMIN'?superRole():true).map(a=>[a,roleNames[a]||a]):null;
   return field(key,lab,val,options?'select':type,{options,wide:type==='textarea',disabled:k==='users'&&key==='email'&&!!id||k==='budgets'&&key==='activityId'&&!!id,min:type==='number'?0:undefined,required:['name','year','unit','email','code','date','text','position','type','destination','activityId','role','city','origin','route','vehicle','source','checked','rate','pp'].includes(key)&&!(k==='employees'&&key==='email')});
 }).join('');
 modal((id?'Edit ':'Tambah ')+label,'<form id="masterForm" data-id="'+esc(id||'')+'">'+(k==='unitProfiles'?v65ProfileCopy(id,presetUnit,old)+v64OfficerPicker(): '')+'<div class="fields">'+fields+'</div><div class="formActions"><button class="btn primary" type="submit">Simpan master</button></div></form>');
 if(k==='users')v61SyncUserUnit($('masterForm'));
}
const cfgLabels={agency:'Nama instansi',government:'Nama pemerintah',address:'Alamat kop',contact:'Telepon/faks kop',website:'Website dan email kop',city:'Kota penetapan',year:'TA default',defaultUnit:'Unit default',headTitle:'Jabatan Kepala Dinas',headName:'Nama Kepala Dinas',headNip:'NIP Kepala Dinas',headRank:'Pangkat Kepala Dinas',ppkName:'Nama Pejabat Pembuat Komitmen (PPK)',kpaTitle:'Jabatan KPA',kpaName:'Nama KPA',kpaNip:'NIP KPA',kpaRank:'Pangkat KPA',treasurerTitle:'Jabatan bendahara',treasurerName:'Nama bendahara',treasurerNip:'NIP bendahara',teamTitle:'Jabatan pengusul jadwal',teamName:'Nama pengusul jadwal',teamNip:'NIP pengusul jadwal',kabidTitle:'Jabatan Kabid unit default (jadwal)',kabidName:'Nama Kabid unit default',kabidRank:'Pangkat Kabid unit default',kabidNip:'NIP Kabid unit default',logoId:'ID file PNG/JPG logo resmi di Drive (opsional)',notifyEnabled:'Pengingat email harian Kabid & keuangan (YES/NO)'};
function configPage(){return heading('Pengaturan','Kop, penandatangan, tahun anggaran & automation',btn('Status backup / pengingat','automationStatus',{},'sm'))+panel('Identitas instansi','<div class="notice">Nama pejabat dan konfigurasi ini berlaku saat dokumen dibuat. Jangan isi tanda tangan/sertifikat palsu. Arsip yang sudah dibuat tidak diubah otomatis.</div><form id="configForm"><div class="fields">'+Object.entries(cfgLabels).map(([k,v])=>k==='notifyEnabled'?field(k,v,S.data.config[k]||'NO','select',{options:[['NO','Nonaktif'],['YES','Aktif']]}):field(k,v,S.data.config[k],k==='year'?'number':'text')).join('')+'</div><div class="formActions"><button class="btn primary">Simpan pengaturan</button></div></form>');}
// ================= PENGAJUAN ==================
let draft={},resumeDraft=null;
function tripForm(t={},ps=[],picker={}){
 draft={id:t.id||'',revision:t.revision||0,participants:Object.fromEntries(ps.map(p=>[p.employeeId,p])),filter:picker.filter||'',query:picker.query||'',leadEmployeeId:t.leadEmployeeId||'',step:Math.max(0,Math.min(2,Number(picker.step)||0))};
 const acts=S.data.master.activities.filter(a=>a.active==='YES'),rates=S.data.master.rates.filter(r=>r.active==='YES');
 if(!acts.length||!rates.length){modal('Pengajuan baru','<div class="notice warning">Master kegiatan dan tarif aktif belum lengkap. Minta admin menyiapkan Master Data.</div>');return;}
 const a=t.activityId||acts[0].id,rate=t.rateId||rates[0].id,start=t.start||S.data.year+'-'+String(S.month).padStart(2,'0')+'-01';
 modal(t.id?'Edit pengajuan':'Buat pengajuan perjalanan dinas','<form id="tripForm" novalidate><div id="wizardSteps" class="steps"></div>'+
 '<section class="wizard-page" data-step="0"><div class="panel"><h3>Informasi kegiatan</h3><div class="fields">'+
 field('activityId','Kegiatan / DPA penanggung jawab',a,'select',{options:acts.map(x=>[x.id,x.code+' · '+x.name+' · '+x.unit]),wide:true,required:true})+
 field('type','Jenis kegiatan',t.type||'KLS','select',{options:S.data.types.map(x=>[x,x]),required:true})+
 field('rateId','Standar biaya',rate,'select',{options:rates.map(x=>[x.id,x.type+' · '+x.destination+' · '+rp(x.daily)+'/hari']),required:true})+
 field('basis','Dasar surat / undangan (opsional)',t.basis||'','textarea',{wide:true})+
 field('title','Maksud penugasan',t.title||'','textarea',{wide:true,required:true})+
 field('origin','Tempat berangkat',t.origin||S.data.config.city,'text',{required:true})+field('destination','Kota / kabupaten tujuan',t.destination||'','text',{required:true})+
 field('venue','Tempat kegiatan (gedung / kantor)',t.venue||'','text',{wide:true})+field('transportMode','Alat angkut pada SPPD',t.transportMode||'','text')+field('costLevel','Tingkat biaya SPPD (bila berlaku)',t.costLevel||'','text')+field('sppdCode','Kode SPPD (bila berlaku)',t.sppdCode||'','text')+
 field('start','Tanggal berangkat',start,'date',{required:true})+field('end','Tanggal kembali',t.end||start,'date',{required:true})+
 '<div class="estimate-row wide" id="durationLabel"></div>'+field('note','Catatan (opsional)',t.note||'','textarea',{wide:true})+
 '</div></div></section>'+
 '<section class="wizard-page" data-step="1" hidden><div class="panel"><h3>Peserta perjalanan dinas</h3><div id="participantHelp" class="notice" aria-live="polite"></div><div id="pickerFilters" class="toolbar"></div><div id="participantActions" class="toolbar"></div><div id="pickEmployees" class="checklist"></div><h3 style="margin-top:17px">Peserta terpilih</h3><div class="selected-chips" id="selectedChips"></div><div id="leadPicker"></div></div></section>'+
 '<section class="wizard-page" data-step="2" hidden><div id="wizardTripSummary"></div><div class="panel"><h3>Rencana biaya per peserta</h3><div class="notice">Biaya BBM/tol/sewa bersama dicatat pada satu penerima agar tidak dihitung ganda. Uang harian otomatis dari tarif × hari. Isi jumlah malam sesuai penginapan aktual; 0 malam berarti hotel Rp 0. Gunakan Referensi hotel/tol pada masing-masing peserta untuk mengambil harga rujukan (bukan pengganti bukti).</div><div id="travelCosts"></div></div></section>'+
 '<div class="wizard-footer"><button class="btn" type="button" data-act="wizardBack" id="wizardBack">‹ Kembali</button><div class="wizard-summary" id="wizardSummary"></div><div class="list-actions"><button id="wizardNext" class="btn primary" type="button" data-act="wizardNext">Lanjut ›</button><button id="saveDraftButton" type="submit" class="btn primary" disabled hidden>Simpan draft</button></div></div></form>');
 renderPicker();showWizard(draft.step);
}
function tripDays(){
 const f=$('tripForm');if(!f)return 0;const a=f.start.value,b=f.end.value,d=(Date.parse(b+'T00:00:00Z')-Date.parse(a+'T00:00:00Z'))/86400000+1;return Number.isFinite(d)&&d>0?d:0;
}
function showWizard(step){
 const f=$('tripForm');if(!f)return;draft.step=step;
 f.querySelectorAll('[data-step]').forEach(el=>el.hidden=Number(el.dataset.step)!==step);
 $('wizardSteps').innerHTML=['Kegiatan','Peserta','Biaya & simpan'].map((v,i)=>'<div class="step-tag '+(i===step?'current':i<step?'completed':'')+'"><i>'+(i<step?'✓':i+1)+'</i>'+esc(v)+'</div>').join('');
 $('wizardBack').textContent=step===0?'Batal':'‹ Kembali';$('wizardNext').hidden=step===2;$('saveDraftButton').hidden=step!==2;
 if(step===2){renderCosts();const a=S.data.master.activities.find(v=>v.id===f.elements.activityId.value),lead=participantDirectory().find(v=>v.id===draft.leadEmployeeId);
 $('wizardTripSummary').innerHTML=panel('Ringkasan pengajuan','<strong>'+esc(f.elements.namedItem('title').value)+'</strong><p class="sub">'+esc(f.origin.value+' → '+f.destination.value+(f.venue.value?' · '+f.venue.value:'')+' · '+f.start.value+' s.d. '+f.end.value)+'</p><div class="chips"><span class="badge">'+esc(a?.unit||'')+'</span><span class="badge">'+Object.keys(draft.participants).length+' peserta</span><span class="badge">'+tripDays()+' hari</span><span class="badge">Utama: '+esc(lead?.name||'Belum dipilih')+'</span></div>');
 }else updateParticipantHelp();
 const body=$('modalBody');if(body)body.scrollTop=0;
}
function validateWizardStep(step){
 const f=$('tripForm');if(step===0){
   const controls=f.querySelectorAll('[data-step="0"] input,[data-step="0"] select,[data-step="0"] textarea');
   for(const el of controls){if(!el.checkValidity()||(el.required&&String(el.value).trim()==='')){showWizard(0);el.focus();toast('Isi data kegiatan yang wajib: '+(el.validationMessage||el.name||'periksa formulir')+'.',true);return false;}}
   const days=tripDays(),year=String(S.data.year);
   if(days<1||days>60||!f.start.value.startsWith(year+'-')||!f.end.value.startsWith(year+'-')){showWizard(0);toast('Tanggal harus pada tahun anggaran '+year+' dan berdurasi 1–60 hari.',true);return false;}
 }
 if(step===1){
   syncDraftSelection();const count=Object.keys(draft.participants).length;
   if(count<1||count>40){showWizard(1);toast(count<1?'Pilih minimal satu pegawai aktif.':'Maksimum 40 peserta per pengajuan.',true);return false;}
   const overlaps=localConflicts();if(overlaps.length){showWizard(1);toast('Jadwal bertabrakan: '+overlaps.slice(0,4).join('; ')+'. Ubah jadwal atau peserta.',true);return false;}
   if(!draft.participants[draft.leadEmployeeId]){showWizard(1);toast('Pilih pegawai utama dari peserta terpilih.',true);return false;}
 }
 if(step===2){for(const el of f.querySelectorAll('[data-step="2"] input')){if((el.dataset?.money&&!validateMoney(el,false))||!el.checkValidity()){showWizard(2);toast('Periksa kembali isian biaya dan jumlah malam.',true);return false;}}
   readDraftCosts();const rate=S.data.master.rates.find(x=>x.id===f.rateId.value),days=tripDays();
   for(const [id,p] of Object.entries(draft.participants)){const issue=hotelIssue(p,days,rate?.hotelMax);if(issue){showWizard(2);void resolveHotelIssue(id,p,issue);return false;}}
 }
 return true;
}
function updateWizardSummary(){
 const f=$('tripForm');if(!f)return;
 const days=tripDays(),rate=S.data.master.rates.find(x=>x.id===f.rateId.value),count=Object.keys(draft.participants).length,total=Object.values(draft.participants).reduce((a,p)=>a+days*n(rate?.daily)+n(p.fuel)+n(p.toll)+n(p.other)+n(p.hotel),0);
 if($('durationLabel'))$('durationLabel').textContent=days?days+' hari · Uang harian '+rp(rate?.daily)+' per orang per hari':'Periksa tanggal berangkat dan kembali.';
 if($('wizardSummary'))$('wizardSummary').innerHTML=esc(count+' peserta · '+days+' hari')+'<br><b>'+esc(rp(total))+'</b>';
}
function renderSelectedChips(){
 const es=participantDirectory(),ids=Object.keys(draft.participants);
 if(!ids.includes(draft.leadEmployeeId))draft.leadEmployeeId=ids[0]||'';
 const choices=ids.map(id=>[id,es.find(e=>e.id===id)?.name||id]);
 if($('selectedChips'))$('selectedChips').innerHTML=ids.length?ids.map(id=>'<span class="selected-chip">'+esc(es.find(e=>e.id===id)?.name||id)+'<button type="button" aria-label="Hapus '+esc(es.find(e=>e.id===id)?.name||id)+'" data-act="removeParticipant" data-id="'+esc(id)+'">×</button></span>').join(''):'<span class="muted">Belum ada peserta terpilih.</span>';
 if($('leadPicker'))$('leadPicker').innerHTML=field('leadEmployeeId','Pegawai utama (pilih dari peserta terpilih)',draft.leadEmployeeId,'select',{options:choices.length?choices:[['','Pilih peserta dahulu']],required:true,disabled:!choices.length});
}

function readDraftCosts(){
 const box=$('travelCosts');if(!box)return;
 box.querySelectorAll('tr[data-employee]').forEach(tr=>{const id=tr.dataset.employee,cur=draft.participants[id];if(!cur)return;tr.querySelectorAll('input').forEach(x=>cur[x.name]=moneyKeys.has(x.name)?unmoney(x.value):x.value);});
}
function syncDraftSelection(){
 readDraftCosts();
 const f=$('tripForm');if(!f)return;
 const allowed=new Set(eligibleEmployees(f.elements.activityId.value).map(e=>e.id));
 const chosen=Object.fromEntries(Object.entries(draft.participants).filter(([id])=>allowed.has(id)));
 // Hanya kontrol pada daftar yang sedang terlihat diubah; pilihan dari bidang yang difilter tetap tersimpan.
 f.querySelectorAll('.pick').forEach(el=>{if(!allowed.has(el.value))return;if(el.checked)chosen[el.value]=chosen[el.value]||{};else delete chosen[el.value];});
 draft.participants=chosen;
}
function visiblePickerEmployees(){const f=$('tripForm');if(!f)return[];const q=String(draft.query||'').trim().toLowerCase();return eligibleEmployees(f.elements.activityId.value).filter(e=>(!draft.filter||sameUnit(e.unit,draft.filter))&&(!q||[e.name,e.position,e.unit].join(' ').toLowerCase().includes(q))).sort((a,b)=>String(a.unit).localeCompare(String(b.unit),'id')||a.name.localeCompare(b.name,'id'));}
function updateParticipantHelp(){
 const f=$('tripForm'),a=S.data.master.activities.find(x=>x.id===f.elements.activityId.value),es=eligibleEmployees(f.elements.activityId.value),count=Object.keys(draft.participants).length,help=$('participantHelp'),visible=visiblePickerEmployees();
 const units=new Set(es.filter(e=>draft.participants[e.id]).map(e=>unitKey(e.unit)));
 const unit=a?.unit||'belum dipilih',valid=count>=1&&count<=40&&es.length>0;
 $('saveDraftButton').disabled=!valid;
 help.className='notice'+(valid?'':' warning');
 renderSelectedChips();updateWizardSummary();
 if(!es.length){
   help.innerHTML='<strong>Belum ada pegawai aktif di direktori.</strong><br>'+esc(role('ADMIN')?'Tambahkan pegawai dari bidang atau sekretariat.':'Hubungi admin untuk memperbaiki Master Pegawai.');
 }else{
   help.innerHTML='<strong>'+esc(count)+' peserta dari '+esc(units.size)+' unit dipilih</strong> · '+esc(es.length)+' pegawai aktif tersedia<br>Penanggung jawab: '+esc(unit)+' · '+esc(visible.length)+' nama ditampilkan<br>'+esc(count>40?'Maksimum 40 peserta. Kurangi jumlah pilihan.':count===0?'Centang minimal satu peserta agar tombol Simpan draft aktif.':'Pilihan tetap tersimpan saat berganti filter bidang. Pilih pegawai utama, kemudian lanjut ke biaya.');
 }
 $('participantActions').innerHTML=btn('Muat ulang peserta','refreshPicker',{},'sm')+(role('ADMIN')?btn('＋ Tambah pegawai','addTripEmployee',{},'sm'):'')+(visible.length?btn('Pilih semua hasil filter','selectVisible',{},'sm'):'')+(count?btn('Kosongkan semua pilihan','clearPicker',{},'sm'):'');
}
function renderPickerList(){
 const es=visiblePickerEmployees();
 let last=null,html='';
 es.forEach(e=>{
  if(unitKey(e.unit)!==last){last=unitKey(e.unit);html+='<div class="muted" style="grid-column:1/-1;font-weight:700;border-bottom:1px solid var(--line);padding:4px 0">'+esc(e.unit||'Unit belum tercatat')+'</div>';}
  html+='<label><input type="checkbox" class="pick" value="'+esc(e.id)+'" '+(draft.participants[e.id]?'checked':'')+'><span>'+esc(e.name)+'<br><small class="muted">'+esc(e.position)+'</small></span></label>';
 });
 $('pickEmployees').innerHTML=html||'<span class="muted">Tidak ada nama yang sesuai dengan filter. Pilih Semua bidang/sekretariat atau ubah pencarian.</span>';
}
function renderPicker(){
 const f=$('tripForm');if(!f)return;const es=eligibleEmployees(f.elements.activityId.value);
 draft.participants=Object.fromEntries(Object.entries(draft.participants).filter(([id])=>es.some(e=>e.id===id)));
 const units=directoryUnits();
 if(draft.filter&&!units.some(v=>sameUnit(v,draft.filter)))draft.filter='';
 $('pickerFilters').innerHTML=selectHtml('pickerUnit',[['','Semua bidang/sekretariat'],...units.map(v=>[v,v])],draft.filter)+'<input id="pickerQuery" placeholder="Cari nama, jabatan, atau unit…" value="'+esc(draft.query)+'" autocomplete="off">';
 renderPickerList();renderCosts();
}
function rememberTrip(){
 const f=$('tripForm');syncDraftSelection();
 return {trip:{...formData(f),id:draft.id,revision:draft.revision,leadEmployeeId:draft.leadEmployeeId},parts:Object.entries(draft.participants).map(([id,p])=>({...p,employeeId:id})),master:S.master,picker:{filter:draft.filter,query:draft.query,step:draft.step}};
}
function restoreTrip(saved){resumeDraft=null;S.master=saved.master;tripForm(saved.trip,saved.parts,saved.picker||{});}
function hotelIssue(p,days,rateMax){
 const nights=Number(p.nights??0),hotel=n(p.hotel),max=n(rateMax),limit=Math.max(0,days-1);
 if(!Number.isInteger(nights)||nights<0||nights>limit)return{message:'Jumlah malam harus 0 sampai '+limit+' malam.',needed:0,canSet:false};
 if(hotel>nights*max){const needed=max>0?Math.ceil(hotel/max):0;return{message:'Biaya hotel '+rp(hotel)+' dengan '+nights+' malam. Batas '+rp(max)+' per malam × '+nights+' = '+rp(nights*max)+'. Maksimal '+limit+' malam dalam perjalanan '+days+' hari.',needed,canSet:needed>0&&needed<=limit};}
 return null;
}
async function resolveHotelIssue(id,p,issue){
 const name=participantDirectory().find(e=>e.id===id)?.name||'Peserta';
 if(issue.canSet){
   const r=await confirmBox(name+' — '+issue.message+'\n\nJika benar menginap '+issue.needed+' malam sesuai bukti, pilih konfirmasi. Jika tidak menginap, pilih Koreksi manual dan isi biaya hotel Rp 0.',{title:'Konfirmasi jumlah malam',accept:'Ya, benar '+issue.needed+' malam',cancel:'Koreksi manual'});
   if(r&&$('tripForm')&&draft.participants[id]===p){p.nights=String(issue.needed);renderCosts();toast('Jumlah malam diperbarui. Periksa seluruh peserta, lalu klik Simpan draft kembali.');}
 }else await showNotice(name+' — '+issue.message+'\n\nKoreksi jumlah malam/biaya atau pilih standar tarif resmi yang sesuai. Nominal tidak dapat dipaksa melewati batas.',{kind:'error',title:'Biaya penginapan belum sesuai',accept:'Kembali koreksi'});
 const rows=$('travelCosts')?.querySelectorAll('tr[data-employee]');if(rows){const tr=Array.from(rows).find(x=>x.dataset.employee===id);tr?.querySelector('input[name="nights"]')?.focus();}
}
function renderCosts(){
 const f=$('tripForm'),rate=S.data.master.rates.find(x=>x.id===f.rateId.value),a=f.start.value,b=f.end.value,days=Math.max(0,Math.round((Date.parse(b+'T00:00:00Z')-Date.parse(a+'T00:00:00Z'))/86400000)+1)||0;let total=0;
 const rows=Object.entries(draft.participants).map(([id,p])=>{const emp=participantDirectory().find(x=>x.id===id),uh=days*n(rate?.daily),sum=uh+n(p.fuel)+n(p.toll)+n(p.other)+n(p.hotel);total+=sum;
   return '<tr data-employee="'+esc(id)+'"><td>'+esc(emp?.name)+'<br><small class="muted">'+esc(emp?.unit||'')+'</small></td><td>'+esc(days)+' / '+esc(rp(uh))+'</td>'+['nights','fuel','toll','other','hotel'].map(k=>'<td>'+(k==='nights'?'<input class="moneyInput nights-input" aria-label="Jumlah malam" type="number" min="0" step="1" name="nights" value="'+esc(p[k]??0)+'" max="'+Math.max(0,days-1)+'" required>':moneyInput(k,p[k]??0)+(k==='hotel'?'<small class="hotel-limit" data-hotel-limit> </small>'+btn('Referensi hotel','refPick',{id,kind:'hotelRefs'},'sm ref-mini'):k==='toll'?btn('Referensi tol PP','refPick',{id,kind:'tollRefs'},'sm ref-mini'):''))+'</td>').join('')+'<td>'+esc(rp(sum))+'</td></tr>';
 });
 $('travelCosts').innerHTML='<div class="tablewrap"><table><thead><tr>'+['Nama','Hari / UH','Malam','BBM','Tol','Transport lain','Hotel','Estimasi'].map(x=>'<th>'+x+'</th>').join('')+'</tr></thead><tbody>'+rows.join('')+'</tbody></table></div><p><b>Estimasi: <span id="draftTotal">'+esc(rp(total))+'</span></b></p>';
 updateParticipantHelp();updateHotelLimits();
}
function updateHotelLimits(){const f=$('tripForm'),box=$('travelCosts');if(!f||!box)return;const rate=S.data.master.rates.find(x=>x.id===f.rateId.value),days=tripDays();box.querySelectorAll('tr[data-employee]').forEach(tr=>{const p=draft.participants[tr.dataset.employee];if(!p)return;const limit=tr.querySelector('[data-hotel-limit]'),inp=tr.querySelector('input[name="hotel"]'),issue=hotelIssue(p,days,rate?.hotelMax);if(limit){limit.textContent=issue?'Periksa malam / biaya hotel':'Batas '+rp(n(p.nights)*n(rate?.hotelMax));limit.classList.toggle('error',!!issue);}if(inp)inp.classList.toggle('hotel-invalid',!!issue);});}
function updateDraftTotal(){readDraftCosts();const f=$('tripForm');if(!f)return;const rate=S.data.master.rates.find(x=>x.id===f.rateId.value),days=Math.max(0,Math.round((Date.parse(f.end.value+'T00:00:00Z')-Date.parse(f.start.value+'T00:00:00Z'))/86400000)+1)||0;let t=0;f.querySelectorAll('tr[data-employee]').forEach(tr=>{const p=draft.participants[tr.dataset.employee],v=days*n(rate?.daily)+n(p.fuel)+n(p.toll)+n(p.other)+n(p.hotel);t+=v;tr.lastElementChild.textContent=rp(v);});if($('draftTotal'))$('draftTotal').textContent=rp(t);updateWizardSummary();updateHotelLimits();}
// ================= DETAIL / SPJ / ARSIP ==================
async function openTrip(id,tab='info',file=''){
 S.detail=await call('detail',{id});S.tab=tab;renderDetail();
 if(file){const f=S.detail.files.find(x=>x.id===file);if(f){S.tab='docs';renderDetail();toast('Dokumen terpilih: '+f.name+' — klik Unduh pada baris yang sesuai.');setTimeout(()=>document.getElementById('file_'+file)?.scrollIntoView({block:'center'}),80);}else toast('Dokumen tidak ditemukan pada perjalanan ini.',true);}
}
function renderDetail(){
 const d=S.detail,t=d.trip,ps=d.participants,edit=!d.crossUnitGuest&&role('ADMIN','OPERATOR','PEGAWAI')&&(S.data.user.role!=='PEGAWAI'||t.creator===S.data.user.email);
 const tabs=[['info','Ringkasan'],...(!d.crossUnitGuest?[['workspace','Review 360°']]:[]),['numbers','Nomor surat'],['actual','Realisasi & SPJ'],['docs','Dokumen & SRIKANDI'],['checklist','Checklist SPJ'],...(role('PEGAWAI')?[]:[['bpkDetail','Data BPK']]),...(superRole()?[['correction','Koreksi Super Admin']]:[])];
 modal('Detail perjalanan','<div class="panel"><h3>'+esc(t.title)+'</h3><p>'+esc(t.origin+' → '+t.destination+' · '+t.start+' – '+t.end)+'</p><div class="chips">'+badge(t.status)+' <span class="badge">Rev '+esc(t.revision)+'</span><span class="badge">Penanggung jawab: '+esc(t.unit)+'</span></div>'+(d.crossUnitGuest?'<div class="notice">Penugasan lintas unit · Hanya data dan arsip penugasan Anda yang ditampilkan.</div>':'')+'<p class="muted">Tempat kegiatan: '+esc(t.venue||'-')+' · Pegawai utama: '+esc(ps.find(p=>p.employeeId===t.leadEmployeeId)?.name||'Belum tercatat')+'</p>'+(!d.crossUnitGuest?'<p class="muted">Dasar surat: '+esc(t.basis||'-')+' · Catatan: '+esc(t.note||'-')+'</p>':'')+'</div><div class="tabs">'+tabs.map(([k,label])=>btn(label,'detailTab',{key:k},S.tab===k?'active':'')).join('')+'</div>'+(
 S.tab==='workspace'?v7WorkspaceTab():S.tab==='info'?infoTab(t,ps,edit):S.tab==='numbers'?numbersTab(t,ps):S.tab==='actual'?actualTab(t,ps,edit):S.tab==='docs'?docsTab(t,ps,d.files):S.tab==='checklist'?checklistTab(t,d.checklist||[]):S.tab==='correction'&&superRole()?correctionTab(t,ps,d.correction):bpkDetailTab(t,ps,d.bpk)));
 if(S.tab==='workspace')void v7LoadWorkspace();
}
function correctionTab(t,ps,policy={}){
 if(!superRole())return panel('Koreksi','Hak akses tidak tersedia.');
 const flags=policy||{},allowNo=['APPROVED','SPJ','FINISHED','CANCELLED'].includes(t.status);
 const fs=[['title','Maksud tugas','textarea'],['venue','Tempat kegiatan'],['basis','Dasar surat / undangan','textarea'],['transportMode','Alat angkut'],['costLevel','Tingkat biaya SPPD'],['sppdCode','Kode SPPD'],['note','Catatan','textarea']];
 if(allowNo)fs.push(['stNo','Nomor resmi SPT'],['issueDate','Tanggal surat','date']);
 const editRows=ps.map((p,i)=>'<details class="correction-person" id="correction_'+esc(p.id)+'" '+(ps.length===1?'open':'')+'><summary>'+esc((i+1)+'. '+p.name+' — '+(p.sppdNo||'Belum bernomor'))+'</summary><div class="fields">'+[['name','Nama'],['nip','NIP'],['rank','Pangkat / golongan'],['position','Jabatan'],['employeeUnit','Unit asal'],...(allowNo?[['sppdNo','Nomor SPPD']]:[])].map(([k,label])=>field('p_'+p.id+'_'+k,label,p[k]||'','text',{required:['name','position'].includes(k)})).join('')+'</div></details>').join('');
 return panel('Koreksi data perjalanan','<div class="notice warning">Koreksi hanya untuk pembetulan administrasi sesuai bukti. Nomor/identitas/data dokumen lama tetap di arsip; status SRIKANDI harus diverifikasi ulang bila ada perubahan. Untuk perubahan jadwal, peserta, kegiatan/DPA atau rencana biaya, gunakan edit draft atau buka kembali rencana jika memenuhi syarat.</div><form id="superCorrectForm"><div class="fields">'+fs.map(([k,label,type='text'])=>field(k,label,t[k]||'',type,{wide:type==='textarea',required:k==='title'})).join('')+field('leadEmployeeId','Pegawai utama',t.leadEmployeeId||ps[0]?.employeeId||'','select',{options:ps.map(p=>[p.employeeId,p.name]),required:true})+'</div><h3 style="margin-top:18px">Identitas / nomor per peserta (klik untuk buka)</h3>'+editRows+'<div class="formActions"><button class="btn primary" type="submit">Simpan koreksi</button></div></form>')+
 panel('Koreksi status dan biaya','<div class="toolbar">'+(t.status==='DRAFT'?btn('Edit rencana / jadwal','editTrip',{},'sm'):flags.canReopenPlan?btn('Buka kembali sebagai draft','superReopen',{mode:'plan'},'sm'):'')+(flags.canReopenSpj?btn('Buka kembali SPJ','superReopen',{mode:'spj'},'danger'):'')+(['APPROVED','SPJ'].includes(t.status)?btn('Edit realisasi / pembayaran','detailTab',{key:'actual'},'sm'):'')+'</div><p class="muted">Buka ulang rencana hanya jika belum ada nomor surat, arsip, laporan, realisasi, BPK atau pembayaran. Buka ulang SPJ mempertahankan biaya lama dan pembayaran; verifikasi dan finalisasi ulang diperlukan. Data historis, ID, kolom relasi dan audit tidak dapat diubah langsung.</p>');
}
function infoTab(t,ps,edit){
 const rows=ps.map(x=>{const v=costs(x,false);return[participantName(x),esc(x.position),esc(x.days),esc(rp(v.daily)),esc(rp(v.transport)),esc(rp(v.hotel)),esc(rp(v.total))];});
 const canApprove=role('ADMIN','APPROVER'),actions=[];if(!S.detail.crossUnitGuest){actions.push(btn('Tracking & pemeriksaan SPJ','v615Track',{id:t.id},'sm'));if(canCreate())actions.push(btn('Salin kegiatan ke draft baru','v615Duplicate',{},'sm'));}if(superRole())actions.push(btn('Koreksi Super Admin','detailTab',{key:'correction'},'sm'));
 if(t.status==='DRAFT'&&edit){actions.push(btn('Edit draft','editTrip',{},'sm'),btn('Ajukan persetujuan','transition',{transition:'submit'},'primary'));}
 if(t.status==='SUBMITTED'&&canApprove){actions.push(btn('Setujui','transition',{transition:'approve'},'positive'),btn('Kembalikan untuk revisi','transition',{transition:'return'}));}
 if(t.status==='APPROVED'&&edit)actions.push(btn('Ajukan SPJ','transition',{transition:'spj'},'primary'));
 if(t.status==='SPJ'&&role('ADMIN','FINANCE'))actions.push(btn('Finalisasi SPJ','transition',{transition:'finish'},'positive'),btn('Kembalikan SPJ','transition',{transition:'spjReturn'}));
 if((t.status==='DRAFT'&&edit)||(['SUBMITTED','APPROVED'].includes(t.status)&&canApprove))actions.push(btn('Batalkan','transition',{transition:'cancel'},'danger'));
 if(canDeleteTrip(t))actions.push(btn('Hapus draft / batal','deleteTrip',{id:t.id},'danger'));
 return panel('Peserta dan rencana biaya',table(['Nama','Jabatan','O/H','UH','Transport','Hotel','Jumlah'],rows)+'<p><b>Total rencana '+esc(rp(ps.reduce((a,p)=>a+costs(p).total,0)))+'</b></p>')+panel('Tindakan workflow','<div class="toolbar">'+(actions.join('')||'Tidak ada tindakan pada status/hak akses ini.')+'</div><p class="muted">Persetujuan aplikasi tidak menggantikan pengesahan naskah dinas resmi. Periksa kelengkapan nomor, biaya, dan bukti.</p>');
}
function numbersTab(t,ps){
 if(superRole()&&['APPROVED','SPJ','FINISHED','CANCELLED'].includes(t.status))return panel('Nomor resmi SPT dan SPPD','<p>'+esc(t.stNo||'Belum bernomor')+' · '+esc(t.issueDate||'Belum bertanggal')+'</p>'+table(['Peserta','Nomor SPPD'],ps.map(p=>[esc(p.name),esc(p.sppdNo||'Belum bernomor')]))+btn('Isi / koreksi nomor resmi','detailTab',{key:'correction'},'primary'));
 const allowed=role('ADMIN','OPERATOR','APPROVER')&&['APPROVED','SPJ'].includes(t.status);
 return panel('Nomor resmi SPT dan SPPD','<form id="numberForm"><div class="fields">'+field('stNo','Nomor Surat Tugas',t.stNo,'text',{disabled:!allowed})+field('issueDate','Tanggal penerbitan',t.issueDate,'date',{disabled:!allowed})+'</div><br>'+ps.map(p=>field('sppd_'+p.id,'SPPD · '+p.name,p.sppdNo,'text',{disabled:!allowed})).join('')+'<div class="formActions">'+(allowed?'<button class="btn primary">Simpan nomor resmi</button>':'')+'</div></form><p class="muted">Nomor bersumber dari mekanisme resmi instansi/SRIKANDI. Aplikasi tidak menerbitkan penomoran resmi sendiri.</p>');
}
function actualTab(t,ps,edit){
 const editActual=(edit||role('FINANCE'))&&t.status==='APPROVED',editPaid=role('ADMIN','FINANCE')&&['APPROVED','SPJ'].includes(t.status);
 const rows=ps.map(p=>['<strong>'+esc(p.name)+'</strong><span class="muted">Rencana '+esc(rp(costs(p).total))+'</span>',...['actualDaily','actualFuel','actualToll','actualOther','actualHotel','paid'].map(k=>moneyInput(k+'_'+p.id,p[k]===''?(editActual&&k!=='paid'?p[k.replace('actual','')[0].toLowerCase()+k.replace('actual','').slice(1)]||0:0):p[k],!(k==='paid'?editPaid:editActual))),p.actualDaily===''?'Belum diisi':esc(rp(costs(p,true).total)),p.actualDaily===''?'—':esc(rp(n(p.paid)-costs(p,true).total))]);
 return panel('Realisasi per peserta','<form id="actualForm"><div class="notice">Isian pertama menampilkan rencana sebagai usulan realisasi; sesuaikan dengan bukti asli. Keuangan mengisi jumlah pembayaran akhir. Selisih = dibayar − realisasi.</div>'+table(['Peserta','UH','BBM','Tol','Transport lain','Hotel','Dibayar','Realisasi tersimpan','Selisih'],rows)+'<br>'+'<p class="muted">Laporan perjalanan diunggah melalui tab Review 360°. '+(t.report?'Teks historis dipertahankan.':'')+'</p>'+btn('Upload / lihat laporan','detailTab',{key:'workspace'},'sm')+'<div class="formActions">'+(editActual||editPaid?'<button class="btn primary">Simpan realisasi/pembayaran</button>':'')+'</div></form><p class="muted">Sebelum ajukan SPJ, unggah bukti melalui tab Dokumen. Finalisasi hanya jika seluruh selisih sudah selesai dan pembayaran sesuai realisasi.</p>');
}
function docsTab(t,ps,files){
 const allowed=['APPROVED','SPJ','FINISHED'].includes(t.status),uploads=allowed&&role('ADMIN','OPERATOR','APPROVER','FINANCE','PEGAWAI')&&(S.data.user.role!=='PEGAWAI'||t.creator===S.data.user.email);
 const kinds=[['SPT','Surat Tugas — template SRIKANDI'],['SPPD','SPPD depan & belakang — template SRIKANDI (per peserta)'],['RINCIAN','Rincian biaya / SPPD rampung (per peserta)'],['RIIL','Daftar pengeluaran riil (per peserta, usulan)'],['PENERIMAAN_RIIL','Daftar penerimaan riil (per peserta)'],['PENERIMAAN_ROMBONGAN','Daftar penerimaan riil (rombongan)'],['NOMINATIF','Daftar nominatif'],['CHECKLIST','Checklist SPJ']];
 let h=v6OfficialPanel(t,ps)+v64SignerPanel(t,ps)+(allowed&&!role('VIEWER','HEAD')&&!S.detail.crossUnitGuest?panel('Buat dokumen','<form id="docsForm"><div class="fields">'+field('kind','Jenis dokumen','SPT','select',{options:kinds})+field('participantId','Peserta (wajib untuk dokumen individu)','','select',{options:[['','Rombongan / tidak ada'],...ps.map(x=>[x.id,x.name])]})+field('format','Format','DOCX','select',{options:[['PDF','PDF'],['DOCX','Word (.docx)'],['XLSX','Excel (.xlsx) — Rincian Riil']] })+'</div><div class="formActions">'+btn('Pratinjau PDF','previewDoc')+'<button class="btn primary">Arsipkan & unduh</button></div></form><p class="muted">SPT dan SPPD selalu mempertahankan empat placeholder SRIKANDI, termasuk pada Word/PDF. Pilih Word (.docx) untuk unggah ke SRIKANDI; PDF hanya draf cetak. PDF resmi bertanda tangan hanya diterima dari SRIKANDI. Setelah nomor dan TTE resmi diterbitkan, kembali ke Terima PDF resmi. Dokumen pendukung memakai nomor yang tercatat. Dokumen keluaran E-SPPD bukan dokumen bertanda tangan resmi. Pratinjau PDF menggunakan master Word aktif melalui konversi Google Drive; tata letak dapat bergeser. Excel mengikuti sheet RINCIAN RIIL.</p>'):'<div class="notice">'+esc(S.detail.crossUnitGuest?'Dokumen penugasan diterbitkan unit penanggung jawab. Unduh arsip yang sudah tersedia.':allowed?'Akses baca arsip.':'Dokumen tersedia setelah pengajuan disetujui.')+'</div>');
 if(allowed&&canIssue(t)&&!S.detail.crossUnitGuest)h+=v64GeneratePanel(t,ps);
 if(uploads)h+=panel('Unggah dokumen/bukti','<form id="uploadForm"><div class="fields">'+field('kind','Jenis arsip','BUKTI','select',{options:[['BUKTI','Bukti SPJ umum'],['BUKTI_SPM','Dokumen SPM'],['BUKTI_TIKET','Tiket / boarding pass'],['BUKTI_HOTEL','Invoice hotel'],['BUKTI_TRANSPORT','Bukti BBM/tol/transport'],['BUKTI_KUITANSI','Kuitansi'],['BUKTI_LAPORAN','Laporan hasil/foto'],['LAINNYA','Dokumen lain']]})+field('participantId','Terkait peserta','','select',{options:[['','Bersama/rombongan'],...ps.map(p=>[p.id,p.name])]})+'<div class="field wide"><label>File asli (PDF/JPG/PNG, maksimum 5 MiB) — pada HP pilih kamera jika tersedia</label><input name="file" type="file" accept=".pdf,.jpg,.jpeg,.png" required></div></div><div class="formActions"><button class="btn primary">Unggah ke Drive privat</button></div></form>');
 if(allowed&&role('ADMIN','OPERATOR','APPROVER'))h+=panel('Status pengiriman / arsip sebelumnya','<form id="srikandiForm"><div class="fields">'+field('no','Nomor referensi naskah',t.srikandiNo||'')+field('status','Status manual',t.srikandiStatus||'BELUM','select',{options:[['BELUM','Belum diunggah'],['DIUNGGAH','Telah diunggah'],['DISAHKAN','Disahkan (seluruh naskah resmi tercatat / arsip lama)']]})+'</div><div class="formActions"><button class="btn primary">Simpan status SRIKANDI</button></div></form><p class="muted">Gunakan status ini untuk pencatatan pengiriman/arsip lama. Status lengkap V6 ditetapkan setelah PDF SPT dan SPPD setiap peserta tercatat. E-SPPD tidak mengakses API atau memvalidasi TTE secara kriptografis.</p>');
 h+=panel('Arsip digital',v64BatchTools('archive',files.length)+'<div class="tablewrap batch-choices"><table><thead><tr><th>Pilih</th><th>File</th><th>Jenis</th><th>Peserta</th><th>Waktu/Revisi</th><th>Ukuran</th><th></th></tr></thead><tbody>'+ (files.length?files.map(f=>'<tr id="file_'+esc(f.id)+'"><td><input type="checkbox" data-v64-archive="'+esc(f.id)+'" aria-label="Pilih '+esc(f.name)+'"></td><td>'+esc(f.name)+'</td><td>'+esc(f.kind)+'</td><td>'+esc(ps.find(p=>p.id===f.participantId)?.name||'Rombongan')+'</td><td>'+esc(f.created)+'<br><small>Rev '+esc(f.revision)+'</small></td><td>'+esc(Math.round(n(f.size)/1024))+' KB</td><td>'+(f.mime==='application/pdf'?btn('Lihat PDF','previewArchive',{id:f.id},'sm')+' ':'')+btn('Unduh','download',{id:f.id},'sm')+(role('ADMIN')&&t.status==='APPROVED'&&t.srikandiStatus!=='DISAHKAN'&&f.kind!=='FINAL_SRIKANDI'?btn('Hapus indeks','deleteArchive',{id:f.id},'danger sm'):'')+'</td></tr>').join(''):'<tr><td colspan="7" class="empty">Belum ada dokumen.</td></tr>')+'</tbody></table></div>');
 return h;
}
const BPK_GROUPS=[
 ['Identitas & SPM',[['namePlain','Nama lengkap tanpa gelar'],['grade','Gol/Eselon'],['spmNo','Nomor SPM'],['spmDate','Tanggal SPM','date']]],
 ['Klasifikasi rincian biaya',[['meeting','UH paket meeting (bagian UH)','number'],['representation','Uang representasi (bagian UH)','number'],['taxi','Taksi (bagian transport lain)','number'],['rental','Sewa kendaraan (bagian transport lain)','number']]],
 ['Penginapan',[['hotelName','Nama hotel'],['room','Nomor kamar'],['invoice','Nomor invoice'],['checkIn','Check-in','date'],['checkOut','Check-out','date'],['hotelDays','Lama (malam)','number'],['hotelRate','Harga/malam','number'],['hotelAmount','Jumlah hotel','number']]],
 ['Berangkat',[['outMode','Pesawat / KA / moda'],['outTicket','Nomor tiket'],['outBooking','Kode booking'],['outFlight','Nomor flight/kereta'],['outDate','Tanggal','date'],['outOrigin','Asal'],['outDest','Tujuan'],['outPrice','Harga tiket','number']]],
 ['Kembali',[['inMode','Pesawat / KA / moda'],['inTicket','Nomor tiket'],['inBooking','Kode booking'],['inFlight','Nomor flight/kereta'],['inDate','Tanggal','date'],['inOrigin','Asal'],['inDest','Tujuan'],['inPrice','Harga tiket','number']]]
];
function bpkDetailTab(t,ps,rs){
 const allow=role('ADMIN','OPERATOR','FINANCE')&&['APPROVED','SPJ','FINISHED'].includes(t.status)&&!(t.status==='FINISHED'&&role('OPERATOR'));
 return panel('Data pengawasan per peserta','<div class="notice">Komponen paket meeting/representasi/taksi/sewa merupakan rincian dari biaya aktual yang sudah tersimpan, bukan tambahan. Isi sesuai bukti. Nomor tiket dan booking hanya untuk pengguna berwenang.</div>'+table(['Nama','SPM','Hotel','Tiket',''],ps.map(p=>{const r=rs.find(z=>z.participantId===p.id)||{};return[esc(p.name),esc(r.spmNo||'-'),esc(r.hotelName||'-'),esc(r.outTicket||'-')+' / '+esc(r.inTicket||'-'),btn(allow?'Isi / edit':'Lihat','editBpk',{id:p.id},'sm')];})));
}
function bpkForm(pid){
 const d=S.detail,t=d.trip,p=d.participants.find(x=>x.id===pid),r=d.bpk.find(x=>x.participantId===pid)||{};
 const allow=role('ADMIN','OPERATOR','FINANCE')&&['APPROVED','SPJ','FINISHED'].includes(t.status)&&!(t.status==='FINISHED'&&role('OPERATOR'));
 modal('Data BPK · '+p.name,'<div class="notice">Realisasi UH '+esc(rp(p.actualDaily))+' · Transport lain '+esc(rp(p.actualOther))+' · Hotel '+esc(rp(p.actualHotel))+'</div><form id="bpkForm" data-id="'+esc(pid)+'">'+BPK_GROUPS.map(([label,fs])=>panel(label,'<div class="fields">'+fs.map(([k,v,type='text'])=>field(k,v,r[k]??(type==='number'?0:''),type,{disabled:!allow,min:type==='number'?0:undefined})).join('')+'</div>')).join('')+'<div class="formActions">'+btn('Kembali','detailTab',{key:'bpkDetail'})+(allow?'<button class="btn primary">Simpan data BPK</button>':'')+'</div></form>');
}
function bpkPage(){
 const from=S.from||S.data.year+'-01-01',to=S.to||S.data.year+'-12-31',r=S.bpk;
 let h=heading('Rekap BPK / Auditor','Rekap belanja perjalanan dinas sesuai struktur form pemeriksaan',btn('Unduh Excel 43+ kolom','exportBpk',{},'primary'))+panel('Periode dan unit','<div class="toolbar"><label>Awal <input type="date" id="bpkFrom" value="'+esc(from)+'"></label><label>Akhir <input type="date" id="bpkTo" value="'+esc(to)+'"></label>'+selectHtml('unit',unitOptions(),S.unit)+btn('Tampilkan rekap','loadBpk')+'</div><p class="muted">Periode berdasarkan tanggal berangkat; laporan menampilkan status dan peringatan kelengkapan. Excel memiliki dua sheet: Rekap BPK dan Indeks Dokumen dengan hyperlink.</p>');
 if(r){let rows=r.rows;h+='<div class="grid">'+metric('Baris peserta',rows.length)+metric('Pembayaran tercatat',rp(rows.reduce((a,x)=>a+x.paid,0)))+metric('Realisasi tercatat',rp(rows.reduce((a,x)=>a+x.total,0)))+metric('Baris perlu cek',rows.filter(x=>x.flags.length).length)+'</div><br>'+panel('Rekap peserta',table(['No ST / SPPD','Peserta','Tujuan/tanggal','SPM','Dibayar','Realisasi','Status','Kelengkapan','Arsip'],rows.map(x=>[esc(x.stNo||'-')+'<br>'+esc(x.sppdNo||'-'),esc(x.name)+'<br><small class="muted">'+esc(x.employeeUnit||'Belum tercatat')+'</small>',esc(x.destination)+'<br>'+esc(x.start+' – '+x.end),esc(x.spmNo||'-')+'<br>'+esc(x.spmDate||''),esc(rp(x.paid)),esc(rp(x.total)),badge(x.status),x.flags.length?'<span class="red">'+esc(x.flags.join('; '))+'</span>':'<span class="good">Cek lengkap</span>',btn('Buka '+x.files.length+' arsip','openDocs',{id:x.tripId},'sm')+(superRole()?btn('Edit rincian BPK','openBpk',{id:x.tripId,part:x.participantId},'sm')+btn('Koreksi','openCorrection',{id:x.tripId,part:x.participantId},'sm'):'')])));}
 return h;
}
function bpkParams(){return{year:S.data.year,unit:$('unit')?.value||S.unit,from:$('bpkFrom')?.value||S.from||S.data.year+'-01-01',to:$('bpkTo')?.value||S.to||S.data.year+'-12-31'};}
function downloadBlob(data){
 const url=URL.createObjectURL(base64Blob(data)),a=document.createElement('a');a.href=url;a.download=data.name;document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),30000);
}
let previewState=null;
// UI hotfix: render one page at a time; cancel/dispose every previous PDF on navigation.
function releasePreview(){
 const state=previewState;previewState=null;if(!state)return;
 state.closed=true;
 if(state.renderTask){try{state.renderTask.cancel();}catch(_){}}
 if(state.loadingTask){try{Promise.resolve(state.loadingTask.destroy()).catch(()=>{});}catch(_){}}
 if(state.canvas){state.canvas.width=0;state.canvas.height=0;}
}
function bytesFromBase64(data){
 const raw=atob(data),arr=new Uint8Array(raw.length);for(let i=0;i<raw.length;i++)arr[i]=raw.charCodeAt(i);
 return arr;
}
function base64Blob(data){return new Blob([bytesFromBase64(data.base64)],{type:data.mime||'application/octet-stream'});}
function viewerActive(state){return previewState===state&&!state.closed;}
function pdfStatus(state,message,error=false){
 if(!viewerActive(state))return;
 const el=$('pdfStatus');if(!el)return;
 el.textContent=message;el.classList.toggle('is-error',error);el.hidden=!message;
}
function syncPdfButtons(state){
 if(!viewerActive(state))return;
 const ready=!!state.pdf&&!state.busy;
 $('pdfPrev').disabled=!ready||state.page<=1;
 $('pdfNext').disabled=!ready||state.page>=state.pdf.numPages;
 $('pdfFit').disabled=!ready;
 $('pdfZoomIn').disabled=!ready||state.zoom>=2;
 $('pdfZoomOut').disabled=!ready||state.zoom<=0.65;
 $('pdfPageLabel').textContent=state.pdf?'Hal. '+state.page+' / '+state.pdf.numPages:'Memuat…';
 $('pdfZoomLabel').textContent=Math.round(state.zoom*100)+'%';
 const pages=$('pdfPageNumbers');if(pages){pages.innerHTML=state.pdf?v64PageButtons(state.page,state.pdf.numPages,!ready):'';}
 const jump=$('pdfJump');if(jump){jump.disabled=!ready;jump.max=state.pdf?.numPages||1;jump.value=state.page;}
 const go=$('pdfJumpGo');if(go)go.disabled=!ready;
}
let v63PdfEnginePromise=null;
function v63InjectModule(source,id){
 return new Promise((resolve,reject)=>{
  const script=document.createElement('script');script.type='module';script.id=id;script.textContent=source;
  script.onload=()=>resolve();script.onerror=()=>{script.remove();reject(Error('Mesin PDF lokal tidak dapat dimuat.'));};
  document.head.appendChild(script);
 });
}
function v63EnsurePdfEngine(){
 if(globalThis.pdfjsLib?.getDocument&&globalThis.pdfjsWorker?.WorkerMessageHandler)return Promise.resolve(globalThis.pdfjsLib);
 if(v63PdfEnginePromise)return v63PdfEnginePromise;
 v63PdfEnginePromise=(async()=>{
  const engine=await call('pdfEngine');if(!engine?.worker||!engine?.viewer)throw Error('Pasang PdfEngine.html dari paket V6.7.');
  if(!globalThis.pdfjsWorker?.WorkerMessageHandler)await v63InjectModule(engine.worker,'pdfjs-local-worker');
  if(!globalThis.pdfjsLib?.getDocument)await v63InjectModule(engine.viewer,'pdfjs-local-viewer');
  if(!globalThis.pdfjsLib?.getDocument||!globalThis.pdfjsWorker?.WorkerMessageHandler)throw Error('Mesin PDF tidak tersedia.');
  return globalThis.pdfjsLib;
 })().catch(e=>{v63PdfEnginePromise=null;throw e;});
 return v63PdfEnginePromise;
}
async function waitLocalPdfEngine(state){
 if(!viewerActive(state))return null;
 const lib=await v63EnsurePdfEngine();return viewerActive(state)?lib:null;
}
async function loadPdfViewer(state){
 try{
  pdfStatus(state,'Menyiapkan penampil PDF…');syncPdfButtons(state);
  const lib=await waitLocalPdfEngine(state);if(!lib||!viewerActive(state))return;
  // The inline WorkerMessageHandler allows PDF.js to use its in-process worker;
  // this avoids loading a separate worker URL or a browser PDF plugin.
  const arr=bytesFromBase64(state.data.base64);
  if(arr.length<5||String.fromCharCode(...arr.subarray(0,5))!=='%PDF-')throw Error('Data yang diterima bukan PDF valid.');
  state.loadingTask=lib.getDocument({data:arr,useSystemFonts:true,useWorkerFetch:false,useWasm:false,isEvalSupported:false,enableXfa:false});
  state.pdf=await state.loadingTask.promise;if(!viewerActive(state))return;
  state.busy=false;await renderPdfPage(state);
 }catch(error){
  if(!viewerActive(state))return;state.busy=false;state.pdf=null;
  pdfStatus(state,'Pratinjau tidak dapat dimuat. '+(error?.message||'Format PDF tidak didukung.')+' Gunakan tombol Unduh PDF, lalu buka file di Chrome atau pembaca PDF.',true);syncPdfButtons(state);
 }
}
async function renderPdfPage(state){
 if(!viewerActive(state)||!state.pdf||state.busy)return;
 state.busy=true;syncPdfButtons(state);pdfStatus(state,'Merender halaman '+state.page+'…');
 let canvas=null;
 try{
  const page=await state.pdf.getPage(state.page);if(!viewerActive(state))return;
  const container=$('pdfViewport');container.hidden=false;
  const unscaled=page.getViewport({scale:1});
  const area=Math.max(220,container.clientWidth-36),fit=Math.min(2,area/Math.max(1,unscaled.width));
  const scale=fit*state.zoom;
  const viewport=page.getViewport({scale});
  const desired=Math.min(2,window.devicePixelRatio||1);
  const maxArea=5500000,maxDimension=4096;
  const pixelRatio=Math.min(desired,Math.sqrt(maxArea/Math.max(1,viewport.width*viewport.height)),maxDimension/Math.max(1,viewport.width),maxDimension/Math.max(1,viewport.height));
  const width=Math.max(1,Math.floor(viewport.width*pixelRatio)),height=Math.max(1,Math.floor(viewport.height*pixelRatio));
  canvas=document.createElement('canvas');canvas.className='pdf-canvas';canvas.width=width;canvas.height=height;canvas.style.width=Math.round(viewport.width)+'px';canvas.style.height=Math.round(viewport.height)+'px';
  canvas.setAttribute('role','img');canvas.setAttribute('aria-label','Halaman '+state.page+' dari '+state.pdf.numPages);
  const context=canvas.getContext('2d',{alpha:false});if(!context)throw Error('Kanvas tidak tersedia.');
  state.renderTask=page.render({canvas,canvasContext:context,viewport,transform:[width/viewport.width,0,0,height/viewport.height,0,0],background:'#ffffff'});
  await state.renderTask.promise;
  if(!viewerActive(state))return;
  if(state.canvas){state.canvas.width=0;state.canvas.height=0;}
  state.canvas=canvas;container.replaceChildren(canvas);container.scrollTop=0;container.scrollLeft=0;
  pdfStatus(state,'');
 }catch(error){
  if(viewerActive(state)){
   // Do not leave a stale page under a new page number if rendering fails.
   if(state.canvas){state.canvas.width=0;state.canvas.height=0;state.canvas=null;}
   const container=$('pdfViewport');container.replaceChildren();container.hidden=true;
   pdfStatus(state,'Halaman '+state.page+' belum dapat ditampilkan. Unduh PDF untuk membaca atau mencetak dokumen asli.',true);
  }
 }finally{
  if(!viewerActive(state)){if(canvas){canvas.width=0;canvas.height=0;}return;}
  state.renderTask=null;state.busy=false;syncPdfButtons(state);
 }
}
async function pdfViewerAction(action,requested){
 const st=previewState;if(!st||st.busy||!st.pdf)return;
 if(action==='pdfPage'){const n=Number(requested);if(!Number.isInteger(n)||n<1||n>st.pdf.numPages){toast('Masukkan nomor halaman 1–'+st.pdf.numPages,true);return;}st.page=n;}
 else if(action==='pdfPrev')st.page=Math.max(1,st.page-1);
 else if(action==='pdfNext')st.page=Math.min(st.pdf.numPages,st.page+1);
 else if(action==='pdfZoomIn')st.zoom=Math.min(2,Math.round((st.zoom+0.25)*100)/100);
 else if(action==='pdfZoomOut')st.zoom=Math.max(0.65,Math.round((st.zoom-0.25)*100)/100);
 else if(action==='pdfFit')st.zoom=1;
 else return;
 await renderPdfPage(st);
}
function individualDoc(kind){return ['SPPD','SPPD_SRIKANDI','RINCIAN','RIIL','PENERIMAAN_RIIL','LAPORAN_INDIVIDU'].includes(kind);}
function selectedDocParams(){
 const f=$('docsForm'),t=S.detail.trip,data=formData(f);
 if(individualDoc(data.kind)&&!data.participantId)throw Error('Pilih satu peserta untuk dokumen ini.');
 if(!individualDoc(data.kind))data.participantId='';
 if(data.format==='XLSX'&&!v5RiilClient(data.kind))throw Error('Excel hanya untuk Rincian / Penerimaan Riil per peserta.');
 return {...data,id:t.id,revision:t.revision};
}
async function previewGenerated(opts){
 
 const d=await call('previewDocument',opts);
 showPdfPreview(d,{params:opts,archived:false});
}
async function previewArchive(fileId){
 const data=await call('download',{fileId});
 if(data.mime!=='application/pdf'){downloadBlob(data);return;}
 showPdfPreview(data,{archived:true});
}
function showPdfPreview(data,meta){
 if(data.mime!=='application/pdf')throw Error('Pratinjau hanya untuk dokumen PDF.');
 modal(meta.master?'Pratinjau master (bukan naskah resmi)':'Pratinjau PDF','<div class="doc-preview">'+((v63OfficialClient(meta.params?.kind))?'<div class="notice">PDF draf untuk pemeriksaan. Unggah Word, bukan PDF, ke SRIKANDI; TTE resmi tidak dibuat di E-SPPD.</div>':'')+'<div class="preview-actions">'+btn(meta.master?'‹ Kembali ke pemetaan':'‹ Kembali ke dokumen','previewBack',{},'sm')+btn(meta.archived?'Unduh PDF arsip':'Unduh PDF pratinjau','previewDownload',{},'sm positive')+btn('Cetak semua halaman','printPreview',{},'sm primary')+(!meta.archived&&!meta.master?btn('Arsipkan & unduh PDF','archivePreview',{format:'PDF'},'sm')+btn('Arsipkan & unduh Word','archivePreview',{format:'DOCX'},'sm')+(v5RiilClient(meta.params?.kind)?btn('Arsipkan & unduh Excel','archivePreview',{format:'XLSX'},'sm'):''):'')+'</div>'+(data.signerWarnings?.length?'<div class="notice warning"><strong>Identitas penandatangan belum lengkap:</strong> '+esc(data.signerWarnings.join('; '))+'. Perbaiki sumber data sebelum arsipkan. '+(role('ADMIN')&&meta.params?.id?btn('Lengkapi identitas pejabat','v65ProfileTrip',{id:meta.params.id},'sm primary'):'')+'</div>':'')+'<div class="notice">'+esc(meta.archived?'Berkas arsip yang tersimpan. Periksa revisi dan status penandatanganan.':'Ini pratinjau keluaran sistem, belum diarsipkan dan belum disahkan. Gunakan tombol arsipkan untuk membuat salinan PDF/Word.')+'</div><div class="pdf-toolbar"><div class="pdf-toolbar-group"><button id="pdfPrev" class="btn sm" type="button" data-act="pdfPrev" disabled>‹ Sebelumnya</button><span id="pdfPageLabel" class="pdf-page-label" aria-live="polite">Memuat…</span><button id="pdfNext" class="btn sm" type="button" data-act="pdfNext" disabled>Berikutnya ›</button></div><div class="pdf-toolbar-group"><button id="pdfZoomOut" class="btn sm" type="button" data-act="pdfZoomOut" aria-label="Perkecil halaman" disabled>−</button><span id="pdfZoomLabel" class="pdf-page-label">100%</span><button id="pdfZoomIn" class="btn sm" type="button" data-act="pdfZoomIn" aria-label="Perbesar halaman" disabled>+</button><button id="pdfFit" class="btn sm" type="button" data-act="pdfFit" disabled>Pas lebar</button></div></div><div class="pdf-page-numbers" aria-label="Navigasi halaman bernomor"><strong>Halaman:</strong> <span id="pdfPageNumbers" class="pdf-page-numbers"></span><label for="pdfJump" class="muted">Ke halaman</label><input id="pdfJump" type="number" min="1" step="1" value="1" disabled><button id="pdfJumpGo" type="button" data-act="pdfJump" class="btn sm" disabled>Buka</button></div><div id="pdfStatus" class="pdf-render-status" role="status" aria-live="polite">Menyiapkan penampil PDF…</div><div id="pdfViewport" class="pdf-viewport" aria-label="Halaman PDF" hidden></div><p class="muted">Untuk mencetak dokumen asli dengan ukuran kertas yang tepat, unduh PDF lalu buka dari daftar unduhan Chrome dan tekan Ctrl+P. Pratinjau ini tidak mengubah PDF asli.</p></div>');
 const state={data,meta,page:1,zoom:1,closed:false,busy:true,pdf:null,canvas:null,renderTask:null,loadingTask:null};previewState=state;
 void loadPdfViewer(state);
}
async function quickDocument(tripId,kind,participantId=''){
 const cached=S.data.trips.find(t=>t.id===tripId);
 if(cached&&canIssue(cached)&&v5ControlledClient(kind)){
   const params={id:tripId,revision:cached.revision,kind,participantId};
   const data=await call('previewDocument',{...params,includeDetail:true});S.detail=data.detail;S.tab='docs';delete data.detail;
   showPdfPreview(data,{params,archived:false});return;
 }
 S.detail=await call('detail',{id:tripId});S.tab='docs';
 const d=S.detail,t=d.trip,aliases=v63OfficialClient(kind)?[kind,kind.replace('_SRIKANDI',''),kind.replace('_SRIKANDI','')+'_SRIKANDI']:[kind],files=d.files.filter(f=>aliases.includes(f.kind)&&String(f.participantId||'')===String(participantId||'')&&f.mime==='application/pdf');
 const existing=files.find(f=>String(f.revision)===String(t.revision));
 if(existing&&(!v5ControlledClient(kind)||d.crossUnitGuest||role('VIEWER','HEAD'))){await previewArchive(existing.id);return;}
 if(d.crossUnitGuest||role('VIEWER','HEAD')){
   if(files.length){await previewArchive(files[0].id);return;}
   renderDetail();toast('Belum ada PDF arsip untuk dokumen ini. Hubungi unit penanggung jawab.');return;
 }
 if(!canIssue(t)){S.tab='info';renderDetail();toast('Dokumen tersedia setelah persetujuan.');return;}
 // Open document details before the request; if export fails operator can retry.
 renderDetail();await previewGenerated({id:t.id,revision:t.revision,kind,participantId});
}

async function refreshDetail(tab=S.tab){const id=S.detail.trip.id;await refresh(S.data.year);await openTrip(id,tab);}
async function navTo(page){
 if(page!==S.page)v615Reset(true);
 if(page!==S.page)v65RegisterReset();S.page=page;S.query='';S.status='';S.listPage=1;$('sidebar').classList.remove('open');S.bpk=null;
 if(page==='accounts'){if(!superRole())throw Error('Akses Super Admin diperlukan.');S.accounts=await call('loginDirectory');render();return;}
 if(page==='templates'){if(!superRole())throw Error('Akses Super Admin diperlukan.');S.masterTemplates=await call('masterTemplates');render();return;}
 if(page==='trash'){S.trash=await call('trash');render();return;}
 if(page==='audit'){const rs=await call('audit');renderAgenda();$('pageTitle').textContent='Audit Trail';nav();$('content').innerHTML=heading('Audit Trail','200 aktivitas terakhir')+panel('Log aktivitas',table(['Waktu','Akun','Aksi','Target','Detail'],rs.map(r=>[esc(r.time),esc(r.email),esc(r.action),esc(r.target),esc(r.detail)])));}else render();
}
// ================= V4: REFERENCE / WORKFLOW / CRUD / RIIL =================
function canDeleteTrip(t){return !t.crossUnitGuest&&['DRAFT','CANCELLED'].includes(t.status)&&canCreate()&&(S.data.user.role!=='PEGAWAI'||t.creator===S.data.user.email)&&!t.stNo&&!t.report&&!parts(t).some(p=>p.sppdNo||n(p.paid)>0||p.actualDaily!==''&&p.actualDaily!==undefined);}
function tripDeleteButton(t){return canDeleteTrip(t)?btn('Hapus','deleteTrip',{id:t.id},'danger sm'):'';}
function masterDeleteButton(k,r){if(!role('ADMIN')||(k==='users'&&(r.isOwner||r.email===S.data.user.email||!canEditUser(r))))return '';return btn(['users','hotelRefs','tollRefs'].includes(k)?'Nonaktifkan':'Hapus','deleteMaster',{key:k,id:k==='users'?r.email:r.id},'sm danger');}
function trashPage(){return heading('Riwayat hapus','Snapshot hanya dapat dipulihkan oleh pemilik melalui cadangan / spreadsheet terkontrol. Tidak ada penghapusan permanen dari menu ini.')+panel('Data yang dihapus dari daftar aktif',table(['Waktu','Tabel','Data','Pengguna','Alasan','Batch'],(S.trash||[]).map(r=>[esc(r.time),esc(r.table),esc(r.label),esc(r.by),esc(r.reason),esc(r.batchId)])));}
function refKey(x){return String(x||'').toLowerCase().replace(/\b(kabupaten|kab\.?|kota)\b/g,'').replace(/[^a-z0-9]+/g,' ').trim();}
function refMatch(a,b){return !!refKey(a)&&refKey(a)===refKey(b);}
function referenceRows(kind){return (S.data.master[kind]||[]);}
function referencePage(){
 const k=S.referenceTab||'hotelRefs',[label,fs]=M[k],q=S.referenceQuery.trim().toLowerCase(),rs=referenceRows(k).filter(r=>!q||fs.some(([key])=>String(r[key]||'').toLowerCase().includes(q)));
 return heading('Referensi perjalanan','Harga rujukan dari data yang diverifikasi admin; bukan tarif resmi atau bukti transaksi.',role('ADMIN')?btn('Tambah '+label,'editRef',{key:k},'primary'):'')+
 '<div class="tabs">'+['hotelRefs','tollRefs'].map(x=>btn(M[x][0],'refTab',{key:x},k===x?'active':'')).join('')+'</div>'+panel(label,'<div class="toolbar"><input id="referenceQuery" placeholder="Cari kota, hotel, rute..." value="'+esc(S.referenceQuery)+'">'+btn('Cari','refSearch')+'</div><p class="muted">Harga hotel per kamar per malam; harga tol sekali pulang-pergi sesuai golongan kendaraan. Tanggal dan sumber perlu dibaca sebelum digunakan. Data dapat diambil pada langkah Biaya & simpan.</p>'+
 paginatedTable([...fs.map(x=>x[1]),'Aksi'],rs.map(r=>[...fs.map(([key])=>moneyKeys.has(key)?esc(rp(r[key])):key==='checked'&&refOld(r)?'<span class="ref-date-old">'+esc(r[key]||'Belum diverifikasi')+'</span>':esc(r[key])),role('ADMIN')?btn('Edit','editRef',{key:k,id:r.id},'sm')+masterDeleteButton(k,r):'Referensi'])));
}
function refOld(r){const d=Date.parse(r.checked+'T00:00:00Z');return !Number.isFinite(d)||Date.now()-d>90*86400000;}
let refSelection=null;
function openReferencePicker(id,kind){
 const f=$('tripForm');if(!f||!draft.participants[id]||!['hotelRefs','tollRefs'].includes(kind))throw Error('Pilih peserta yang valid.');
 readDraftCosts();const from=f.origin.value,to=f.destination.value;
 const all=referenceRows(kind).filter(x=>x.active==='YES');
 const hit=all.filter(x=>kind==='hotelRefs'?refMatch(x.city,to):(refMatch(x.origin,from)&&refMatch(x.destination,to))||(refMatch(x.origin,to)&&refMatch(x.destination,from)));
 const list=(hit.length?hit:all).sort((a,b)=>n(a[kind==='hotelRefs'?'rate':'pp'])-n(b[kind==='hotelRefs'?'rate':'pp']));
 if(!list.length){toast('Referensi aktif belum tersedia. Minta admin mengisi menu Referensi perjalanan.');return;}
 refSelection={id,kind,list,owner:draft,matched:!!hit.length};
 $('refDialogTitle').textContent=kind==='hotelRefs'?'Referensi hotel':'Referensi tol pulang-pergi';
 $('refDialogText').textContent=(hit.length?'Cocok dengan tujuan/rute perjalanan. Urut harga terendah.':'Belum ada kecocokan lokasi/rute; daftar berikut hanya alternatif. Periksa dengan teliti.')+' Tarif berasal dari entri admin.';
 $('refSelect').innerHTML=list.map(r=>'<option value="'+esc(r.id)+'">'+esc((kind==='hotelRefs'?r.name+' · '+r.city:r.origin+' – '+r.destination+' · '+r.route+' ('+r.vehicle+')')+' — '+rp(r[kind==='hotelRefs'?'rate':'pp']))+'</option>').join('');
 $('refSelect').value=list[0].id;renderRefDetails();$('refDialog').showModal();
}
function renderRefDetails(){
 const x=refSelection,r=x?.list.find(r=>r.id===$('refSelect').value);if(!r)return;
 $('refDetails').textContent='Sumber: '+r.source+' | Verifikasi: '+r.checked+(refOld(r)?' | Lebih dari 90 hari / tanggal tidak valid; cek ulang harga.':'')+(x.kind==='hotelRefs'&&r.address?' | '+r.address:'');
}
async function applyReference(){
 const x=refSelection,r=x?.list.find(r=>r.id===$('refSelect').value);
 if(!x||!r||x.owner!==draft||!draft.participants[x.id])throw Error('Referensi atau peserta berubah.');
 const p=draft.participants[x.id],f=$('tripForm'),hotel=x.kind==='hotelRefs',rate=S.data.master.rates.find(v=>v.id===f.rateId.value),days=tripDays();
 $('refDialog').close();refSelection=null;let value;
 if(hotel){const nights=Number(p.nights||0);if(!Number.isInteger(nights)||nights<1||nights>days-1){toast('Isi jumlah malam yang benar terlebih dahulu, lalu pilih referensi hotel.',true);return;}value=n(r.rate)*nights;if(hotelIssue({...p,hotel:value},days,rate?.hotelMax)){toast('Referensi ini melebihi standar hotel yang tersedia. Pilih tarif sesuai aturan atau koreksi manual.',true);return;}}
 else value=n(r.pp);
 const otherTol=!hotel&&Object.entries(draft.participants).some(([id,q])=>id!==x.id&&n(q.toll)>0);
 const msg='Gunakan '+rp(value)+' untuk '+(hotel?'hotel ('+p.nights+' malam)':'tol PP')+'? Nominal biaya lama akan diganti. '+(otherTol?'Peserta lain telah memiliki tol. Pastikan menggunakan kendaraan berbeda agar tidak dihitung ganda. ':'')+(!x.matched?'Lokasi/rute tidak cocok secara otomatis; periksa dengan teliti. ':'')+(refOld(r)?'Tarif referensi perlu diverifikasi ulang. ':'')+'Sesuaikan dengan bukti nyata.';
 if(!await confirmBox(msg,{accept:'Ya, gunakan tarif'}))return;
 if(x.owner!==draft||!draft.participants[x.id])return;
 p[hotel?'hotel':'toll']=String(value);renderCosts();toast('Tarif referensi diterapkan. Periksa kembali biaya sebelum menyimpan.');
}
function localConflicts(){
 const f=$('tripForm');if(!f)return[];const ids=new Set(Object.keys(draft.participants)),a=f.start.value,b=f.end.value;
 return (S.data.trips||[]).filter(t=>t.id!==draft.id&&t.status!=='CANCELLED'&&t.start<=b&&t.end>=a).flatMap(t=>parts(t).filter(p=>ids.has(p.employeeId)).map(p=>p.name+' ('+dateRange(t)+')'));
}
function budgetAlerts(bs){
 const bad=[];bs.forEach(b=>{if(!b.configured)return;['daily','transport','hotel'].forEach(k=>{const cap=bValue(b,'cap',k),left=bValue(b,'remaining',k);if((cap>0&&left/cap<=.2)||left<0||(!cap&&bValue(b,'used',k)>0)){const a=S.data.master.activities.find(x=>x.id===b.activityId);bad.push((a?.name||b.activityId)+' — '+budgetLabels[k]+': '+rp(left));}});});
 if(!bad.length)return'';return '<div class="budget-alert"><strong>Peringatan pagu: sisa tersedia ≤ 20% atau defisit</strong><br>'+bad.slice(0,8).map(esc).join('<br>')+(bad.length>8?'<br>+ '+(bad.length-8)+' komponen lainnya.':'')+'</div>';
}
function workflowQueue(ts,bs){
 const submitted=ts.filter(t=>t.status==='SUBMITTED').length,spj=ts.filter(t=>t.status==='SPJ').length,miss=ts.filter(t=>['APPROVED','SPJ'].includes(t.status)&&(S.data.checks?.[t.id]?.missing||[]).length>0).length;
 return panel('Antrian dan kelengkapan','<div class="queue-row"><span><b>'+submitted+'</b> menunggu persetujuan Kabid</span>'+btn('Tinjau pengajuan','queueFilter',{status:'SUBMITTED'},'sm')+'</div><div class="queue-row"><span><b>'+spj+'</b> menunggu verifikasi keuangan</span>'+btn('Tinjau SPJ','queueFilter',{status:'SPJ'},'sm')+'</div><div class="queue-row"><span><b>'+miss+'</b> perjalanan disetujui/SPJ perlu cek kelengkapan</span>'+btn('Lihat pengajuan','queueFilter',{status:''},'sm')+'</div>'+budgetAlerts(bs));
}
function checklistTab(t,rs){
 if(S.detail.crossUnitGuest)return panel('Checklist SPJ','Checklist dikelola unit penanggung jawab.');
 const applicable=rs.filter(x=>x.state!=='NA'),done=applicable.filter(x=>x.state==='OK').length;
 return panel('Pemeriksaan kelengkapan', '<div class="notice"><b>'+done+' / '+applicable.length+'</b> indikator tercatat. Checklist ini bersifat bantu verifikasi. Arsip keluaran sistem bukan naskah sah; pemeriksaan petugas tetap diperlukan.</div><div class="check-grid">'+rs.map(x=>'<div class="check-line"><b class="'+(x.state==='OK'?'pass':x.state==='NA'?'na':'miss')+'">'+(x.state==='OK'?'✓ Ada':x.state==='NA'?'— N/A':'! Cek')+'</b><span>'+esc(x.label)+'</span></div>').join('')+'</div><div class="toolbar" style="margin-top:12px">'+btn('Dokumen & bukti','detailTab',{key:'docs'},'sm')+btn('Realisasi & SPJ','detailTab',{key:'actual'},'sm')+(canIssue(t)?btn('Word checklist','quickWord',{id:t.id,kind:'CHECKLIST'},'sm'):'')+'</div>');
}

// ===== V5: master dokumen dengan persetujuan dan revisi =====
const V5_MASTER_NAMES={SPT:'Surat Tugas (Word)',SPPD:'SPPD depan & belakang (Word)',RIIL_WORD:'Rincian Riil (Word)',RIIL_EXCEL:'Rincian Riil (Excel)'};
function v5RiilClient(kind){return ['RINCIAN','RIIL','PENERIMAAN_RIIL'].includes(kind);}
function v63OfficialClient(kind){return ['SPT','SPT_SRIKANDI','SPPD','SPPD_SRIKANDI'].includes(kind);}
function v5ControlledClient(kind){return v63OfficialClient(kind)||v5RiilClient(kind);}
async function v63GenerateDownload(opts){const r=await call('generate',{...opts,immediate:true});if(!r?.download)throw Error('Respons unduhan tidak lengkap. Periksa arsip dokumen dan pastikan Code.gs V7.1.0 sudah di-deploy.');downloadBlob(r.download);return r;}
function v5ReadFile(file){return new Promise((resolve,reject)=>{const r=new FileReader();r.onload=()=>resolve(String(r.result).split(',')[1]);r.onerror=()=>reject(new Error('Gagal membaca file.'));r.readAsDataURL(file);});}
function masterTemplatesPage(){
 if(!superRole())return '<div class="notice">Akses Super Admin diperlukan.</div>';
 const kinds=S.masterTemplates?.kinds||[];
 const rows=kinds.flatMap(k=>[{id:'DEFAULT',name:'Master bawaan (format V5)',revision:'0',created:'—',by:'Sistem',reason:'Berdasarkan contoh'},...k.revisions].map(r=>[
  esc(V5_MASTER_NAMES[k.kind]),esc(r.name)+'<br><small>Revisi '+esc(r.revision)+'</small>',esc(r.created)+'<br><small>'+esc(r.by)+'</small>',esc(r.reason),k.active===r.id?'<span class="badge">Aktif</span>':'Tidak aktif',
  btn('Unduh master','masterTemplateDownload',{kind:k.kind,id:r.id},'sm')+btn('Periksa / peta','masterInspect',{kind:k.kind,id:r.id},'sm')+(k.active!==r.id?btn('Aktifkan','masterTemplateActivate',{kind:k.kind,id:r.id},'sm primary'):'')
 ]));
 return heading('Master Dokumen','Empat master terpisah. Unggah fleksibel, periksa placeholder, petakan bila perlu, lalu aktifkan.')+
 panel('Revisi dan master aktif','<div class="notice">Unggah master kosong sesuai standar instansi/SRIKANDI. Token E-SPPD yang tidak ada tidak menyebabkan gagal unggah. Placeholder asli SRIKANDI dipertahankan, teks statis tidak disentuh. Periksa & petakan sebelum aktivasi; arsip lama tetap utuh.</div>'+table(['Jenis','Master','Waktu / akun','Alasan','Status','Aksi'],rows))+
 panel('Unggah revisi','<form id="masterTemplateForm"><div class="fields">'+field('kind','Jenis master','SPT','select',{options:Object.entries(V5_MASTER_NAMES)})+'<div class="field"><label>File DOCX/XLSX maksimal 2 MiB</label><input name="file" type="file" accept=".docx,.xlsx" required></div></div><div class="formActions"><button class="btn primary">Simpan revisi</button></div></form>')+
 panel('Logo instansi','<form id="masterLogoForm"><div class="fields"><div class="field"><label>Logo PNG/JPG (maksimal 1 MiB)</label><input type="file" name="file" accept=".png,.jpg,.jpeg" required></div></div><div class="formActions"><button class="btn primary">Unggah & ganti logo</button></div></form><p class="muted">Kosongkan ID logo pada Pengaturan untuk memakai logo master. Logo menggantikan slot gambar pada SPT/SPPD; pertahankan gambar slot pada revisi.</p>')+
 panel('Pemetaan variabel','<p>Gunakan marker @@FIELD@@ atau {{FIELD}} untuk data perjalanan, misalnya @@PURPOSE@@. Marker asing dapat dipetakan. Empat placeholder asli SRIKANDI pada SPT dan SPPD selalu dipertahankan: ${nomor_naskah}, ${ttd_pengirim}, ${nama_pengirim}, ${nip_pengirim}. RULEBLOCK dan PEOPLEBLOCK mengulang blok bawaan jika marker berdiri sendiri; RULES dan PARTICIPANTS menghasilkan teks ringkas.</p>'+kinds.map(k=>'<details><summary>'+esc(V5_MASTER_NAMES[k.kind])+'</summary><p style="overflow-wrap:anywhere">'+esc(k.tokens.map(x=>'@@'+x+'@@').join(' · '))+'</p></details>').join('')+'<p class="muted">Excel: satu sheet (tanpa tautan eksternal); token angka tunggal dapat berpindah sel dan rumus internal sederhana dipertahankan. Master kosong tanpa token bisa diunggah, tetapi isian tidak muncul otomatis. Pratinjau PDF dapat berbeda dari Word.</p>');
}
async function quickExcel(id,kind,part){if(!v5RiilClient(kind))throw Error('Excel hanya tersedia untuk Rincian Riil.');return v63QuickExport(id,kind,part,'XLSX');}

function riilPage(){
 const kind=S.riilMode||'PENERIMAAN_RIIL',query=S.query.toLowerCase(),rows=[],group=kind==='PENERIMAAN_ROMBONGAN';v65BeginRegister(kind);
 const actual=p=>['actualDaily','actualFuel','actualToll','actualOther','actualHotel'].every(k=>p[k]!==''&&p[k]!==undefined&&p[k]!==null);
 const eligible=p=>actual(p)&&n(p.paid)>0;
 tripRows().forEach(t=>{
   if(!['APPROVED','SPJ','FINISHED'].includes(t.status))return;
   const ps=parts(t);
   if(group){
     if(t.crossUnitGuest)return;const settled=ps.filter(eligible);
     rows.push([v65RegisterCheck(t,null,kind,settled.length>0),esc(t.title)+'<br><small>'+esc(settled.length+' / '+ps.length+' peserta tercatat')+'</small>',esc(t.stNo||'—'),esc(t.destination)+'<br><small>'+esc(dateRange(t))+'</small>',esc(rp(settled.reduce((a,p)=>a+costs(p,true).total,0))),esc(rp(settled.reduce((a,p)=>a+n(p.paid),0))),badge(t.status),settled.length?btn('Preview / Cetak','quickDoc',{id:t.id,kind},'sm')+btn('Word','quickWord',{id:t.id,kind},'sm'):'<span class="muted">Belum ada penerimaan</span>']);return;
   }
   ps.forEach(p=>{
     if(query&&![p.name,p.sppdNo,t.stNo,t.title,t.destination,t.unit].join(' ').toLowerCase().includes(query))return;
     rows.push([v65RegisterCheck(t,p,kind,kind==='RIIL'||eligible(p)),participantName(p),esc(t.stNo||'—')+' / '+esc(p.sppdNo||'—'),esc(t.destination)+'<br><small>'+esc(dateRange(t))+'</small>',actual(p)?esc(rp(costs(p,true).total)):'Belum diisi',esc(rp(p.paid)),badge(t.status),kind==='RIIL'||eligible(p)?btn('Preview / Cetak','quickDoc',{id:t.id,kind,part:p.id},'sm')+btn('Word','quickWord',{id:t.id,kind,part:p.id},'sm')+btn('Excel','quickExcel',{id:t.id,kind,part:p.id},'sm'):'<span class="muted">Isi realisasi & pembayaran</span>']);
   });
 });
 const message=kind==='RIIL'?'Pengeluaran riil menampilkan rincian biaya aktual; bila belum diisi, dokumen diberi keterangan estimasi.':group?'Daftar rombongan hanya memuat peserta dengan realisasi lengkap dan pembayaran tercatat; jumlah peserta yang belum tercatat ditampilkan.':'Penerimaan riil menggunakan pembayaran yang tercatat, bukan estimasi; dokumen belum ditandatangani.';
 return heading('Daftar penerimaan & pengeluaran riil','Dokumen per peserta dan rombongan untuk pertanggungjawaban perjalanan dinas')+'<div class="tabs">'+btn('Penerimaan per peserta','riilMode',{kind:'PENERIMAAN_RIIL'},kind==='PENERIMAAN_RIIL'?'active':'')+btn('Penerimaan rombongan','riilMode',{kind:'PENERIMAAN_ROMBONGAN'},group?'active':'')+btn('Pengeluaran riil','riilMode',{kind:'RIIL'},kind==='RIIL'?'active':'')+'</div><div class="notice">'+esc(message)+'</div>'+panel('Register '+(kind==='RIIL'?'pengeluaran':'penerimaan'),listFilter()+v65RegisterTable(['Pilih',group?'Kegiatan / jumlah peserta':'Peserta',group?'SPT':'SPT / SPPD','Tujuan / tanggal','Realisasi','Dibayar','Status','Dokumen'],rows));
}
async function v63QuickExport(id,kind,part='',format='DOCX'){
 const t=S.data.trips.find(x=>x.id===id);
 if(t&&canIssue(t)&&v5ControlledClient(kind)){
   await v63GenerateDownload({id,revision:t.revision,kind,participantId:part,format});
   toast(format+' dibuat, diarsipkan dan diunduh.');return;
 }
 const d=await call('detail',{id});S.detail=d;S.tab='docs';
 const mime={DOCX:'application/vnd.openxmlformats-officedocument.wordprocessingml.document',PDF:'application/pdf',XLSX:'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'}[format];
 const aliases=v63OfficialClient(kind)?[kind,kind.replace('_SRIKANDI',''),kind.replace('_SRIKANDI','')+'_SRIKANDI']:[kind];
 const files=d.files.filter(f=>aliases.includes(f.kind)&&String(f.participantId||'')===String(part||'')&&f.mime===mime);
 const current=files.find(f=>String(f.revision)===String(d.trip.revision));
 if(current&&(!v5ControlledClient(kind)||d.crossUnitGuest||role('VIEWER','HEAD'))){downloadBlob(await call('download',{fileId:current.id}));return;}
 if(d.crossUnitGuest||role('VIEWER','HEAD')){if(files.length){const yes=await confirmBox('Arsip revisi terbaru tidak ditemukan. Unduh arsip lama?',{accept:'Unduh arsip'});if(yes)downloadBlob(await call('download',{fileId:files[0].id}));}else toast('Belum ada arsip '+format+'. Hubungi unit penanggung jawab.');return;}
 if(!canIssue(d.trip))throw Error('Dokumen tersedia setelah persetujuan.');
 await v63GenerateDownload({id,revision:d.trip.revision,kind,participantId:part,format});toast(format+' dibuat, diarsipkan dan diunduh.');
}
async function quickWord(id,kind,part=''){return v63QuickExport(id,kind,part,'DOCX');}

async function printPreview(){
 const st=previewState;if(!st?.pdf||st.busy){toast('Tunggu pratinjau selesai. Jika tidak dapat dimuat, unduh PDF dan cetak dari pembaca PDF.');return;}
 if(st.pdf.numPages>30){toast('Dokumen lebih dari 30 halaman. Unduh PDF untuk mencetak seluruh halaman.');return;}
 const w=window.open('','_blank');
 if(!w){toast('Browser memblokir jendela cetak. Unduh PDF dan gunakan Ctrl+P.',true);return;}
 try{
   w.document.title='Cetak '+st.data.name;const doc=w.document,style=doc.createElement('style');
   style.textContent='@page{size:auto;margin:0}body{margin:0;background:#ddd}img{display:block;margin:0 auto;max-width:100%;height:auto;break-after:page;page-break-after:always}img:last-child{break-after:auto;page-break-after:auto}@media screen{img{max-width:780px;margin:12px auto}}@media print{body{background:white}img{width:100%;max-height:100vh;object-fit:contain}}';doc.head.appendChild(style);
   doc.body.textContent='Menyiapkan seluruh halaman untuk cetak…';
   const images=[];
   for(let i=1;i<=st.pdf.numPages;i++){
     if(w.closed||!viewerActive(st))throw Error('Pratinjau ditutup.');
     const page=await st.pdf.getPage(i),vp=page.getViewport({scale:1.7}),canvas=document.createElement('canvas');canvas.width=Math.ceil(vp.width);canvas.height=Math.ceil(vp.height);
     await page.render({canvas,canvasContext:canvas.getContext('2d',{alpha:false}),viewport:vp,background:'#ffffff'}).promise;
     const img=doc.createElement('img');img.src=canvas.toDataURL('image/png');img.alt='Halaman '+i;images.push(img);canvas.width=0;canvas.height=0;
   }
   doc.body.replaceChildren(...images);await Promise.all(images.map(x=>x.decode?x.decode().catch(()=>{}):Promise.resolve()));
   w.focus();w.print();
 }catch(e){if(!w.closed)w.close();toast('Cetak langsung gagal: '+e.message+'. Gunakan Unduh PDF, lalu Ctrl+P.',true);}
}

document.addEventListener('click',e=>{
 const b=e.target.closest('[data-act]');if(!b)return;
 act(async()=>{
  const a=b.dataset.act;
  if(a.startsWith('v71')){await v71Action(a,b);return;}
  if(a.startsWith('v7')&&!a.startsWith('v615')){await v7Action(a,b);return;}
  if(a.startsWith('v615')){await v615Action(a,b);return;}
  if(a==='logout'){if(!await confirmBox('Keluar dari aplikasi? Perubahan yang belum disimpan akan hilang.',{accept:'Keluar'}))return;try{if(v6Token)await call('logout');}finally{v6ShowLogin('Anda telah keluar.');}return;}
  if(a==='myPassword'){modal('Ganti password','<form id="myPasswordForm">'+v6PasswordFields()+'</form>');return;}
  if(a==='userMasterLink'){S.master='users';await navTo('master');return;}
  if(a==='accountEdit'){v6AccountForm(b.dataset.id);return;}
  if(a==='accountRoleEdit'){S.master='users';await navTo('master');masterForm(b.dataset.id);return;}
  if(a==='masterInspect'){v6MasterReport(await call('masterInspect',{kind:b.dataset.kind,id:b.dataset.id}));return;}
  if(a==='masterContext'){await v61LoadMasterContext($('mappingForm'));return;}
  if(a==='masterPreview'){const f=$('mappingForm'),params=v61MappingParams(f);S.mapDraft={...params,mapping:params.mapping};const d=await call('masterPreview',{...params,format:b.dataset.format});if(d.mime==='application/pdf')showPdfPreview(d,{master:true,archived:false});else {downloadBlob(d);toast('Berkas contoh diunduh. Tidak diarsipkan dan tidak mengaktifkan master.');}return;}
  if(a==='mapSource'){const f=$('mappingForm');if(!await confirmBox('Buka sumber data? Pemetaan yang belum disimpan tidak akan disimpan otomatis.',{accept:'Buka sumber'}))return;const source=v61FieldSource(v61MappingKey(f,Number(b.dataset.i)),S.mapReport.kind);const trip=f.elements.sampleTrip.value;closeModal();if(source.tab){S.master=source.tab;await navTo('master');}else if(source.page==='trips'&&trip){await navTo('trips');await openTrip(trip);}else await navTo(source.page||'templates');return;}
  if(a==='officialImport'){v6OfficialForm(b.dataset.kind,b.dataset.part||'');return;}
  if(a==='officialBack'){renderDetail();return;}
  if(a==='menu'){$('sidebar').classList.toggle('open');return;}
  if(a==='close'){if(v65Job&&$('v65Progress')){if(v65Job.running){v65Job.stop=true;v65PaintJob();return;}if(!await confirmBox('Tutup hasil proses? Pastikan hasil yang diperlukan sudah disimpan atau dicetak.',{accept:'Tutup'}))return;closeModal();return;}if(v64BatchJob?.running){v64BatchJob.stop=true;v64BatchPaint(v64BatchJob);return;}if(v64BatchJob&&$('v64BatchProgress')&&!await confirmBox('Tutup hasil unduhan? Pastikan ZIP sudah diunduh. Arsip yang telah dibuat tetap ada.',{accept:'Tutup'}))return;if(resumeDraft){restoreTrip(resumeDraft);return;}if(($('tripForm')||$('superCorrectForm'))&&!await confirmBox('Tutup formulir yang belum disimpan? Perubahan yang belum disimpan akan hilang.',{accept:'Ya, tutup',cancel:'Tetap edit'}))return;closeModal();return;}
  if(a==='refTab'){S.referenceTab=b.dataset.key;S.referenceQuery='';S.listPage=1;render();return;}
  if(a==='refSearch'){S.referenceQuery=$('referenceQuery').value;S.listPage=1;render();return;}
  if(a==='editRef'){if(!role('ADMIN'))throw Error('Hanya admin dapat mengubah referensi.');S.master=b.dataset.key;masterForm(b.dataset.id||'');return;}
  if(a==='refPick'){openReferencePicker(b.dataset.id,b.dataset.kind);return;}
  if(a==='refCancel'){$('refDialog').close();refSelection=null;return;}
  if(a==='refApply'){await applyReference();return;}
  if(a==='riilMode'){S.riilMode=b.dataset.kind;S.listPage=1;render();return;}
  if(a==='queueFilter'){S.page='trips';S.status=b.dataset.status;S.query='';S.listPage=1;render();return;}
  if(a==='automationStatus'){const r=await call('automationStatus');await showNotice('Trigger: '+(r.installed?'Terpasang':'Belum dipasang')+'\nBackup terakhir: '+(r.lastBackup||'—')+'\nProses otomatis terakhir: '+(r.lastRun||'—')+'\nDigest terakhir: '+(r.lastDigest||'—')+'\n'+r.note+'\n\nPemilik menjalankan installAutomation2027 dari editor untuk menjadwalkan backup harian. Aktifkan pengingat email pada Pengaturan.');return;}
  if(a==='deleteMaster'){const k=b.dataset.key,id=b.dataset.id,d=await confirmBox('Hapus atau nonaktifkan data ini? Data yang masih terhubung ke perjalanan akan dilindungi. Alasan dicatat.',{reason:true,accept:'Ya, hapus / nonaktifkan'});if(!d)return;const r=await call('deleteMaster',{kind:k,id,reason:d.reason});await refresh();toast(r.deactivated?'Data dinonaktifkan; riwayat tetap tersedia.':'Data dipindah ke riwayat hapus.');return;}
  if(a==='deleteTrip'){const t=S.data.trips.find(x=>x.id===b.dataset.id)||S.detail?.trip;if(!t)throw Error('Perjalanan tidak ditemukan.');const d=await confirmBox('Hapus perjalanan ini dari daftar aktif? Hanya draft/batal tanpa dokumen atau transaksi dapat dihapus. Snapshot disimpan.',{reason:true,accept:'Ya, hapus'});if(!d)return;await call('deleteTrip',{id:t.id,revision:t.revision,reason:d.reason});if($('modal').open)closeModal();await refresh();toast('Perjalanan dipindah ke riwayat hapus.');return;}
  if(a==='deleteArchive'){const t=S.detail.trip,d=await confirmBox('Hapus indeks arsip dari daftar aktif? File asli di Drive tetap dipertahankan.',{reason:true,accept:'Ya, hapus indeks'});if(!d)return;await call('deleteArchive',{id:b.dataset.id,revision:t.revision,reason:d.reason});await refreshDetail('docs');toast('Indeks dipindahkan ke riwayat hapus.');return;}
  if(a==='openChecklist'){await openTrip(b.dataset.id,'checklist');return;}
  if(a==='masterTemplateDownload'){downloadBlob(await call('masterDownload',{kind:b.dataset.kind,id:b.dataset.id}));return;}
  if(a==='masterTemplateActivate'){const report=await call('masterInspect',{kind:b.dataset.kind,id:b.dataset.id});const msg='Aktifkan master ini untuk seluruh dokumen baru? Arsip lama tidak berubah.\n\n'+(report.warnings.length?report.warnings.join('\n'):'Struktur placeholder terdeteksi.');const r=await confirmBox(msg,{reason:true,accept:'Ya, aktifkan setelah diperiksa'});if(!r)return;S.masterTemplates=await call('masterActivate',{kind:b.dataset.kind,id:b.dataset.id,reason:r.reason,acceptWarnings:true});render();toast('Master aktif diperbarui.');return;}
  if(a==='quickExcel'){await quickExcel(b.dataset.id,b.dataset.kind,b.dataset.part||'');return;}
  if(a==='quickWord'){await quickWord(b.dataset.id,b.dataset.kind,b.dataset.part||'');return;}
  if(a==='printPreview'){await printPreview();return;}
  if(a==='nav'){await navTo(b.dataset.page);return;}
  if(a==='reload'){await refresh();if(['audit','trash','templates','accounts'].includes(S.page))await navTo(S.page);toast('Data diperbarui');return;}
  if(a==='search'){S.query=$('query').value;S.listPage=1;render();return;}
  if(a==='listPage'){S.listPage+=Number(b.dataset.delta);render();return;}
  if(a==='agendaDay'){S.agendaDate=b.dataset.date;renderAgenda();return;}
  if(a==='agendaMonth'){moveAgenda(Number(b.dataset.delta));return;}
  if(a==='agendaToday'){const today=todayISO();if(!today.startsWith(String(S.data.year))){toast('Hari ini berada di luar tahun anggaran yang dipilih.');return;}S.agendaMonth=Number(today.slice(5,7));S.agendaDate=today;renderAgenda();return;}
  if(a==='masterTab'){S.master=b.dataset.key;S.masterQuery='';S.listPage=1;render();return;}
  if(a==='masterSearch'){S.masterQuery=$('masterQuery').value;S.listPage=1;render();return;}
  if(a==='editBudget'){if(!superRole())throw Error('Akses Super Admin diperlukan.');const activityId=b.dataset.id,row=(S.data.master.budgets||[]).find(z=>z.activityId===activityId);S.master='budgets';masterForm(row?.id||'','',activityId);return;}
  if(a==='newMaster'||a==='editMaster'){masterForm(b.dataset.id||'');return;}
  if(a==='newTrip'){resumeDraft=null;tripForm();return;}
  if(a==='wizardBack'){if(draft.step===0){if(await confirmBox('Tutup pengajuan yang belum disimpan?',{accept:'Ya, tutup',cancel:'Tetap edit'}))closeModal();}else{syncDraftSelection();showWizard(draft.step-1);}return;}
  if(a==='wizardNext'){if(validateWizardStep(draft.step)){showWizard(Math.min(2,draft.step+1));}return;}
  if(a==='removeParticipant'){syncDraftSelection();delete draft.participants[b.dataset.id];renderPickerList();renderCosts();return;}
  if(a==='refreshPicker'){const saved=rememberTrip();await refresh();restoreTrip(saved);toast('Daftar peserta diperbarui');return;}
  if(a==='clearPicker'){draft.participants={};renderPickerList();renderCosts();return;}
  if(a==='selectVisible'){
    syncDraftSelection();const es=visiblePickerEmployees(),merged=new Set([...Object.keys(draft.participants),...es.map(e=>e.id)]);
    if(merged.size>40)throw Error('Hasil filter akan melebihi 40 peserta. Persempit filter atau kurangi pilihan.');
    es.forEach(e=>{draft.participants[e.id]=draft.participants[e.id]||{};});renderPickerList();renderCosts();return;
  }
  if(a==='addTripEmployee'){
   if(!role('ADMIN'))throw Error('Hanya administrator dapat menambah pegawai.');
   const activity=S.data.master.activities.find(x=>x.id===$('tripForm').elements.activityId.value);if(!activity)throw Error('Pilih kegiatan dahulu.');
   resumeDraft=rememberTrip();S.master='employees';masterForm('',draft.filter||activity.unit);return;
  }
  if(a==='openBpk'){if(!superRole())throw Error('Akses Super Admin diperlukan.');await openTrip(b.dataset.id,'bpkDetail');bpkForm(b.dataset.part);return;}
  if(a==='openCorrection'){if(!superRole())throw Error('Akses Super Admin diperlukan.');await openTrip(b.dataset.id,'correction');if(b.dataset.part){const person=$('correction_'+b.dataset.part);if(person){person.open=true;person.scrollIntoView?.({block:'start'});}}return;}
  if(a==='superReopen'){if(!superRole())throw Error('Akses Super Admin diperlukan.');const mode=b.dataset.mode,t=S.detail.trip,r=await confirmBox(mode==='plan'?'Buka kembali perjalanan sebagai draft? Pengajuan dan persetujuan harus diulang.':'Buka kembali SPJ untuk koreksi? Realisasi dan pembayaran lama tetap tersimpan, namun status final dibuka; verifikasi dan finalisasi ulang diperlukan.',{reason:true,accept:'Ya, buka kembali'});if(!r)return;await call('superReopen',{id:t.id,revision:t.revision,mode,reason:r.reason});await refreshDetail(mode==='spj'?'actual':'info');toast('Status diperbarui. Lanjut koreksi melalui formulir terkait.');return;}
  if(a==='openActual'){await openTrip(b.dataset.id,'actual');const t=S.detail.trip;if(t.status==='DRAFT'&&canCreate()&&!t.crossUnitGuest&&(S.data.user.role!=='PEGAWAI'||t.creator===S.data.user.email))tripForm(t,S.detail.participants,{step:2});return;}
  if(['open','openDocs'].includes(a)){await openTrip(b.dataset.id,a==='openDocs'?'docs':'info');return;}
  if(a==='editTrip'){tripForm(S.detail.trip,S.detail.participants);return;}
  if(a==='detailTab'){S.tab=b.dataset.key;renderDetail();return;}
  if(a==='editBpk'){bpkForm(b.dataset.id);return;}
  if(a==='transition'){
   const action=b.dataset.transition,need=['return','cancel','spjReturn'].includes(action),decision=await confirmBox('Lanjutkan tindakan '+b.textContent+'?',{reason:need,accept:action==='approve'?'Ya, setujui':action==='return'||action==='spjReturn'?'Ya, kembalikan':action==='cancel'?'Ya, batalkan':'Ya, lanjutkan',cancel:'Batal'});if(!decision)return;const note=decision.reason;
   await call('transition',{id:S.detail.trip.id,revision:S.detail.trip.revision,action,note});await refreshDetail('info');toast('Status diperbarui');return;
  }
  if(a==='v64Select'){v64SelectBatch(b.dataset.mode,b.dataset.on==='1');return;}
  if(a==='v64BatchStart'){await v64StartBatch(b.dataset.mode);return;}
  if(a==='v64BatchStop'){if(v64BatchJob){v64BatchJob.stop=true;v64BatchPaint(v64BatchJob);}return;}
  if(a==='v64BatchZip'){v64DownloadZip();return;}
  if(a==='v64BatchBack'){if(v64BatchJob?.running)return;const id=v64BatchJob?.tripId||S.detail?.trip.id;v64ClearJob();if(id)await openTrip(id,'docs');else closeModal();return;}
  if(a==='v64OfficerMaster'){await v65OpenProfile(S.detail?.trip.unit);return;}
  if(a==='v65ProfileTrip'){const t=S.data.trips.find(t=>t.id===b.dataset.id)||(S.detail?.trip.id===b.dataset.id?S.detail.trip:null);if(t)await v65OpenProfile(t.unit);return;}
  if(a==='v65ProfileUnit'){if(v65Job?.running)return;if(v65Job?.entries.length&&!await confirmBox('Kembali untuk melengkapi profil? Hasil baru yang berhasil dibuat tetap ada di arsip. Pastikan hasil yang dibutuhkan sudah disimpan.',{accept:'Atur profil'}))return;await v65OpenProfile(b.dataset.unit);return;}
  if(a==='v65RegPick'){v65Pick(b.dataset.on);return;}
  if(a==='v65RegRun'){await v65StartRegister(b.dataset.mode);return;}
  if(a==='v65RegList'){v65PrintList();return;}
  if(a==='v65RegStop'){if(v65Job){v65Job.stop=true;v65PaintJob();}return;}
  if(a==='v65RegZip'){v65RegisterZip();return;}
  if(a==='v66RegWord'){v65Register.format='DOCX';if($('v65RegFormat'))$('v65RegFormat').value='DOCX';v65RegCounts();await v65StartRegister('download');return;}
  if(a==='v66ListWord'){v66DownloadListWord();return;}
  if(a==='v66One'){v66DownloadOne(b.dataset.job,Number(b.dataset.index));return;}
  if(a==='v65RegPrint'){await v65PrintDocuments();return;}
  if(a==='quickPdf'){await v63QuickExport(b.dataset.id,b.dataset.kind,b.dataset.part||'','PDF');return;}
  if(a==='quickDoc'){await quickDocument(b.dataset.id,b.dataset.kind,b.dataset.part||'');return;}
  if(a==='previewArchive'){await previewArchive(b.dataset.id);return;}
  if(a==='previewDoc'){await previewGenerated(selectedDocParams());return;}
  if(a==='previewBack'){if(previewState?.meta?.master&&S.mapReport){v6MasterReport(S.mapReport,S.mapDraft);return;}const id=S.detail?.trip.id;if(id)await openTrip(id,'docs');else closeModal();return;}
  if(a==='previewDownload'){if(previewState)downloadBlob(previewState.data);return;}
  if(a==='pdfPage'||a==='pdfJump'){await pdfViewerAction('pdfPage',a==='pdfJump'?$('pdfJump').value:b.dataset.page);return;}
  if(['pdfPrev','pdfNext','pdfZoomIn','pdfZoomOut','pdfFit'].includes(a)){await pdfViewerAction(a);return;}
  if(a==='archivePreview'){
   if(!previewState?.meta?.params)throw Error('Pratinjau tidak tersedia.');
   const opts={...previewState.meta.params,format:b.dataset.format};
   await v63GenerateDownload(opts);toast('Dokumen diarsipkan dan diunduh.');return;
  }
  if(a==='download'){downloadBlob(await call('download',{fileId:b.dataset.id}));return;}
  if(a==='export'){if(b.dataset.kind==='Schedule'){await v61ScheduleForm(b.dataset.format);return;}downloadBlob(await call('export'+b.dataset.kind,{year:S.data.year,month:S.month,unit:S.unit,format:b.dataset.format}));return;}
  if(a==='loadBpk'){const p=bpkParams();S.from=p.from;S.to=p.to;S.bpk=await call('bpk',p);render();return;}
  if(a==='exportRegister'){downloadBlob(await call('exportRegister',{year:S.data.year,unit:S.unit,status:S.status,query:S.query,kind:b.dataset.kind,format:b.dataset.format}));return;}
  if(a==='exportBudget'){downloadBlob(await call('exportBudget',{year:S.data.year,unit:S.unit,activityId:S.budgetActivity||''}));return;}
  if(a==='exportBpk'){downloadBlob(await call('exportBpk',bpkParams()));return;}
 });
});
document.addEventListener('change',e=>{
 const t=e.target;
 if(t.matches?.('[data-v615-pick]')){const r=V615.data?.rows.find(x=>x.id===t.dataset.v615Pick&&x.canApprove);if(t.checked&&r&&V615.selected.size<10)V615.selected.set(r.id,r);else if(t.checked&&!V615.selected.has(t.dataset.v615Pick))t.checked=false;else if(!t.checked)V615.selected.delete(t.dataset.v615Pick);if($('v615PickCount'))$('v615PickCount').textContent=V615.selected.size+' dipilih (maks. 10)';return;}
 if(t.id==='v615Unit'&&V615.view==='analytics'){V615.unit=t.value;v615Reset();v615Paint();v615AfterRender();return;}
 if(t.matches?.('[data-v65-check]')){v65ChangeCheck(t);return;}
 if(t.id==='v65RegFormat'){v65RegCounts();return;}
 if(t.name==='v65profileSource'&&t.closest('#masterForm')){act(()=>v65ApplyProfile(t.form,t.value));return;}
 if(t.id==='refSelect'){renderRefDetails();return;}
  if(t.closest('#masterForm')&&t.name.startsWith('v64pick_')){v64FillOfficer(t.form,t.name.slice(8),t.value);return;}
  if(t.matches?.('[data-v64-gen],[data-v64-archive]')||t.id==='v64BatchFormat'){v64BatchCounts();return;}
  if(t.closest('#masterForm')&&t.name==='role'&&S.master==='users'){v61SyncUserUnit(t.form);return;}
  if(t.closest('#docsForm')&&t.name==='kind'&&t.form.elements.format.value==='XLSX'&&!v5RiilClient(t.value)){t.form.elements.format.value='DOCX';return;}
  if(t.closest('#mappingForm')&&['sampleTrip','samplePart','sampleMode'].includes(t.name)){if(t.name==='sampleTrip')v61MasterParts(t.form);act(()=>v61LoadMasterContext(t.form));return;}
  if(t.closest('#mappingForm')&&t.name.startsWith('map_')){v61PaintMasterContext(t.form);return;}
 if(t.id==='year'){act(async()=>{S.budgetActivity='';S.listPage=1;S.bpk=null;S.from='';S.to='';await refresh(Number(t.value));if(S.page==='audit')await navTo('audit');});return;}
 if(t.id==='month'){S.month=Number(t.value);render();return;}
 if(t.id==='pageSize'){S.pageSize=Number(t.value);S.listPage=1;render();return;}
 if(t.id==='budgetActivity'){S.budgetActivity=t.value;render();return;}
 if(t.id==='unit'){S.budgetActivity='';S.listPage=1;if(S.page==='bpk'){S.from=$('bpkFrom').value;S.to=$('bpkTo').value;S.bpk=null;}S.unit=t.value;render();return;}
 if(t.id==='status'){S.listPage=1;S.status=t.value;S.query=$('query')?.value||'';render();return;}
 if(t.closest('#tripForm')){
  if(t.name==='leadEmployeeId'){draft.leadEmployeeId=t.value;updateWizardSummary();return;}
  if(t.id==='pickerUnit'){syncDraftSelection();draft.filter=t.value;renderPickerList();updateParticipantHelp();return;}
  readDraftCosts();
  if(t.classList.contains('pick')){syncDraftSelection();renderCosts();}
  else if(t.name==='activityId')renderPicker();
  else if(['start','end','rateId'].includes(t.name))renderCosts();
 }
});
document.addEventListener('paste',e=>{const el=e.target;if(!el.dataset?.money)return;const raw=String(e.clipboardData?.getData('text')||'').trim().replace(/^Rp\s*/i,'');if(!/^\d+$/.test(raw)&&!/^\d{1,3}(?:\.\d{3})+$/.test(raw)){e.preventDefault();toast('Tempel nominal rupiah bulat, misalnya Rp 1.250.000.',true);}});
document.addEventListener('input',e=>{
 if(e.target.dataset?.money)validateMoney(e.target);
 if(e.target.id==='pickerQuery'){syncDraftSelection();draft.query=e.target.value;renderPickerList();updateParticipantHelp();return;}
 if(e.target.closest('#travelCosts'))updateDraftTotal();
});
document.addEventListener('keydown',e=>{if(e.key==='Enter'&&e.target.id==='masterQuery'){e.preventDefault();S.masterQuery=e.target.value;S.listPage=1;render();return;}if(e.key==='Enter'&&e.target.id==='pickerQuery'){e.preventDefault();return;}if(e.key==='Enter'&&e.target.id==='query'){e.preventDefault();S.query=e.target.value;S.listPage=1;render();}});
let lastInvalidAt=0;
document.addEventListener('invalid',e=>{e.preventDefault();if(e.target.closest?.('#tripForm'))return;const now=Date.now();if(now-lastInvalidAt<200)return;lastInvalidAt=now;e.target.focus?.();toast(e.target.validationMessage||'Periksa kembali kolom yang wajib diisi.',true);},true);
document.addEventListener('submit',e=>{
 const f=e.target;e.preventDefault();
 act(async()=>{
  const data=formData(f);
   if(f.id==='loginForm'){try{const r=await call('login',{username:data.username,password:data.password,bootstrap:true,delta:true});f.reset();$('initialError').textContent='';await v6Enter(r);}catch(e){$('initialError').textContent=e.message;f.elements.password.value='';}return;}
   if(f.id==='firstPasswordForm'||f.id==='myPasswordForm'){await v6PasswordSubmit(f,data);return;}
   if(f.id==='accountForm'){if(data.password!==data.confirmPassword)throw Error('Ulangi password dengan benar.');if(!await confirmBox('Buat/reset kredensial sementara? Semua sesi lama dibatalkan.',{accept:'Simpan login'}))return;try{S.accounts=await call('provisionLogin',{email:f.dataset.email,username:data.username,password:data.password});closeModal();render();toast('Login sementara disimpan.');}finally{f.reset();}return;}
   if(f.id==='scheduleExportForm'){const payload={year:S.data.year,month:S.month,unit:S.unit,format:f.dataset.format,city:data.city,signDate:data.signDate};if(!await confirmBox('Unduh matriks jadwal dengan lokasi dan tanggal penetapan tersebut?',{accept:'Unduh'}))return;downloadBlob(await call('exportSchedule',payload));closeModal();toast('Matriks jadwal diunduh. Ruang tanda tangan belum ditandatangani.');return;}
   if(f.id==='mappingForm'){const report=S.mapReport,mapping={};report.tokens.forEach((t,i)=>{if(('map_'+i) in data)mapping[t.token]=data['map_'+i];});const confirm=await confirmBox('Simpan pemetaan variabel pada revisi ini?',{reason:true,accept:'Simpan pemetaan'});if(!confirm)return;v6MasterReport(await call('masterMap',{kind:report.kind,id:report.id,mapping,reason:confirm.reason}));toast('Pemetaan disimpan.');return;}
   if(f.id==='officialForm'){const t=S.detail.trip,file=f.elements.file.files[0];if(!file||file.size>5242880||!file.name.toLowerCase().endsWith('.pdf'))throw Error('Pilih PDF asli maksimal 5 MiB.');if(!data.ack)throw Error('Konfirmasi pemeriksaan naskah dahulu.');if(!await confirmBox('Simpan nomor/tanggal dan PDF resmi? Arsip asli tidak akan diubah.',{accept:'Ya, terima naskah resmi'}))return;const out=await call('importOfficial',{id:t.id,revision:t.revision,kind:f.dataset.kind,participantId:f.dataset.part,number:data.number,issueDate:data.issueDate,reference:data.reference,reason:data.reason,ack:true,mime:'application/pdf',base64:await v5ReadFile(file)});await refreshDetail('docs');toast(out.complete?'Seluruh naskah resmi SPT dan SPPD telah tercatat.':'Naskah resmi disimpan, nomor tersinkron.');return;}
   if(f.id==='masterTemplateForm'||f.id==='masterLogoForm'){
   const file=f.elements.file.files[0];if(!file)throw Error('Pilih file terlebih dahulu.');const logo=f.id==='masterLogoForm';if(file.size>(logo?1048576:2097152))throw Error('Ukuran file melebihi batas.');
   const r=await confirmBox(logo?'Ganti logo instansi pada dokumen baru?':'Simpan revisi master? Master belum aktif sampai disetujui melalui tombol Aktifkan.',{reason:true,accept:logo?'Ya, ganti logo':'Ya, simpan revisi'});if(!r)return;
   const base64=await v5ReadFile(file);if(logo){await call('logoUpload',{name:file.name,mime:file.type,base64,reason:r.reason});await refresh();S.masterTemplates=await call('masterTemplates');render();toast('Logo diperbarui.');}else{S.masterTemplates=await call('masterUpload',{kind:data.kind,name:file.name,base64,reason:r.reason});render();if(S.masterTemplates.uploaded)v6MasterReport(S.masterTemplates.uploaded);else toast('Revisi master tersimpan, belum aktif.');}return;
  }
  if(f.id==='globalSearchForm'){if(S.page!=='trips')v65RegisterReset();$('sidebar').classList.remove('open');S.page='trips';S.query=String(data.globalQuery||'').trim();S.status='';S.unit='';S.listPage=1;render();return;}
  if(f.id==='masterForm'){
   const id=f.dataset.id;if(id){if(S.master==='users')data.email=id;else data.id=id;if(S.master==='budgets')data.activityId=(S.data.master.budgets.find(x=>x.id===id)||{}).activityId;}
   const confirmation=await confirmBox('Simpan perubahan '+M[S.master][0]+'?',{reason:superRole()&&!!id,accept:'Ya, simpan'});if(!confirmation)return;
   await call('saveMaster',{kind:S.master,row:data,reason:confirmation.reason});
   if(resumeDraft){const saved=resumeDraft;await refresh();restoreTrip(saved);toast('Pegawai tersimpan. Centang peserta baru pada daftar.');}
   else{closeModal();await refresh();toast('Master disimpan');}
  }else if(f.id==='configForm'){
   const confirmation=await confirmBox('Simpan perubahan pengaturan?',{accept:'Ya, simpan',reason:superRole()});if(!confirmation)return;await call('saveConfig',{...data,reason:confirmation.reason});await refresh();toast('Pengaturan disimpan');
  }else if(f.id==='tripForm'){
   if(draft.step!==2){if(validateWizardStep(draft.step))showWizard(Math.min(2,draft.step+1));return;}
   if(!validateWizardStep(0)||!validateWizardStep(1)||!validateWizardStep(2))return;
   syncDraftSelection();const chosen=Object.entries(draft.participants).map(([id,p])=>({...p,employeeId:id}));
   if(chosen.length<1||chosen.length>40){updateParticipantHelp();throw Error(chosen.length<1?'Centang minimal satu peserta aktif.':'Maksimum 40 peserta. Kurangi pilihan.');}
   const confirmation=await confirmBox('Simpan draft perjalanan dinas untuk '+chosen.length+' peserta? Periksa kembali biaya, tanggal dan bukti sebelum menyimpan.',{accept:'Ya, simpan draft',reason:superRole()&&!!draft.id});if(!confirmation)return;
   const rs=await call('saveTrip',{...data,id:draft.id,revision:draft.revision,leadEmployeeId:draft.leadEmployeeId,participants:chosen,reason:confirmation.reason});await refresh();await openTrip(rs.id);toast('Draft tersimpan');
  }else if(f.id==='v71FilterForm'){await v71Submit();
  }else if(f.id.startsWith('v7')){await v7Submit(f,data);
  }else if(f.id==='superCorrectForm'){
   if(!superRole())throw Error('Akses Super Admin diperlukan.');
   const t=S.detail.trip,d=await confirmBox('Simpan koreksi administrasi? Arsip lama tidak diubah; untuk perjalanan yang telah disetujui status SRIKANDI akan memerlukan verifikasi ulang jika data berubah.',{reason:true,accept:'Ya, simpan koreksi'});if(!d)return;
   const trip=Object.fromEntries(['title','venue','basis','transportMode','costLevel','sppdCode','note','leadEmployeeId','stNo','issueDate'].filter(k=>k in data).map(k=>[k,data[k]]));
   const participants=S.detail.participants.map(p=>({id:p.id,...Object.fromEntries(['name','nip','rank','position','employeeUnit','sppdNo'].filter(k=>('p_'+p.id+'_'+k) in data).map(k=>[k,data['p_'+p.id+'_'+k]]))}));
   const r=await call('superCorrect',{id:t.id,revision:t.revision,trip,participants,reason:d.reason});await refreshDetail('correction');toast(r.unchanged?'Tidak ada perubahan data.':'Koreksi disimpan dalam Audit Trail.');
  }else if(f.id==='numberForm'){
   const t=S.detail.trip;if(superRole()){S.tab='correction';renderDetail();toast('Untuk koreksi nomor resmi oleh Super Admin, gunakan formulir Koreksi Super Admin. Alasan dan versi arsip dicatat.');return;}if(!await confirmBox('Simpan nomor resmi surat?',{accept:'Ya, simpan'}))return;await call('saveNumber',{id:t.id,revision:t.revision,stNo:data.stNo,issueDate:data.issueDate,participants:S.detail.participants.map(p=>({id:p.id,sppdNo:data['sppd_'+p.id]}))});await refreshDetail('numbers');toast('Nomor disimpan');
  }else if(f.id==='actualForm'){
   const t=S.detail.trip,d=await confirmBox('Simpan realisasi dan/atau pembayaran sesuai bukti?',{accept:'Ya, simpan',reason:superRole()});if(!d)return;await call('saveActual',{id:t.id,revision:t.revision,reason:d.reason,report:data.report,participants:S.detail.participants.map(p=>({id:p.id,...Object.fromEntries(['actualDaily','actualFuel','actualToll','actualOther','actualHotel','paid'].map(k=>[k,data[k+'_'+p.id]??p[k]]))}))});await refreshDetail('actual');toast('Realisasi/pembayaran disimpan');
  }else if(f.id==='docsForm'){
   const docParams=selectedDocParams();
   await v63GenerateDownload(docParams);await openTrip(S.detail.trip.id,'docs');toast((v63OfficialClient(docParams.kind))?(docParams.format==='DOCX'?'Word template diarsipkan & diunduh. Unggah ke SRIKANDI.':'PDF draf diarsipkan & diunduh. Bukan naskah resmi dan bukan file upload SRIKANDI.'):'Dokumen diarsipkan & diunduh.');
  }else if(f.id==='uploadForm'){
   const file=f.querySelector('input[type=file]').files[0];if(!file||file.size>5*1024*1024)throw Error('Pilih file maksimal 5 MiB.');
   const base64=await new Promise((resolve,reject)=>{const r=new FileReader();r.onload=()=>resolve(String(r.result).split(',')[1]);r.onerror=()=>reject(new Error('Gagal membaca file'));r.readAsDataURL(file);});
   await call('upload',{id:S.detail.trip.id,kind:data.kind,participantId:data.participantId,name:file.name,mime:file.type,base64});await openTrip(S.detail.trip.id,'docs');toast('Berkas tersimpan di Drive privat');
  }else if(f.id==='srikandiForm'){
   const t=S.detail.trip;if(!await confirmBox('Simpan status SRIKANDI sesuai naskah resmi?',{accept:'Ya, simpan'}))return;await call('saveSrikandi',{id:t.id,revision:t.revision,...data});await refreshDetail('docs');toast('Status SRIKANDI disimpan');
  }else if(f.id==='bpkForm'){
   const t=S.detail.trip,d=await confirmBox('Simpan data BPK sesuai bukti?',{accept:'Ya, simpan',reason:superRole()});if(!d)return;await call('saveBpk',{id:t.id,revision:t.revision,participantId:f.dataset.id,row:data,reason:d.reason});await refreshDetail('bpkDetail');toast('Data BPK tersimpan');
  }
 });
});
$('modal').addEventListener('cancel',e=>{if(v65Job&&$('v65Progress')){e.preventDefault();if(v65Job.running){v65Job.stop=true;v65PaintJob();}return;}if(v64BatchJob&&$('v64BatchProgress')){e.preventDefault();if(v64BatchJob.running){v64BatchJob.stop=true;v64BatchPaint(v64BatchJob);}return;}if(resumeDraft){e.preventDefault();restoreTrip(resumeDraft);return;}if(previewState){e.preventDefault();renderDetail();return;}if($('tripForm')||$('superCorrectForm')){e.preventDefault();void confirmBox('Tutup formulir yang belum disimpan?',{accept:'Ya, tutup',cancel:'Tetap edit'}).then(r=>{if(r)closeModal();});}});
$('modal').addEventListener('close',releasePreview);
// ================ V6 — login and account management =================
let v6Token='',v6LoginName='',v6ForcePassword=false,v6Epoch=0;
try{v6Token=sessionStorage.getItem('ESPPD_V6_SESSION')||'';}catch(e){}
function v6StoreSession(token){v6Token=String(token||'');try{if(v6Token)sessionStorage.setItem('ESPPD_V6_SESSION',v6Token);else sessionStorage.removeItem('ESPPD_V6_SESSION');}catch(e){}}
function v6ShowLogin(message='',clear=true){
 if(clear){v71Forget();v615Reset(true);v65ClearJob();v65RegisterReset();v64ClearJob();v6Epoch++;v68RefreshSerial++;v68LastSync=0;v6StoreSession('');S.data=null;partSource=null;partIndex.clear();v68TripSource=null;v68ParticipantSource=null;v68TripList=[];v68Search.clear();S.detail=null;S.page='dashboard';S.unit='';S.status='';S.query='';S.masterTemplates=null;S.accounts=null;S.mapReport=null;S.bpk=null;S.trash=[];draft={};resumeDraft=null;
  releasePreview();if($('modal').open)$('modal').close();if($('refDialog').open)$('refDialog').close();if($('v610PrefsDialog')?.open)$('v610PrefsDialog').close();['content','modalBody','profile','nav','agendaRail'].forEach(id=>$(id).innerHTML='');
 }
 $('shell').hidden=true;$('initial').hidden=false;$('loginForm').hidden=false;$('firstPasswordForm').hidden=true;$('initialHeading').textContent='Masuk ke aplikasi';$('initialSubtitle').textContent='Gunakan username dan password akun E-SPPD.';$('initialError').textContent=message;$('loginForm').reset();$('loginPassword').type='password';v6ForcePassword=false;
}
function v6ShowFirstPassword(r){
 v6ForcePassword=true;v6LoginName=r.username||'';$('shell').hidden=true;$('initial').hidden=false;$('loginForm').hidden=true;$('firstPasswordForm').hidden=false;$('firstPasswordForm').reset();$('initialHeading').textContent='Buat password baru';$('initialSubtitle').textContent='Password sementara wajib diganti sebelum membuka data dinas.';$('initialError').textContent='';
}
async function v6Enter(r){
 v6StoreSession(r.token||v6Token);v6LoginName=r.username||v6LoginName;
 if(r.mustChange){v6ShowFirstPassword(r);return;}
 v6ForcePassword=false;if(r.bootstrap)applyBootstrap(r.bootstrap);else await refresh();
 if(google.script.url)google.script.url.getLocation(loc=>{const trip=loc.parameter?.trip,file=loc.parameter?.file;if(trip&&S.data)act(async()=>{await openTrip(trip,file?'docs':'info',file||'');});});
}
function v6PasswordFields(first=false){return '<div class="fields">'+field('currentPassword','Password saat ini','','password',{required:true,wide:true})+field('newPassword','Password baru (minimal 12 karakter)','','password',{required:true,wide:true})+field('confirmPassword','Ulangi password baru','','password',{required:true,wide:true})+'</div><p class="muted">Gunakan frasa sandi unik. Semua sesi lama dibatalkan setelah perubahan.</p><div class="formActions"><button class="btn primary">Ganti password</button></div>';}
async function v6PasswordSubmit(f,data){if(data.newPassword!==data.confirmPassword)throw Error('Ulangi password baru dengan benar.');if(String(data.newPassword||'').length<12)throw Error('Password baru minimal 12 karakter.');try{const r=await call('changePassword',{currentPassword:data.currentPassword,newPassword:data.newPassword});f.reset();v6StoreSession(r.token);if($('modal').open)closeModal();await v6Enter(r);toast('Password diperbarui.');}finally{f.reset();}}
function v6AccountsPage(){
 if(!superRole())return '<div class="notice">Akses Super Admin diperlukan.</div>';
 const rows=S.accounts||[];
 return heading('Akun & akses','Kelola username, password sementara, dan peran pengguna.',btn('Kelola role pengguna','userMasterLink',{},'primary'))+
 panel('Daftar akun','<div class="notice">Tambahkan email Google, nama, role, bidang dan status di Master Data → Pengguna. Setelah itu buat kredensial aplikasi. Password sementara wajib diganti pengguna; password tidak dapat dilihat kembali.</div>'+table(['Pengguna','Role / bidang','Username','Login aplikasi','Aksi'],rows.map(r=>[
 '<strong>'+esc(r.name)+'</strong><span class="muted">'+esc(r.email)+'</span>',esc(roleNames[r.role]||r.role)+'<span class="muted">'+esc(r.unit==='*'?'Seluruh dinas':r.unit)+'</span>',esc(r.username||'—'),esc(r.active!=='YES'?'Nonaktif':r.credential==='READY'?'Siap':r.credential==='TEMP'?'Wajib ganti password':'Belum dibuat')+'<span class="muted">'+esc(r.updated||'')+'</span>',(r.isOwner?(S.data.user.isOwner?btn('Ganti password','myPassword',{},'sm'):'<small class="muted">Dilindungi</small>'):r.active==='YES'&&(r.role!=='SUPER_ADMIN'||S.data.user.isOwner)?btn(r.credential==='NONE'?'Buat login':'Reset login','accountEdit',{id:r.email},'sm primary'):'<small class="muted">—</small>')+(canEditUser(r)?btn('Edit role','accountRoleEdit',{id:r.email},'sm'):'')
 ])));
}
function v6AccountForm(email){
 const r=(S.accounts||[]).find(x=>x.email===email);if(!r||r.isOwner)throw Error('Akun dilindungi.');
 modal('Atur login pengguna','<div class="notice">'+esc(r.name+' · '+r.email+' · '+(roleNames[r.role]||r.role))+'</div><form id="accountForm" data-email="'+esc(email)+'"><div class="fields">'+field('username','Username unik',r.username||r.email.toLowerCase(),'text',{required:true,wide:true})+field('password','Password sementara (minimal 12 karakter)','','password',{required:true,wide:true})+field('confirmPassword','Ulangi password sementara','','password',{required:true,wide:true})+'</div><p class="muted">Sampaikan password sementara secara pribadi. Pengguna wajib menggantinya saat masuk; semua sesi lama dicabut.</p><div class="formActions"><button class="btn primary">Simpan login</button></div></form>');
}
// ================ V6 — master preview and optional mapping =================
const V6_FIELD_LABELS={GOV:'Pemerintah',AGENCY:'Instansi',ADDRESS:'Alamat',CONTACT:'Kontak',WEBSITE:'Website',CITY:'Kota penetapan',ISSUE:'Tanggal terbit',NUMBER:'Nomor naskah',SIGNTITLE:'Jabatan penandatangan',SIGNNAME:'Nama penandatangan',SIGNRANK:'Pangkat penandatangan',SIGNNIP:'NIP penandatangan',SIGNPLACE:'Slot tanda tangan',PURPOSE:'Maksud tugas',RULEBLOCK:'Blok dasar hukum',PEOPLEBLOCK:'Blok peserta',RULES:'Dasar hukum ringkas',PARTICIPANTS:'Peserta ringkas',NAME:'Nama pegawai',NIP:'NIP pegawai',RANK:'Pangkat pegawai',POSITION:'Jabatan pegawai',ORIGIN:'Asal',DEST:'Tujuan',START:'Berangkat',END:'Kembali',DAYS:'Lama hari',DAYWORDS:'Lama terbilang',DAILY:'Uang harian',TRANSPORT:'Transportasi',HOTEL:'Penginapan',TOTAL:'Total',PAID:'Dibayar',BALANCE:'Kurang/lebih',WORDS:'Terbilang',ACTIVITY:'Kegiatan',UNIT:'Bidang',YEAR:'Tahun anggaran',VENUE:'Lokasi',STNO:'Nomor SPT',SPPDNO:'Nomor SPPD',SPTISSUE:'Tanggal SPT',SPPDISSUE:'Tanggal SPPD',EMPTY:'Kosongkan eksplisit',TRIPNOTE:'Catatan perjalanan asli',NOTE:'Keterangan biaya = maksud perjalanan',TREASURER:'Nama bendahara',TREASURERTITLE:'Jabatan bendahara',TREASURERNIP:'NIP bendahara'};
function v61SyncUserUnit(f){
 if(!f?.elements?.role||!f.elements.unit)return;
 const u=f.elements.unit,r=f.elements.role.value,all=['SUPER_ADMIN','ADMIN','HEAD'].includes(r),scoped=['APPROVER','OPERATOR','PEGAWAI'].includes(r);
 if(all){if(u.value&&u.value!=='*')u.dataset.lastUnit=u.value;u.value='*';u.readOnly=true;}
 else{u.readOnly=false;if(scoped&&u.value==='*')u.value=u.dataset.lastUnit||S.data.config.defaultUnit||'';}
 const hint=$('roleUnitHint');if(hint)hint.textContent=all?'Otomatis * — seluruh dinas.':scoped?'Wajib satu bidang/unit.':'Pilih satu bidang atau * untuk lintas unit.';
}
const V62_SPT_TOKENS={NUMBER:'${nomor_naskah}',STNO:'${nomor_naskah}',SIGNPLACE:'${ttd_pengirim}',SIGNNAME:'${nama_pengirim}',SIGNNIP:'${nip_pengirim}'};
const V63_SPPD_TOKENS={NUMBER:V62_SPT_TOKENS.NUMBER,SPPDNO:V62_SPT_TOKENS.NUMBER,SIGNPLACE:V62_SPT_TOKENS.SIGNPLACE,SIGNNAME:V62_SPT_TOKENS.SIGNNAME,SIGNNIP:V62_SPT_TOKENS.SIGNNIP};
function v63OfficialToken(kind,key){return (kind==='SPT'?V62_SPT_TOKENS:kind==='SPPD'?V63_SPPD_TOKENS:{})[key]||'';}
function v61FieldSource(key,kind){
 if(['RIIL_WORD','RIIL_EXCEL'].includes(kind)&&['PURPOSE','NOTE'].includes(key))return{label:'Detail perjalanan → Maksud tugas (sama dengan SPPD)',page:'trips'};
 if(v63OfficialToken(kind,key))return{label:'SRIKANDI — diisi saat penerbitan resmi',page:'trips'};
 const conf={GOV:'Nama pemerintah',AGENCY:'Nama instansi',ADDRESS:'Alamat kop',CONTACT:'Telepon/faks kop',WEBSITE:'Website/email',CITY:'Kota penetapan',PPK:'Nama PPK'};
 if(conf[key])return{label:'Pengaturan → '+conf[key],page:'settings'};
 if(['RULEBLOCK','RULES','DPA'].includes(key))return{label:key==='DPA'?'Master Data → Kegiatan (DPA)':'Master Data → Dasar hukum + DPA/keterangan perjalanan',page:'master',tab:key==='DPA'?'activities':'regulations'};
 if(['SIGNTITLE','SIGNNAME','SIGNRANK','SIGNNIP','TREASURER','TREASURERTITLE','TREASURERNIP'].includes(key)){return kind==='SPT'?{label:'Pengaturan → Pejabat Kepala Dinas',page:'settings'}:{label:'Master Data → Pejabat per bidang (KPA/bendahara)',page:'master',tab:'unitProfiles'};}
 if(['ACTIVITY','ACCOUNT','CODE','UNIT'].includes(key))return{label:'Master Data → Kegiatan / data perjalanan',page:'master',tab:'activities'};
 if(key==='SIGNPLACE')return{label:'SRIKANDI — TTE (tidak dihasilkan aplikasi)',page:'trips'};
 if(['NUMBER','ISSUE','STNO','SPPDNO','SPTISSUE','SPPDISSUE','SRINUMBER'].includes(key))return{label:'Detail perjalanan → Dokumen & SRIKANDI / Nomor surat',page:'trips'};
 if(['NAME','NIP','RANK','POSITION','PEOPLEBLOCK','PARTICIPANTS','LEAD'].includes(key))return{label:'Detail perjalanan → Peserta (asal Master Data → Pegawai)',page:'trips'};
 if(['DAILY','TRANSPORT','HOTEL','TOTAL','PAID','BALANCE','WORDS','FUEL','TOLL','OTHER','NIGHTS','STATUS'].includes(key))return{label:'Detail perjalanan → Biaya / realisasi / SPJ',page:'trips'};
 if(['KEEP','EMPTY'].includes(key))return{label:key==='KEEP'?'Belum dipetakan; teks dipertahankan':'Dikosongkan eksplisit',page:'templates'};
 return{label:'Detail perjalanan → Rencana & kegiatan',page:'trips'};
}
function v61MappingKey(f,i){const t=S.mapReport.tokens[i];return f?.elements?.['map_'+i]?.value||t.manualKey;}
function v61MappingParams(f){
 const r=S.mapReport,mapping={};for(let i=0;i<r.tokens.length;i++){const el=f.elements['map_'+i];if(el)mapping[r.tokens[i].token]=el.value;}
 return{kind:r.kind,id:r.id,year:S.data.year,tripId:f.elements.sampleTrip.value,participantId:f.elements.samplePart?.value||'',mode:f.elements.sampleMode?.value||'MANUAL',mapping};
}
function v61MasterParts(f,selected=''){
 if(!f?.elements?.samplePart)return;const ps=S.data.participants.filter(q=>q.tripId===f.elements.sampleTrip.value);
 f.elements.samplePart.innerHTML=ps.length?ps.map(q=>'<option value="'+esc(q.id)+'" '+(q.id===selected?'selected':'')+'>'+esc(q.name)+'</option>').join(''):'<option value="">Peserta simulasi / rombongan</option>';
}
function v61PaintMasterContext(f){
 const r=S.mapReport,c=S.mapContext;
 r.tokens.forEach((t,i)=>{const k=v61MappingKey(f,i),s=v61FieldSource(k,r.kind),source=$('mapSource_'+i),value=$('mapValue_'+i);if(source)source.innerHTML=esc(s.label)+(k==='KEEP'||k==='EMPTY'?'':' '+btn('Buka','mapSource',{i},'sm'));
 if(!value)return;const fixed=v63OfficialToken(r.kind,k),native=t.key==='NATIVE'&&v63OfficialClient(r.kind),v=c?.values?.[k],status=fixed?'SRIKANDI — tetap':native?'SRIKANDI asli':k==='KEEP'?'Dipertahankan':k==='EMPTY'?'Dikosongkan':v?.status||'Belum dimuat';
 value.innerHTML='<span class="badge">'+esc(status)+'</span><span class="muted" style="white-space:pre-wrap;overflow-wrap:anywhere">'+esc(fixed|| (native?t.token:k==='KEEP'?t.token:k==='EMPTY'?'':v?.value||'—'))+'</span>';
 });
}
async function v61LoadMasterContext(f){if(!f||f!==$('mappingForm'))return;const p=v61MappingParams(f),r=await call('masterContext',p);if(f!==$('mappingForm'))return;const current=v61MappingParams(f);if(p.tripId!==current.tripId||p.participantId!==current.participantId||p.mode!==current.mode)return;S.mapContext=r;v61PaintMasterContext(f);const ctx=$('mapContextLabel');if(ctx)ctx.textContent=r.simulation?'Simulasi — konfigurasi instansi dan dasar hukum saat ini; data perjalanan dan peserta contoh.':'Data perjalanan yang dipilih · '+r.unit;}
function v6MasterReport(report,draftMap=null){
 S.mapReport=report;S.mapContext=null;const k=S.masterTemplates.kinds.find(x=>x.kind===report.kind),edit=report.id!=='DEFAULT'&&k.active!==report.id,excel=report.kind==='RIIL_EXCEL',official=['SPT','SPPD'].includes(report.kind);
 const text=report.warnings.length?'<div class="notice"><strong>Catatan (tidak memblokir unggah)</strong><ul>'+report.warnings.map(x=>'<li>'+esc(x)+'</li>').join('')+'</ul></div>':'<div class="notice">Struktur dan placeholder terdeteksi.</div>';
 const rows=report.tokens.map((t,i)=>[
 '<strong class="token-text">'+esc(t.token)+'</strong><span class="muted">'+esc(t.locations.join(', '))+' · '+esc(t.count)+' kali</span>',
 t.fixedFinance?'<span class="badge">Sesuai fungsi — tetap</span>':t.locked?'<span class="badge">SRIKANDI — terkunci</span><span class="muted">'+esc(t.outputToken)+'</span>':t.key==='NATIVE'?'<span class="badge">SRIKANDI asli</span><span class="muted">Dipertahankan pada mode SRIKANDI</span>':esc(t.key==='KEEP'?'Belum dipetakan':t.key),
 t.fixedFinance?esc(t.manualKey):t.locked?esc(t.outputToken):t.key==='NATIVE'?esc(t.manualKey==='KEEP'?'Tetap':t.manualKey):edit?'<select name="map_'+i+'" style="min-width:150px;max-width:100%">'+[['KEEP','Pertahankan apa adanya'],...report.fields.map(x=>[x,(V6_FIELD_LABELS[x]?V6_FIELD_LABELS[x]+' · ':'')+x])].map(([val,label])=>'<option value="'+esc(val)+'" '+(val===(draftMap?.mapping?.[t.token]||t.manualKey)?'selected':'')+'>'+esc(label)+'</option>').join('')+'</select>':esc(t.manualKey),
 '<div id="mapSource_'+i+'">'+esc(v61FieldSource(t.manualKey,report.kind).label)+'</div>',
 '<div id="mapValue_'+i+'">Memuat data…</div>'
 ]);
 modal('Periksa & petakan master',text+'<form id="mappingForm"><div class="notice">Untuk SPT dan SPPD, empat placeholder wajib SRIKANDI selalu dipertahankan, tanpa mode manual. Preview hanya contoh—tidak mengaktifkan master, tidak menambah arsip, dan bukan naskah resmi.</div><div class="fields">'+field('sampleTrip','Data uji',draftMap?.tripId||'','select',{options:[['','Simulasi'],...S.data.trips.map(t=>[t.id,t.destination+' · '+t.start+' · '+t.title])]})+(report.kind!=='SPT'?field('samplePart','Peserta','','select',{options:[['','Peserta contoh']]}):'')+(official?field('sampleMode','Mode','SRIKANDI','select',{options:[['SRIKANDI',report.kind+' — template SRIKANDI (tetap)']]}):'')+'</div><div id="mapContextLabel" class="muted"></div><div class="formActions">'+btn('Muat sumber data','masterContext',{},'sm')+btn(excel?'Unduh contoh Excel':'Unduh contoh Word','masterPreview',{format:excel?'XLSX':'DOCX'},'sm')+(!excel?btn('Pratinjau PDF','masterPreview',{format:'PDF'},'sm primary'):'')+'</div>'+table(['Placeholder','Mode / field','Pemetaan','Sumber data','Nilai / status'],rows)+'<p class="muted">'+(edit?'Pilih field sesuai marker. Uji sebelum menyimpan dan mengaktifkan.':'Master aktif/bawaan dilindungi; unggah revisi baru untuk mengubah pemetaan.')+'</p><div class="formActions">'+(edit?'<button class="btn primary">Simpan pemetaan</button>':'')+'</div></form>');
 const f=$('mappingForm');v61MasterParts(f,draftMap?.participantId);if(f?.elements)void act(()=>v61LoadMasterContext(f));
}
async function v61ScheduleForm(format){
 const r=await call('scheduleSign',{year:S.data.year,month:S.month,unit:S.unit}),who=r.name?esc(r.title)+'<br><b>'+esc(r.name)+'</b><br>'+esc(r.rank||'')+'<br>NIP. '+esc(r.nip):esc(r.title)+'<br>'+esc(r.note);
 modal('Unduh matriks jadwal '+format,'<form id="scheduleExportForm" data-format="'+esc(format)+'"><div class="notice">'+esc(r.scope||'Rekap seluruh bidang')+' · '+esc(mo[S.month-1]+' '+S.data.year)+'<br>'+who+'</div><div class="fields">'+field('city','Lokasi penetapan',r.city,'text',{required:true})+field('signDate','Tanggal penetapan',r.date,'date',{required:true})+'</div><p class="muted">Pejabat otomatis dari Master Data → Pejabat per bidang → Kepala Bidang. Rekap lintas bidang tidak mengatasnamakan satu Kabid. Ruang tanda tangan disediakan, tanpa TTE buatan.</p><div class="formActions"><button class="btn primary">Unduh '+esc(format)+'</button></div></form>');
}
function v6OfficialPanel(t,ps){
 if(S.detail.crossUnitGuest)return '';const rs=S.detail.officialDocs||[],can=role('ADMIN','OPERATOR','APPROVER')&&(['APPROVED','SPJ'].includes(t.status)||superRole()&&t.status==='FINISHED'),ready=['APPROVED','SPJ','FINISHED'].includes(t.status);
 if(!ready)return '';
 let h='<div class="v6-flow"><div><b>1. E-SPPD</b><span>Unduh template Word</span></div><div><b>2. SRIKANDI</b><span>Unggah, nomor & TTE</span></div><div><b>3. E-SPPD</b><span>Terima PDF resmi</span></div></div><p class="muted">Nomor dan tanggal surat berasal dari SRIKANDI atau mekanisme resmi instansi. Pemeriksaan TTE dilakukan di luar E-SPPD.</p>';
 h+=table(['Naskah','Nomor & tanggal resmi','Referensi','Status','Aksi'],rs.map(r=>[
 '<strong>'+esc(r.kind+' · '+r.name)+'</strong>',esc(r.number||'Belum ada')+'<span class="muted">'+esc(r.issueDate||'—')+'</span>',esc(r.reference||'—'),r.official?'<span class="badge b-FINISHED">PDF tercatat</span>':'<span class="badge">'+(r.history.length?'Perlu verifikasi ulang':'Belum diterima')+'</span>',(r.archiveId?btn('Lihat PDF','previewArchive',{id:r.archiveId},'sm')+' ':'')+(can?btn(r.official?'Terima revisi':'Terima PDF resmi','officialImport',{kind:r.kind,part:r.participantId},'sm primary'):'')
 ]));
 if(t.srikandiStatus==='DISAHKAN'&&rs.some(r=>!r.official))h+='<div class="notice">Status disahkan dari arsip lama belum memiliki rincian per SPT/SPPD V6. PDF lama tetap tersedia; cocokkan dan terima per naskah bila diperlukan.</div>';
 return panel('Terima kembali dokumen resmi SRIKANDI',h);
}
function v6OfficialForm(kind,pid){
 const d=S.detail,row=(d.officialDocs||[]).find(r=>r.kind===kind&&r.participantId===pid);if(!row)throw Error('Naskah tidak ditemukan.');
 modal('Terima PDF resmi '+kind,'<div class="notice">'+esc(row.name)+' · '+esc(d.trip.title)+'<br>Unggah PDF asli dari SRIKANDI tanpa konversi. Nomor dan tanggal berikut akan disinkronkan ke dokumentasi perjalanan.</div><form id="officialForm" data-kind="'+esc(kind)+'" data-part="'+esc(pid)+'"><div class="fields">'+field('number','Nomor resmi '+kind,row.number,'text',{required:true})+field('issueDate','Tanggal penerbitan',row.issueDate||(kind==='SPT'?d.trip.issueDate:''),'date',{required:true})+field('reference','Referensi / ID naskah SRIKANDI',row.reference||'','text',{wide:true})+'<div class="field wide"><label>PDF asli dari SRIKANDI (maksimum 5 MiB)</label><input name="file" type="file" accept=".pdf,application/pdf" required></div>'+field('reason','Catatan penerimaan / alasan revisi','','textarea',{wide:true,required:true})+'</div><p><label><input name="ack" type="checkbox" required> Saya telah mencocokkan nomor, tanggal, peserta, dan TTE di SRIKANDI.</label></p><div class="formActions">'+btn('Kembali','officialBack')+'<button class="btn primary">Simpan naskah resmi</button></div></form>');
}

$('showLoginPassword').addEventListener('change',e=>$('loginPassword').type=e.target.checked?'text':'password');
async function init(){
 v71Motion();
 if(typeof google==='undefined'||!google.script?.run){v6ShowLogin('Buka URL deployment Google Apps Script (/exec), bukan file HTML lokal.');return;}
 if(!v6Token){v6ShowLogin('',false);return;}
 try{const r=await call('sessionInfo',{bootstrap:true,delta:true});await v6Enter(r);}catch(e){v6ShowLogin('Masuk kembali untuk melanjutkan.');}
}

// V6.6 — selectable documents, numbered PDF navigation, controlled local ZIP.
function v64PageButtons(page,total,disabled=false){
 const n=Number(total),current=Number(page),list=[];if(n<=11){for(let i=1;i<=n;i++)list.push(i);}
 else{const lo=Math.max(2,current-3),hi=Math.min(n-1,current+3);list.push(1);if(lo>2)list.push('…');for(let i=lo;i<=hi;i++)list.push(i);if(hi<n-1)list.push('…');list.push(n);}
 return list.map(i=>i==='…'?'<span class="muted">…</span>':'<button type="button" class="btn sm" data-act="pdfPage" data-page="'+i+'" aria-label="Halaman '+i+'" '+(i===current?'aria-current="page"':'')+(disabled?' disabled':'')+'>'+i+'</button>').join('');
}
function v64OfficerPicker(){
 const options=[['','Pilih pegawai (opsional)'],...(S.data.master.employees||[]).filter(e=>employeeActive(e)).map(e=>[e.id,e.name+' — '+e.unit+' · '+(e.nip||'NIP belum diisi')])];
 return panel('Ambil identitas dari Master Pegawai','<p class="muted">Pilih pejabat yang benar-benar ditetapkan untuk bidang ini. Nama/NIP/pangkat disalin; kapasitas jabatan tetap harus disesuaikan dengan SK penetapan.</p><div class="fields">'+[['kpa','KPA'],['treasurer','Bendahara'],['kabid','Kepala Bidang'],['team','Ketua Tim']].map(([k,l])=>field('v64pick_'+k,l,'','select',{options})).join('')+'</div>');
}
function v64FillOfficer(form,prefix,id){
 if(!['kpa','treasurer','kabid','team'].includes(prefix)||!id)return;
 const e=(S.data.master.employees||[]).find(x=>x.id===id&&employeeActive(x));if(!e)return;
 for(const [k,v] of [['Name',e.name],['Nip',e.nip],['Rank',e.rank]])if(form.elements[prefix+k])form.elements[prefix+k].value=v||'';
 const titles={kpa:'Kuasa Pengguna Anggaran',treasurer:'Bendahara Pengeluaran Pembantu',kabid:'Kepala Bidang',team:'Ketua Tim'};
 if(form.elements[prefix+'Title']&&!form.elements[prefix+'Title'].value)form.elements[prefix+'Title'].value=titles[prefix];
}
function v64SignerPanel(t,ps){
 const s=S.detail?.signers;if(!s||S.detail.crossUnitGuest)return '';
 const row=x=>[esc(x.label),esc(x.title||'Belum diisi'),esc(x.name||'Belum diisi')+'<span class="muted">NIP '+esc(x.nip||'Belum diisi')+'</span>',x.ready?'<span class="badge b-FINISHED">Lengkap</span>':'<span class="red">Perlu dilengkapi</span>'];
 const main=[s.kpa,s.treasurer,...s.participants];return panel('Identitas penandatangan dokumen pendukung','<div class="notice">Sumber pejabat: '+esc(s.source)+'. Nama/NIP penerima berasal dari data peserta perjalanan. SPT dan SPPD tetap menggunakan empat placeholder SRIKANDI; TTE tidak dibuat aplikasi.</div>'+table(['Peran','Jabatan','Nama / NIP','Cek'],main.map(row))+(role('ADMIN')?'<div class="formActions">'+btn('Atur pejabat bidang','v64OfficerMaster',{},'sm primary')+'</div>':'')+'<p class="muted">Jika identitas KPA/bendahara/penerima belum lengkap, pratinjau tetap dapat diperiksa tetapi arsip pendukung terkait harus menunggu data benar. Tidak mengambil nama pejabat dari bidang lain.</p>');
}
function v64BatchTools(mode,count){
 const title=mode==='gen'?'Buat & unduh pilihan':'Unduh arsip terpilih';
 return '<div class="batch-tools batch-choices">'+btn('Pilih semua','v64Select',{mode,on:1},'sm')+btn('Kosongkan','v64Select',{mode,on:0},'sm')+(mode==='gen'?'<label for="v64BatchFormat">Format</label><select id="v64BatchFormat"><option value="DOCX">Word (.docx)</option><option value="PDF">PDF (.pdf)</option><option value="BOTH">Word (.docx) + PDF</option><option value="XLSX">Excel (Riil)</option></select>':'')+'<span id="v64Count_'+mode+'" aria-live="polite">0 dipilih</span><button type="button" id="v64Start_'+mode+'" class="btn primary sm" data-act="v64BatchStart" data-mode="'+mode+'" disabled>'+title+'</button></div>';
}
function v64EligiblePaid(p){return ['actualDaily','actualFuel','actualToll','actualOther','actualHotel'].every(k=>p[k]!==''&&p[k]!==undefined&&p[k]!==null)&&n(p.paid)>0;}
function v64GeneratePanel(t,ps){
 const ck=(kind,p,label,enabled=true)=>'<label><input type="checkbox" data-v64-gen="'+esc(kind)+'" data-part="'+esc(p?.id||'')+'" data-label="'+esc(label+(p?' · '+p.name:''))+'" '+(!enabled?'disabled data-unavailable="1"':'')+'> '+esc(label)+'</label>';
 const sign=S.detail?.signers,financeReady=!sign||sign.kpa.ready&&sign.treasurer.ready;
 const group=[['SPT','SPT'],['NOMINATIF','Nominatif'],['LAPORAN','Laporan hasil'],['PENERIMAAN_ROMBONGAN','Penerimaan rombongan'],['CHECKLIST','Checklist SPJ']].map(([k,l])=>ck(k,null,l,k==='NOMINATIF'?(!sign||sign.kpa.ready):k==='PENERIMAAN_ROMBONGAN'?ps.some(v64EligiblePaid)&&(!sign||sign.treasurer.ready)&&ps.filter(v64EligiblePaid).every(p=>p.name&&p.nip):k==='LAPORAN'?!!ps.find(p=>p.employeeId===t.leadEmployeeId&&p.name&&p.nip):true));
 const per=ps.map(p=>[participantName(p),...([['SPPD','SPPD'],['RINCIAN','Rincian biaya'],['RIIL','Pengeluaran riil'],['PENERIMAAN_RIIL','Penerimaan riil'],['LAPORAN_INDIVIDU','Laporan individu']].map(([k,l])=>ck(k,p,l,k==='SPPD'?true:k==='LAPORAN_INDIVIDU'?!!(p.name&&p.nip):financeReady&&!!(p.name&&p.nip)&&(k!=='PENERIMAAN_RIIL'||v64EligiblePaid(p)))))]);
 return panel('Checklist dokumen untuk unduh sekaligus','<p class="muted">Centang dokumen rombongan dan/atau per peserta, pilih format Word (.docx), PDF atau Excel; unduh langsung per file atau dalam ZIP. Kotak yang nonaktif berarti identitas terkait belum lengkap atau realisasi/pembayaran belum tercatat. SPT/SPPD tetap dapat dibuat.</p>'+v64BatchTools('gen',ps.length)+'<div class="batch-choices"><div class="batch-tools">'+group.join('')+'</div><div class="batch-scroll">'+table(['Peserta','SPPD','Rincian','Riil','Penerimaan','Laporan'],per)+'</div></div>');
}
function v64Boxes(mode){return Array.from(document.querySelectorAll(mode==='gen'?'[data-v64-gen]':'[data-v64-archive]'));}
function v64BatchCounts(){
 for(const mode of ['gen','archive']){
  const format=$('v64BatchFormat')?.value||'DOCX',boxes=v64Boxes(mode);
  if(mode==='gen')for(const box of boxes){const blocked=box.dataset.unavailable==='1'||(format==='XLSX'&&!v5RiilClient(box.dataset.v64Gen));box.disabled=blocked;if(blocked)box.checked=false;}
  const selected=boxes.filter(x=>x.checked&&!x.disabled).length,count=selected*(mode==='gen'&&format==='BOTH'?2:1),el=$('v64Count_'+mode),button=$('v64Start_'+mode);
  if(el)el.textContent=count+' file dipilih'+(count>100?' — maksimal 100 per proses':'');if(button)button.disabled=!count||count>100;
 }
}
function v64SelectBatch(mode,on){if(!['gen','archive'].includes(mode))return;for(const box of v64Boxes(mode))if(!box.disabled)box.checked=on;v64BatchCounts();}
let v64BatchJob=null;
function v64ClearJob(){if(v64BatchJob){v64BatchJob.stop=true;v64BatchJob.entries=[];v64BatchJob=null;}}
function v64BatchActive(job){return v64BatchJob===job&&job.epoch===v6Epoch&&!!$('v64BatchProgress');}
function v64BatchPaint(job){
 if(!v64BatchActive(job))return;const done=job.finished,total=job.tasks.length;
 $('v64BatchProgress').value=done;$('v64BatchProgress').max=total;
 $('v64BatchStatus').textContent=done+' / '+total+' diproses · '+job.entries.length+' siap unduh · '+job.failures.length+' gagal'+(job.running?(job.stop?' · Berhenti setelah file berjalan':' · '+(job.current||'Menyiapkan')):' · Selesai');
 $('v64BatchErrors').innerHTML=job.failures.length?'<strong>File belum berhasil:</strong><ul>'+job.failures.map(x=>'<li>'+esc(x)+'</li>').join('')+'</ul>':'';
 $('v64BatchDownload').disabled=job.running||!job.entries.length;$('v64BatchDownload').textContent=job.entries.length===1?'Unduh '+v66Extension(job.entries[0].name).toUpperCase()+' langsung':'Unduh ZIP ('+job.entries.length+' file)';
 const individual=$('v66DetailFiles');if(individual)individual.innerHTML=job.running?'':v66FileButtons(job.entries,'detail');
 $('v64BatchStop').disabled=!job.running||job.stop;$('v64BatchBack').disabled=job.running;
 if(!job.running)$('v64BatchHint').textContent=(job.tasks.length-done?'Sisa '+(job.tasks.length-done)+' belum diproses. Pilih ulang setelah kembali. ':'')+'File baru yang berhasil sudah diarsipkan. Unduh tiap file langsung atau semua dalam ZIP; file gagal tidak disertakan.';
}
async function v64StartBatch(mode){
 if(v64BatchJob?.running)throw Error('Proses unduh masih berjalan.');
 const d=S.detail;if(!d||!['gen','archive'].includes(mode))throw Error('Buka detail perjalanan.');
 if(mode==='gen'&&(!canIssue(d.trip)||d.crossUnitGuest))throw Error('Hak penerbitan tidak tersedia.');
 const format=$('v64BatchFormat')?.value||'DOCX',formats=format==='BOTH'?['DOCX','PDF']:[format],selected=v64Boxes(mode).filter(x=>x.checked&&!x.disabled);
 const tasks=mode==='gen'?selected.flatMap(x=>formats.map(fmt=>({label:x.dataset.label+' · '+fmt,kind:x.dataset.v64Gen,participantId:x.dataset.part,format:fmt}))):selected.map(x=>{const f=d.files.find(f=>f.id===x.dataset.v64Archive);return f?{label:f.name,fileId:f.id}:null;}).filter(Boolean);
 if(!tasks.length||tasks.length>100)throw Error('Pilih 1–100 file per proses.');
 if(!await confirmBox('Unduh '+tasks.length+' file terpilih? '+(mode==='gen'?'Dokumen dibuat ulang dan diarsipkan sesuai revisi saat ini.':'Hanya arsip terpilih yang diunduh.'),{accept:'Mulai proses'}))return;
 if(!S.detail||S.detail.trip.id!==d.trip.id)return;
 v64ClearJob();const job={tripId:d.trip.id,revision:d.trip.revision,epoch:v6Epoch,tasks:tasks.slice(),mode,entries:[],failures:[],finished:0,bytes:0,running:true,stop:false,current:''};v64BatchJob=job;
 modal('Unduh dokumen terpilih','<div class="panel"><h3 id="v64BatchStatus" aria-live="polite">Menyiapkan…</h3><progress id="v64BatchProgress" class="batch-progress" max="'+tasks.length+'" value="0"></progress><p id="v64BatchHint" class="muted">Proses berjalan per file supaya aman dari batas waktu Apps Script. Jangan tutup tab.</p><div id="v64BatchErrors" class="notice"></div><div id="v66DetailFiles"></div><div class="formActions"><button id="v64BatchStop" class="btn" data-act="v64BatchStop">Berhenti</button><button id="v64BatchBack" class="btn" data-act="v64BatchBack" disabled>Kembali ke dokumen</button><button id="v64BatchDownload" class="btn primary" data-act="v64BatchZip" disabled>Unduh ZIP</button></div></div>');
 v64BatchPaint(job);
 const add=(task,data)=>{
  if(!data?.base64||!data.name)throw Error('Data file kosong.');
  const bytes=bytesFromBase64(data.base64);if(!bytes.length)throw Error('File kosong.');
  if(mode==='gen')v66CheckFile(data,bytes,task.format);job.entries.push({name:data.name,bytes,mime:data.mime||v66Mime(data.name),label:task.label});job.bytes+=bytes.length;
 };
 try{
  for(let i=0;i<tasks.length;){
   if(!v64BatchActive(job)||job.stop)break;
   // Hard cap 40 MiB before next request (up to one 5 MiB file over the cap).
   if(job.bytes>=40*1024*1024){job.stop=true;break;}
   const task=tasks[i];job.current=task.label;v64BatchPaint(job);
   if(mode==='gen'){
    try{const r=await call('generate',{id:job.tripId,revision:job.revision,kind:task.kind,participantId:task.participantId,format:task.format,immediate:true});if(!v64BatchActive(job))return;add(task,r.download);}
    catch(e){if(!v64BatchActive(job))return;job.failures.push(task.label+' — '+e.message);if(/Data telah diperbarui|SESI_LOGIN/.test(e.message))job.stop=true;}
    i++;job.finished++;v64BatchPaint(job);continue;
   }
   // Archive requests are bounded by server to 4 files and 8 MiB per response.
   const group=tasks.slice(i,i+Math.min(4,Math.max(1,Math.floor((40*1024*1024-job.bytes)/(5*1024*1024)))));
   try{
    const r=await call('downloadBatch',{id:job.tripId,fileIds:group.map(x=>x.fileId)});if(!v64BatchActive(job))return;
    // Defer overflow to next iteration, maintaining order; server may supply noncontiguous successes.
    const byId=new Map((r.files||[]).map(x=>[x.id,x])),pending=[];
    for(const q of group){const data=byId.get(q.fileId);if(data?.deferred){pending.push(q);continue;}
     try{if(data?.error)throw Error(data.error);add(q,data);}catch(e){job.failures.push(q.label+' — '+e.message);}job.finished++;
    }
    if(pending.length===group.length){for(const q of pending){job.failures.push(q.label+' — Batas respons arsip. Unduh satu per satu.');job.finished++;}pending.length=0;}
    tasks.splice(i,group.length,...pending);
   }catch(e){if(!v64BatchActive(job))return;for(const q of group){job.failures.push(q.label+' — '+e.message);job.finished++;}tasks.splice(i,group.length);}
   v64BatchPaint(job);
  }
 }finally{if(v64BatchActive(job)){job.running=false;job.current='';v64BatchPaint(job);}}
}
function v64ZipBlob(entries,office=false){
 // Standard uncompressed PKZIP (PDF/DOCX/XLSX are already compressed). Unicode filenames.
 const central=[],local=[],names=new Set(),enc=new TextEncoder(),table=new Uint32Array(256);
 for(let n=0;n<256;n++){let c=n;for(let k=0;k<8;k++)c=c&1?0xedb88320^(c>>>1):c>>>1;table[n]=c>>>0;}
 const crc32=bytes=>{let c=0xffffffff;for(const b of bytes)c=table[(c^b)&255]^(c>>>8);return(c^0xffffffff)>>>0;};
 const block=(length)=>{const a=new Uint8Array(length),v=new DataView(a.buffer);return{a,u16:(o,n)=>v.setUint16(o,n,true),u32:(o,n)=>v.setUint32(o,n,true)};};
 let offset=0,centSize=0;
 for(const e of entries){
  let name=String(e.name||'dokumen').replace(/[\\/:*?"<>|\x00-\x1f]/g,'_').replace(/^\.+/,'_').slice(0,180)||'dokumen';
  if(office){name=String(e.name);if(!['[Content_Types].xml','_rels/.rels','word/document.xml'].includes(name)||names.has(name.toLowerCase()))throw Error('Bagian DOCX tidak valid.');}
  const dot=name.lastIndexOf('.'),stem=dot>0?name.slice(0,dot):name,ext=dot>0?name.slice(dot):'';let seq=2;while(names.has(name.toLowerCase()))name=stem+'_'+seq+++ext;names.add(name.toLowerCase());
  const n=enc.encode(name),b=e.bytes,crc=crc32(b),h=block(30),c=block(46);
  h.u32(0,0x04034b50);h.u16(4,20);h.u16(6,0x0800);h.u16(12,33);h.u32(14,crc);h.u32(18,b.length);h.u32(22,b.length);h.u16(26,n.length);
  c.u32(0,0x02014b50);c.u16(4,20);c.u16(6,20);c.u16(8,0x0800);c.u16(14,33);c.u32(16,crc);c.u32(20,b.length);c.u32(24,b.length);c.u16(28,n.length);c.u32(42,offset);
  local.push(h.a,n,b);central.push(c.a,n);offset+=30+n.length+b.length;centSize+=46+n.length;
 }
 const end=block(22);end.u32(0,0x06054b50);end.u16(8,entries.length);end.u16(10,entries.length);end.u32(12,centSize);end.u32(16,offset);
 return new Blob([...local,...central,end.a],{type:'application/zip'});
}
function v64DownloadZip(){
 const job=v64BatchJob;if(!job||job.running||!job.entries.length||job.epoch!==v6Epoch)return;
 if(job.entries.length===1){v66DownloadOne('detail',0);return;}v66SaveBlob(v64ZipBlob(job.entries),'ESPPD_'+job.mode+'_'+job.entries.length+'_file_'+new Date().toISOString().slice(0,10)+'.zip');
}

// V6.6 — unit profile assistance. Copying is explicit and does not change the original profile.
function v65ProfileReady(p){
 const ready=v=>!!String(v??'').trim()&&!/^[-.\s]+$/.test(String(v))&&!/^\[.*belum.*\]$/i.test(String(v))&&!/^\$\{|^@@|^\{\{/.test(String(v));
 return ['kpaTitle','kpaName','kpaNip','treasurerTitle','treasurerName','treasurerNip'].every(k=>ready(p?.[k]));
}
function v65ProfileCoverage(){
 const profiles=S.data.master.unitProfiles||[],units=new Map();
 [...(S.data.master.activities||[]),...(S.data.trips||[])].forEach(x=>{if(unitKey(x.unit))units.set(unitKey(x.unit),x.unit);});
 const rows=[...units.values()].sort((a,b)=>a.localeCompare(b,'id')).map(unit=>{
  const p=profiles.find(x=>sameUnit(x.unit,unit)),global=!p&&sameUnit(unit,S.data.config.defaultUnit);
  const ready=v65ProfileReady(p||(global?S.data.config:null));
  return[esc(unit),p?'Profil bidang':global?'Pengaturan unit default':'Belum ada profil',ready?'<span class="badge b-FINISHED">Lengkap</span>':'<span class="v65-pending">Perlu dilengkapi</span>',btn(p?'Edit profil':'Buat profil','v65ProfileUnit',{unit},'sm')];
 });
 return panel('Cakupan profil pejabat penanggung jawab','<div class="notice">Profil berlaku untuk unit kegiatan/perjalanan yang tercatat. Jika beberapa bidang memakai pejabat yang sama, buat profil bidang dan salin identitas yang sah dari profil sumber. Tidak memakai pejabat bidang lain secara otomatis.</div>'+table(['Unit penanggung jawab','Sumber','KPA & bendahara','Aksi'],rows));
}
function v65ProfileCopy(id,presetUnit,old){
 const sources=(S.data.master.unitProfiles||[]).filter(p=>p.id!==id);
 return panel('Gunakan profil pejabat yang sudah ada','<div class="notice v65-profile-note">'+(presetUnit?'Unit tujuan: <strong>'+esc(presetUnit)+'</strong>. ':'')+'Pilih profil sumber, lalu konfirmasi bahwa pejabat tersebut berwenang di unit tujuan. Hanya menyalin identitas ke formulir; sumber tidak berubah.</div>'+field('v65profileSource','Salin dari profil','','select',{options:[['','Pilih profil sumber'],...sources.map(p=>[p.id,p.unit+(v65ProfileReady(p)?' · lengkap':' · belum lengkap')]),...(!sources.length||S.data.config?[['__CONFIG__','Pengaturan umum · '+(S.data.config.defaultUnit||'unit default')]]:[])]}));
}
async function v65ApplyProfile(form,source){
 if(!source||!role('ADMIN'))return;
 const p=source==='__CONFIG__'?S.data.config:(S.data.master.unitProfiles||[]).find(x=>x.id===source);
 if(!p)throw Error('Profil sumber tidak ditemukan.');
 const unit=String(form.elements.unit.value||'').trim();if(!unit)throw Error('Isi unit tujuan terlebih dahulu.');
 if(!await confirmBox('Salin identitas dari '+(p.unit||p.defaultUnit||'Pengaturan umum')+' ke '+unit+'? Pastikan pejabat berwenang pada unit tujuan berdasarkan penetapan. Periksa dan simpan formulir.',{accept:'Ya, salin identitas'})){form.elements.v65profileSource.value='';return;}
 for(const [key] of M.unitProfiles[1])if(key!=='unit'&&form.elements[key])form.elements[key].value=p[key]||'';
}
async function v65OpenProfile(unit){
 if(!role('ADMIN')||!unitKey(unit)){toast('Hubungi administrator untuk melengkapi profil unit.',true);return;}
 closeModal();S.master='unitProfiles';
 const old=(S.data.master.unitProfiles||[]).find(x=>sameUnit(x.unit,unit));
 masterForm(old?.id||'',unit);
}
async function v65HandleError(e){
 if(e.officerUnit&&role('ADMIN')){
  const yes=await showNotice(e.message+'\n\nBuka profil unit '+e.officerUnit+'? Anda dapat menyalin profil pejabat yang sudah ada.',{kind:'error',accept:'Lengkapi profil pejabat',cancel:'Nanti'});
  if(yes)await v65OpenProfile(e.officerUnit);
 }else toast(e.message||String(e),true);
}

// One selection per list/filter; retain checked rows over pagination.
const v65Register={context:'',items:new Map(),selected:new Set(),format:'PDF',kind:''};
function v65RegisterReset(){v65Register.context='';v65Register.items.clear();v65Register.selected.clear();v65Register.format='PDF';}
function v65BeginRegister(kind){
 const context=JSON.stringify([S.data?.year,S.page,kind,S.unit,S.status,S.query]);
 if(v65Register.context!==context){v65RegisterReset();v65Register.context=context;}
 v65Register.kind=kind;v65Register.items.clear();
}
const V65_KIND_LABEL={SPT:'Surat Tugas',SPPD:'SPPD',RIIL:'Pengeluaran riil',PENERIMAAN_RIIL:'Penerimaan riil',PENERIMAAN_ROMBONGAN:'Penerimaan rombongan'};
function v65RegisterCheck(t,p,kind,eligible){
 const key=JSON.stringify([kind,t.id,p?.id||'',String(t.revision)]),enabled=!!eligible&&['APPROVED','SPJ','FINISHED'].includes(t.status);
 const doc={key,id:t.id,revision:t.revision,kind,participantId:p?.id||'',label:V65_KIND_LABEL[kind]+' · '+(p?.name||t.title||t.destination),person:p?.name||t.title||'',destination:t.venue||t.destination||'',unit:t.unit,status:t.status,date:dateRange(t),number:(kind==='SPPD'?p?.sppdNo:t.stNo)||'Belum bernomor',enabled};
 v65Register.items.set(key,doc);
 return '<input type="checkbox" class="v65-check" data-v65-check="'+esc(key)+'" aria-label="'+esc('Pilih '+doc.label)+'" '+(enabled?'':'disabled title="Dokumen belum tersedia" ')+(enabled&&v65Register.selected.has(key)?'checked':'')+'>';
}
function v65Selected(){return [...v65Register.items.values()].filter(q=>q.enabled&&v65Register.selected.has(q.key));}
function v65RegisterCount(){return v65Selected().length;}
function v65RegisterTable(headers,rows){
 for(const key of v65Register.selected)if(!v65Register.items.get(key)?.enabled)v65Register.selected.delete(key);
 const count=v65RegisterCount(),files=count*(v65Register.format==='BOTH'?2:1),disabled=!count?' disabled':'';
 const workbook=['RIIL','PENERIMAAN_RIIL'].includes(v65Register.kind);
 return '<div class="v65-tools"><strong>Checklist dokumen</strong>'+btn('Pilih halaman ini','v65RegPick',{on:'page'},'sm')+btn('Pilih semua hasil filter','v65RegPick',{on:'all'},'sm')+btn('Kosongkan','v65RegPick',{on:'none'},'sm')+'<span id="v65RegCount" class="v65-count" aria-live="polite">'+count+' dokumen · '+files+' file</span><label for="v65RegFormat">Format unduh</label>'+selectHtml('v65RegFormat',[['PDF','PDF (.pdf)'],['DOCX','Word (.docx)'],['BOTH','Word (.docx) + PDF'],...(workbook?[['XLSX','Excel (.xlsx)']]:[])],v65Register.format)+'<button class="btn sm primary" type="button" id="v65RegDownload" data-act="v65RegRun" data-mode="download"'+(!count||files>100?' disabled':'')+'>'+(files===1?'Unduh file':'Unduh ZIP')+'</button><button class="btn sm" type="button" id="v66RegWord" data-act="v66RegWord"'+(!count||count>100?' disabled':'')+'>Unduh Word (.docx)</button><button class="btn sm primary" type="button" id="v65RegPrint" data-act="v65RegRun" data-mode="print"'+(!count||count>30?' disabled':'')+'>Cetak dokumen terpilih</button><button class="btn sm" type="button" id="v65RegList" data-act="v65RegList"'+disabled+'>Cetak daftar checklist</button><button class="btn sm" type="button" id="v66ListWord" data-act="v66ListWord"'+(!count||count>100?' disabled':'')+'>Daftar checklist (.docx)</button></div><small class="muted">Pilihan tetap saat berpindah halaman pada filter yang sama. Cetak dokumen: maksimal 30 dokumen/40 halaman; unduh: maksimal 100 file. Satu file diunduh langsung; beberapa dapat diunduh sebagai ZIP atau satu per satu.</small>'+paginatedTable(headers,rows);
}
function v65ChangeCheck(el){const q=v65Register.items.get(el.dataset.v65Check);if(!q?.enabled){el.checked=false;return;}if(el.checked)v65Register.selected.add(q.key);else v65Register.selected.delete(q.key);v65RegCounts();}
function v65RegCounts(){
 const fmt=$('v65RegFormat')?.value;if(['PDF','DOCX','BOTH','XLSX'].includes(fmt))v65Register.format=fmt;
 const count=v65RegisterCount(),files=count*(v65Register.format==='BOTH'?2:1);
 if($('v65RegCount'))$('v65RegCount').textContent=count+' dokumen · '+files+' file';
 if($('v65RegDownload')){$('v65RegDownload').disabled=!count||files>100;$('v65RegDownload').textContent=files===1?'Unduh file':'Unduh ZIP';}
 if($('v66RegWord'))$('v66RegWord').disabled=!count||count>100;
 if($('v66ListWord'))$('v66ListWord').disabled=!count||count>100;
 if($('v65RegPrint'))$('v65RegPrint').disabled=!count||count>30;
 if($('v65RegList'))$('v65RegList').disabled=!count;
}
function v65Pick(on){
 if(on==='none')v65Register.selected.clear();
 else if(on==='all')for(const q of v65Register.items.values()){if(q.enabled)v65Register.selected.add(q.key);}
 else if(on==='page')for(const el of document.querySelectorAll('[data-v65-check]')){if(!el.disabled&&v65Register.items.get(el.dataset.v65Check)?.enabled)v65Register.selected.add(el.dataset.v65Check);}
 for(const el of document.querySelectorAll('[data-v65-check]'))el.checked=!el.disabled&&v65Register.selected.has(el.dataset.v65Check);
 v65RegCounts();
}
function v65PrintList(){
 const qs=v65Selected();if(!qs.length)return;
 const w=window.open('','_blank');if(!w){toast('Izinkan pop-up untuk mencetak daftar checklist.',true);return;}
 const d=w.document;d.title='Checklist dokumen '+V65_KIND_LABEL[v65Register.kind];d.head.innerHTML='<meta charset="utf-8"><style>@page{size:A4 landscape;margin:12mm}body{font:12px Arial;color:#172633}h1{font-size:18px}table{width:100%;border-collapse:collapse}th,td{border:1px solid #777;padding:6px;text-align:left}thead{display:table-header-group}tr{break-inside:avoid}small{color:#333}@media print{button{display:none}}</style>';
 d.body.innerHTML='<h1>CHECKLIST DOKUMEN — '+esc(V65_KIND_LABEL[v65Register.kind])+'</h1><p>'+esc(S.data.config.agency||'')+' · TA '+esc(S.data.year)+' · '+qs.length+' dokumen dipilih</p><small>Daftar pilihan cetak/unduh, bukan bukti pengesahan atau kelengkapan SPJ. Kolom cek akhir dapat ditandai setelah pemeriksaan berkas.</small><table><thead><tr><th>No.</th><th>Dipilih</th><th>Nomor</th><th>Peserta / Kegiatan</th><th>Tujuan</th><th>Unit</th><th>Tanggal</th><th>Status</th><th>Cek akhir</th></tr></thead><tbody>'+qs.map((q,i)=>'<tr><td>'+(i+1)+'</td><td>☑</td><td>'+esc(q.number)+'</td><td>'+esc(q.person)+'</td><td>'+esc(q.destination)+'</td><td>'+esc(q.unit)+'</td><td>'+esc(q.date)+'</td><td>'+esc(statusLabel[q.status]||q.status)+'</td><td>☐</td></tr>').join('')+'</tbody></table><p>Catatan pemeriksaan: ................................................................................</p>';
 w.focus();w.print();
}
let v65Job=null;
function v65ClearJob(){if(v65Job){v65Job.stop=true;v65Job.entries=[];v65Job=null;}}
function v65ActiveJob(j){return v65Job===j&&j.epoch===v6Epoch&&!!$('v65Progress');}
function v65PaintJob(){
 const j=v65Job;if(!j||!v65ActiveJob(j))return;
 $('v65Progress').max=j.tasks.length;$('v65Progress').value=j.finished;
 $('v65JobStatus').textContent=j.finished+' / '+j.tasks.length+' diproses · '+j.entries.length+' berhasil · '+j.errors.length+' gagal'+(j.running?' · '+(j.stop?'Menghentikan…':j.current||'Menyiapkan…'):' · Selesai');
 $('v65JobErrors').innerHTML=(j.errors.length?'<strong>Tidak berhasil:</strong><ul>'+j.errors.map(e=>'<li>'+esc(e)+'</li>').join('')+'</ul>':'')+(j.warnings.length?'<strong>Perlu diperiksa:</strong><ul>'+j.warnings.map(e=>'<li>'+esc(e)+'</li>').join('')+'</ul>':'')+(!j.running&&role('ADMIN')?[...j.officerUnits].map(unit=>btn('Lengkapi profil '+unit,'v65ProfileUnit',{unit},'sm primary')).join(' '):'');
 $('v65JobStop').disabled=!j.running||j.stop;
 const zip=$('v65JobZip'),print=$('v65JobPrint');
 zip.hidden=j.mode!=='download';zip.disabled=j.running||!j.entries.length;zip.textContent=j.entries.length===1?'Unduh '+v66Extension(j.entries[0].name).toUpperCase()+' langsung':'Unduh ZIP ('+j.entries.length+' file)';
 const individual=$('v66RegFiles');if(individual)individual.innerHTML=!j.running&&j.mode==='download'?v66FileButtons(j.entries,'register'):'';
 print.hidden=j.mode!=='print';print.disabled=j.running||!j.entries.length;print.textContent='Cetak '+j.entries.length+' dokumen berhasil';
 $('v65JobHint').textContent=j.running?'Diproses bertahap agar tidak melampaui batas waktu. Jangan tutup tab.':(j.tasks.length-j.finished?'Sisa '+(j.tasks.length-j.finished)+' belum diproses. ':'')+(j.mode==='print'?'Pratinjau tidak mengarsipkan keluaran baru. SPT/SPPD dengan placeholder SRIKANDI dan dokumen dengan identitas kurang lengkap ditandai DRAF pada cetakan gabungan.':'File yang berhasil dibuat telah diarsipkan. Unduh satu per satu tanpa ZIP, atau semua file dalam satu ZIP; kegagalan tetap terlihat.');
}
async function v65StartRegister(mode){
 if(v65Job?.running||v64BatchJob?.running)throw Error('Proses lain masih berjalan.');
 if(!['print','download'].includes(mode))throw Error('Pilihan proses tidak valid.');
 const selected=v65Selected().map(q=>({...q})),format=v65Register.format,formats=mode==='print'?['PDF']:format==='BOTH'?['DOCX','PDF']:[format];
 const tasks=selected.flatMap(q=>formats.map(format=>({...q,format})));
 if(!tasks.length||tasks.length>(mode==='print'?30:100))throw Error('Kurangi jumlah dokumen yang dipilih.');
 if(!await confirmBox((mode==='print'?'Siapkan PDF untuk mencetak ':'Buat / ambil arsip untuk mengunduh ')+tasks.length+' file? '+(mode==='print'?'SPT/SPPD atau identitas tidak lengkap diberi penanda DRAF pada cetakan.':'Hasil baru diarsipkan; akses tetap mengikuti role.'),{accept:'Lanjutkan'}))return;
 v65ClearJob();const j={epoch:v6Epoch,mode,tasks,finished:0,entries:[],errors:[],warnings:[],officerUnits:new Set(),bytes:0,running:true,stop:false,current:''};v65Job=j;
 modal(mode==='print'?'Cetak dokumen terpilih':'Unduh dokumen terpilih','<div class="panel"><h3 id="v65JobStatus" aria-live="polite">Menyiapkan…</h3><progress id="v65Progress" class="batch-progress" max="'+tasks.length+'" value="0"></progress><p id="v65JobHint"></p><div id="v65JobErrors" class="notice"></div><div id="v66RegFiles"></div><div class="formActions"><button id="v65JobStop" class="btn" data-act="v65RegStop">Berhenti</button><button id="v65JobZip" class="btn primary" data-act="v65RegZip" disabled>Unduh ZIP</button><button id="v65JobPrint" class="btn primary" data-act="v65RegPrint" disabled>Cetak</button></div></div>');
 v65PaintJob();
 try{
  for(const q of tasks){
   if(!v65ActiveJob(j)||j.stop)break;
   if(j.bytes>=40*1024*1024){j.stop=true;break;}
   j.current=q.label+' · '+q.format;v65PaintJob();
   try{
    const r=await call('registerDocument',{id:q.id,revision:q.revision,kind:q.kind,participantId:q.participantId,mode,format:q.format});
    if(!v65ActiveJob(j))return;
    const data=r?.data;if(!data?.base64||!data.name)throw Error('File kosong.');
    const bytes=bytesFromBase64(data.base64);if(!bytes.length)throw Error('File kosong.');
    v66CheckFile(data,bytes,q.format);
    j.entries.push({name:data.name,bytes,mime:data.mime||v66Mime(data.name),draft:!!r.draft,label:q.label,source:r.source});j.bytes+=bytes.length;
    if(data.signerWarnings?.length){j.warnings.push(q.label+' — '+data.signerWarnings.join('; ')+' · DRAF');if(data.signerWarnings.some(x=>/KPA bidang|Bendahara bidang/.test(x)))j.officerUnits.add(q.unit);}
   }catch(e){if(!v65ActiveJob(j))return;j.errors.push(q.label+' · '+q.format+' — '+e.message);if(/Identitas penandatangan belum lengkap/.test(e.message))j.officerUnits.add(q.unit);if(/SESI_LOGIN|Sesi telah berubah/.test(e.message))j.stop=true;}
   j.finished++;v65PaintJob();
  }
 }finally{if(v65ActiveJob(j)){j.running=false;j.current='';v65PaintJob();}}
}
function v65RegisterZip(){
 const j=v65Job;if(!j||j.running||j.mode!=='download'||!v65ActiveJob(j)||!j.entries.length)return;
 if(j.entries.length===1){v66DownloadOne('register',0);return;}v66SaveBlob(v64ZipBlob(j.entries),'ESPPD_'+v65Register.kind+'_'+j.entries.length+'_file.zip');
}
async function v65PrintDocuments(){
 const j=v65Job;if(!j||j.running||j.printing||j.mode!=='print'||!v65ActiveJob(j)||!j.entries.length)return;
 const w=window.open('','_blank');if(!w){toast('Browser memblokir pop-up cetak. Izinkan pop-up lalu coba lagi.',true);return;}
 j.printing=true;$('v65JobPrint').disabled=true;
 try{
  const d=w.document;d.title='Cetak dokumen E-SPPD';
  const style=d.createElement('style');style.textContent='@page{size:A4;margin:0}body{margin:0;background:#ddd;font:14px Arial}.sheet{position:relative;break-after:page;page-break-after:always;width:210mm;height:297mm;background:white;display:flex;align-items:center;justify-content:center;overflow:hidden}.sheet:last-child{break-after:auto;page-break-after:auto}.sheet img{width:100%;height:100%;object-fit:contain}.draft{position:absolute;top:46%;left:8%;right:8%;text-align:center;transform:rotate(-30deg);font-size:42px;font-weight:bold;color:rgba(120,0,0,.36);pointer-events:none}@media screen{.sheet{margin:10px auto;box-shadow:0 1px 12px #888}}@media print{body{background:white}.sheet{margin:0}}';d.head.appendChild(style);
  d.body.textContent='Menyiapkan PDF terpilih…';
  const lib=await v63EnsurePdfEngine(),sheets=[];let total=0;
  for(const entry of j.entries){
   if(w.closed||!v65ActiveJob(j))throw Error('Proses cetak ditutup.');
   const loading=lib.getDocument({data:entry.bytes.slice(),useSystemFonts:true,useWorkerFetch:false,useWasm:false,isEvalSupported:false,enableXfa:false});
   try{
    const pdf=await loading.promise;total+=pdf.numPages;if(total>40)throw Error('Melebihi 40 halaman. Pilih kelompok dokumen lebih kecil.');
    for(let i=1;i<=pdf.numPages;i++){
     if(w.closed||!v65ActiveJob(j))throw Error('Proses cetak ditutup.');
     const page=await pdf.getPage(i),unscaled=page.getViewport({scale:1}),scale=Math.min(2,Math.sqrt(5000000/Math.max(1,unscaled.width*unscaled.height))),vp=page.getViewport({scale}),canvas=document.createElement('canvas');
     canvas.width=Math.ceil(vp.width);canvas.height=Math.ceil(vp.height);
     try{
      await page.render({canvas,canvasContext:canvas.getContext('2d',{alpha:false}),viewport:vp,background:'#ffffff'}).promise;
      const wrap=d.createElement('div');wrap.className='sheet';const img=d.createElement('img');img.src=canvas.toDataURL('image/png');img.alt=entry.label+' halaman '+i;wrap.appendChild(img);
      if(entry.draft){const mark=d.createElement('div');mark.className='draft';mark.textContent='DRAF — BELUM DISAHKAN';wrap.appendChild(mark);}
      sheets.push(wrap);
     }finally{canvas.width=0;canvas.height=0;}
    }
   }finally{await loading.destroy().catch(()=>{});}
  }
  if(!v65ActiveJob(j)||w.closed)throw Error('Proses cetak ditutup.');
  d.body.replaceChildren(...sheets);await Promise.all(Array.from(d.querySelectorAll('img')).map(img=>img.decode?img.decode():Promise.resolve()));
  w.focus();w.print();
 }catch(e){if(!w.closed)w.close();toast('Cetak gabungan gagal: '+e.message+'. Coba kelompok yang lebih kecil atau unduh PDF asli.',true);}
 finally{j.printing=false;if(v65ActiveJob(j))$('v65JobPrint').disabled=false;}
}

// V6.6: clear Word labels, direct download from prepared bytes, no re-generation.
function v66Extension(name){return String(name||'').split('.').pop().toLowerCase();}
function v66Mime(name){return {docx:'application/vnd.openxmlformats-officedocument.wordprocessingml.document',pdf:'application/pdf',xlsx:'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',png:'image/png',jpg:'image/jpeg',jpeg:'image/jpeg'}[v66Extension(name)]||'application/octet-stream';}
function v66CheckFile(data,bytes,format){
 const ext=String(format).toLowerCase(),mime=v66Mime('file.'+ext);
 if(!['docx','pdf','xlsx'].includes(ext)||v66Extension(data.name)!==ext||data.mime&&data.mime!==mime)throw Error('Format file hasil tidak sesuai: '+format+'.');
 if(ext==='pdf'){if(String.fromCharCode(...bytes.subarray(0,5))!=='%PDF-')throw Error('PDF tidak valid.');}
 else if(bytes.length<4||bytes[0]!==80||bytes[1]!==75||bytes[2]!==3||bytes[3]!==4)throw Error('Berkas Office tidak valid.');
}
function v66SaveBlob(blob,name){const url=URL.createObjectURL(blob),a=document.createElement('a');a.href=url;a.download=name;document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),30000);}
function v66FileButtons(entries,type){
 if(!entries.length)return '';
 return '<div class="tablewrap"><table><thead><tr><th>File siap unduh</th><th>Format</th><th>Unduh langsung</th></tr></thead><tbody>'+entries.map((e,i)=>'<tr><td>'+esc(e.name)+'</td><td>'+esc(v66Extension(e.name).toUpperCase())+'</td><td>'+btn('Unduh '+v66Extension(e.name).toUpperCase(),'v66One',{job:type,index:i},'sm')+'</td></tr>').join('')+'</tbody></table></div>';
}
function v66DownloadOne(type,index){
 const j=type==='register'?v65Job:type==='detail'?v64BatchJob:null;
 if(!j||j.running||j.epoch!==v6Epoch||j.mode==='print'||!(type==='register'?v65ActiveJob(j):v64BatchActive(j))||!Number.isInteger(index)||index<0||index>=j.entries.length)return;
 const e=j.entries[index];v66SaveBlob(new Blob([e.bytes],{type:e.mime||v66Mime(e.name)}),e.name);
}
// Editable checklist sheet, a real minimal Office Open XML document built from visible selected rows only.
function v66ListDocxBlob(rows,agency,year,kind){
 if(!rows.length||rows.length>100)throw Error('Pilih 1–100 dokumen untuk daftar checklist Word.');
 const x=v=>String(v??'').replace(/[\x00-\x08\x0b\x0c\x0e-\x1f]/g,'').replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;').replace(/"/g,'&quot;').replace(/'/g,'&apos;');
 const p=(v,bold=false,size=20)=>'<w:p><w:pPr><w:spacing w:after="70"/></w:pPr><w:r><w:rPr><w:rFonts w:ascii="Arial" w:hAnsi="Arial"/><w:sz w:val="'+size+'"/>'+(bold?'<w:b/>':'')+'</w:rPr><w:t xml:space="preserve">'+x(v)+'</w:t></w:r></w:p>';
 const headers=['No.','Dipilih','Nomor','Peserta / Kegiatan','Tujuan','Unit','Tanggal','Status','Cek akhir'],widths=[550,850,1850,3000,2450,2100,2100,1500,1000],sum=widths.reduce((a,b)=>a+b,0);
 const tr=(vals,header=false)=>'<w:tr><w:trPr><w:cantSplit/>'+(header?'<w:tblHeader/>':'')+'</w:trPr>'+vals.map((v,i)=>'<w:tc><w:tcPr><w:tcW w:w="'+widths[i]+'" w:type="dxa"/>'+(header?'<w:shd w:fill="E6EBF0"/>':'')+'</w:tcPr>'+p(v,header,18)+'</w:tc>').join('')+'</w:tr>';
 const borders=['top','left','bottom','right','insideH','insideV'].map(k=>'<w:'+k+' w:val="single" w:sz="4" w:color="7B8794"/>').join('');
 const table='<w:tbl><w:tblPr><w:tblW w:w="'+sum+'" w:type="dxa"/><w:tblBorders>'+borders+'</w:tblBorders><w:tblLayout w:type="fixed"/></w:tblPr><w:tblGrid>'+widths.map(w=>'<w:gridCol w:w="'+w+'"/>').join('')+'</w:tblGrid>'+tr(headers,true)+rows.map((q,i)=>tr([i+1,'Ya',q.number,q.person,q.destination,q.unit,q.date,statusLabel[q.status]||q.status,'☐'])).join('')+'</w:tbl>';
 const documentXml='<?xml version="1.0" encoding="UTF-8" standalone="yes"?><w:document xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main"><w:body>'+p('CHECKLIST DOKUMEN — '+(V65_KIND_LABEL[kind]||kind),true,30)+p(agency+' · TA '+year+' · '+rows.length+' dokumen dipilih')+p('Daftar pilihan cetak/unduh, bukan bukti pengesahan atau kelengkapan SPJ.')+table+p('Catatan pemeriksaan: ........................................................................')+'<w:sectPr><w:pgSz w:w="16838" w:h="11906" w:orient="landscape"/><w:pgMar w:top="680" w:right="680" w:bottom="680" w:left="680" w:header="340" w:footer="340" w:gutter="0"/></w:sectPr></w:body></w:document>';
 const ct='<?xml version="1.0" encoding="UTF-8"?><Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/word/document.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.document.main+xml"/></Types>';
 const rels='<?xml version="1.0" encoding="UTF-8"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="word/document.xml"/></Relationships>';
 const enc=new TextEncoder(),z=v64ZipBlob([{name:'[Content_Types].xml',bytes:enc.encode(ct)},{name:'_rels/.rels',bytes:enc.encode(rels)},{name:'word/document.xml',bytes:enc.encode(documentXml)}],true);
 return new Blob([z],{type:v66Mime('checklist.docx')});
}
function v66DownloadListWord(){const qs=v65Selected();v66SaveBlob(v66ListDocxBlob(qs,S.data.config.agency||'',S.data.year,v65Register.kind),'CHECKLIST_'+v65Register.kind+'_'+S.data.year+'.docx');}

// V6.10 — harmless device-local appearance only. No server credentials, roles, or records are persisted here.
const V610_THEMES=Object.freeze(['base','bento','dark','gradient','aurora','glass','neumo','clay','holo','emerald']);
const V610_KEY='ESPPD_UI_PREFS_V610';
function v610Normalize(p){
 p=p&&typeof p==='object'?p:{};
 return {theme:V610_THEMES.includes(p.theme)?p.theme:'emerald',density:p.density==='compact'?'compact':'comfortable',sidebar:p.sidebar==='compact'?'compact':'expanded'};
}
function v610Read(){
 try{return v610Normalize(JSON.parse(localStorage.getItem(V610_KEY)||'null'));}catch(e){return v610Normalize(null);}
}
let v610Prefs=v610Read();
function v610Apply(p,persist=true){
 v610Prefs=v610Normalize(p);
 const root=document.documentElement;
 if(root?.dataset){root.dataset.v610Theme=v610Prefs.theme;root.dataset.v610Density=v610Prefs.density;root.dataset.v610Sidebar=v610Prefs.sidebar;}
 for(const [id,k] of [['v610Theme','theme'],['v610Density','density'],['v610Sidebar','sidebar']]){const el=$(id);if(el)el.value=v610Prefs[k];}
 const b=$('v610Collapse');if(b){const mini=v610Prefs.sidebar==='compact';b.textContent=mini?'»':'«';b.title=mini?'Perluas menu':'Ringkas menu';b.setAttribute?.('aria-label',b.title);b.setAttribute?.('aria-expanded',String(!mini));}
 if(persist)try{localStorage.setItem(V610_KEY,JSON.stringify(v610Prefs));}catch(e){}
 return v610Prefs;
}
function v610Setup(){
 v610Apply(v610Prefs,false);
 const d=$('v610PrefsDialog'),open=$('v610PrefsButton'),close=$('v610PrefsClose'),reset=$('v610PrefsReset'),collapse=$('v610Collapse');
 open?.addEventListener('click',()=>{v610Apply(v610Prefs,false);if(!d.open)d.showModal();});
 close?.addEventListener('click',()=>d.close());
 reset?.addEventListener('click',()=>v610Apply(v610Normalize(null)));
 collapse?.addEventListener('click',()=>v610Apply({...v610Prefs,sidebar:v610Prefs.sidebar==='compact'?'expanded':'compact'}));
 for(const [id,k] of [['v610Theme','theme'],['v610Density','density'],['v610Sidebar','sidebar']])$(id)?.addEventListener('change',e=>v610Apply({...v610Prefs,[k]:e.target.value}));
 document.addEventListener('keydown',e=>{
  if((e.ctrlKey||e.metaKey)&&String(e.key).toLowerCase()==='k'&&!$('shell').hidden&&!$('modal').open&&!$('noticeDialog').open&&!$('refDialog').open&&!d?.open){
   const input=$('globalSearchForm')?.querySelector?.('input');if(input){e.preventDefault();input.focus();}
  }
 });
}

v610Setup();

// ========== V6.11–6.15: workflow, paginated control center, SPJ, analytics, health ==========
const V615={view:'tasks',query:'',unit:'',status:'',size:15,page:1,data:null,key:'',serial:0,loading:false,error:'',selected:new Map(),compare:false,history:null,reconcile:null};
function v615Reset(clear=false){
 V615.serial++;V615.loading=false;V615.data=null;V615.key='';V615.error='';V615.history=null;V615.reconcile=null;V615.selected.clear();
 if(clear){V615.view='tasks';V615.query='';V615.unit='';V615.status='';V615.page=1;V615.size=15;V615.compare=false;}
}
function v615Views(){
 return [['tasks','Tugas saya'],['register','Register cepat'],['documents','Pusat SPJ'],['issues','Pusat Pemeriksaan'],...(role('PEGAWAI')?[]:[['analytics','Analitik eksekutif']]),...(role('ADMIN','FINANCE')?[['reconcile','Rekonsiliasi']]:[]),...(role('ADMIN')?[['health','Kesehatan & kebijakan']]:[])];
}
function v615Key(){return JSON.stringify([v6Epoch,S.data?.year,S.data?.user?.role,V615.view,V615.unit,V615.status,V615.query,V615.page,V615.size,V615.compare]);}
function v615ListView(){return ['tasks','register','documents','issues'].includes(V615.view);}
function v615Money(x){return x===null||x===undefined?'—':rp(x);}
function v615Shell(){
 if(!v615Views().some(([k])=>k===V615.view)){V615.view='tasks';v615Reset(true);}
 const opts=v615Views().map(([k,l])=>btn(l,'v615View',{view:k},V615.view===k?'active':'')).join('');
 const data=V615.key===v615Key()?V615.data:null;
 return heading('Pusat Kendali','TA '+S.data.year+' · '+(roleNames[S.data.user.role]||S.data.user.role),btn('Muat ulang','v615Reload',{},'sm'))+
 '<div class="tabs v615-tabs">'+opts+'</div>'+
 (v615ListView()?v615Filters(data):V615.view==='analytics'?'<div class="toolbar"><label for="v615Unit">Bidang</label>'+v615UnitSelect()+btn(V615.compare?'Sembunyikan pembanding':'Bandingkan tahun sebelumnya','v615Compare',{},'sm')+'</div>':'')+
 '<div id="v615Body" aria-live="polite">'+(V615.error?'<div class="notice error">'+esc(V615.error)+'</div>'+btn('Coba lagi','v615Reload'):data?v615Body(data):V615.view==='reconcile'?v615ReconcileForm():'<div class="panel v615-skeleton" role="status"><span>Memuat data sesuai hak akses…</span><i></i><i></i><i></i></div>')+'</div>';
}
function v615UnitSelect(){
 const options=unitOptions();if(V615.unit&&!options.some(x=>sameUnit(x[0],V615.unit)))options.push([V615.unit,V615.unit]);
 return selectHtml('v615Unit',options,V615.unit);
}
function v615Filters(d){
 return '<div class="panel v615-filters"><div class="toolbar"><input id="v615Query" value="'+esc(V615.query)+'" placeholder="Cari kegiatan, nomor, peserta…" aria-label="Cari perjalanan">'+v615UnitSelect()+selectHtml('v615Status',[['','Semua status'],...Object.entries(statusLabel)],V615.status)+selectHtml('v615Size',[[10,'10 baris'],[15,'15 baris'],[25,'25 baris'],[50,'50 baris']],V615.size)+btn('Cari / filter','v615Filter',{},'primary')+'</div><p class="muted">Daftar ini memakai filter dan halaman di server. '+(d?'Data '+esc(d.asOf)+' WIB.':'')+'</p></div>';
}
function v615Tiles(items){return '<div class="v615-kpis">'+items.map(([k,v])=>'<div class="panel"><span class="muted">'+esc(k)+'</span><strong>'+esc(v)+'</strong></div>').join('')+'</div>';}
function v615Body(d){
 if(v615ListView()){
  const doc=['documents','issues'].includes(V615.view);
  const rows=d.rows.map(r=>[
   '<strong>'+esc(r.title)+'</strong><span class="muted">'+esc(r.destination+' · '+r.unit+' · '+(r.number||'Belum bernomor'))+'</span>',
   esc(dateRange(r)),esc(statusLabel[r.status]||r.status)+(r.lateDays?'<span class="muted red">Lewat '+r.lateDays+' hari</span>':''),
   esc(rp(r.planned))+'<span class="muted">Final/aktual: '+esc(v615Money(r.actual))+'</span>',
   esc(r.participants)+' orang',
   doc?'<b>'+esc(r.official.ready+'/'+r.official.total)+'</b> naskah resmi<br>'+r.flags.map(f=>'<span class="muted">'+esc(f)+'</span>').join(''):esc(r.task||'—')+(r.similar?'<span class="muted">'+r.similar+' agenda serupa pada tujuan dan tanggal sama</span>':''),
   (r.canApprove&&V615.view==='tasks'?'<label class="v615-pick"><input type="checkbox" data-v615-pick="'+esc(r.id)+'" '+(V615.selected.has(r.id)?'checked':'')+'> Pilih</label> ':'')+btn('Buka','v615Open',{id:r.id},'sm')+(!r.guest&&doc?btn('Tracking / bukti','v615Track',{id:r.id},'sm'):'')
  ]);
  return v615Tiles([['Tugas saya',d.counts.tasks],['Menunggu persetujuan',d.counts.submitted],['Verifikasi SPJ',d.counts.spj],['Pengingat SPJ lewat',d.counts.overdue]])+
   panel(doc?'Kelengkapan dan indikator pemeriksaan':'Daftar perjalanan',(V615.view==='tasks'&&role('ADMIN','APPROVER')?'<div class="toolbar">'+btn('Pilih usulan halaman ini','v615PickAll',{},'sm')+btn('Kosongkan','v615PickNone',{},'sm')+btn('Tinjau lalu setujui pilihan','v615Approve',{},'primary')+'<span id="v615PickCount" class="muted">'+V615.selected.size+' dipilih (maks. 10)</span></div>':'')+
   (doc?'<p class="muted">Indikator untuk pengecekan, bukan dugaan pelanggaran. Status resmi berarti PDF diterima dan cocok dengan metadata E-SPPD, bukan validasi kriptografis TTE. Checklist dapat belum lengkap saat proses belum selesai.</p>':'')+
   table(['Kegiatan / tujuan','Tanggal','Status','Biaya','Peserta',doc?'Indikator':'Tugas','Aksi'],rows)+'<div class="toolbar v615-pager">'+btn('‹ Sebelumnya','v615Prev',{},'sm')+'<span>'+esc('Halaman '+d.page+' / '+d.pages+' · '+d.total+' hasil')+'</span>'+btn('Berikutnya ›','v615Next',{},'sm')+'</div>');
 }
 if(V615.view==='analytics')return v615AnalyticsHtml(d);
 if(V615.view==='health')return v615HealthHtml(d);
 return v615ReconcileForm();
}
function v615AnalyticsHtml(d){
 const t=d.tot,format=x=>esc(rp(x)),comp=['daily','transport','hotel'];
 const hdr=['Bidang / kegiatan','Pagu','Realisasi final','Komitmen','Sisa','Draft'];
 const row=x=>[esc(x.unit),...['cap','used','committed','remaining','draft'].map(k=>format(x[k].total))];
 const max=Math.max(1,...d.monthly.map(m=>m.final));
 return v615Tiles([['Pagu',rp(t.cap.total)],['Realisasi final',rp(t.used.total)],['Komitmen',rp(t.committed.total)],['Sisa tersedia',rp(t.remaining.total)]])+
 '<div class="toolbar">'+btn('Unduh rekap CSV','v615Export',{},'sm')+btn('Cetak ringkasan / PDF','v615Print',{},'sm')+(role('ADMIN','HEAD','FINANCE','APPROVER','VIEWER')?btn('Riwayat revisi pagu','v615History',{},'sm'):'')+'</div>'+
 (d.previous?panel('Perbandingan tahun '+d.previous.year+' dan '+d.year,table(['Indikator',String(d.previous.year),String(d.year)],['cap','used','committed','remaining'].map((k,i)=>[['Pagu','Final','Komitmen','Sisa'][i],format(d.previous.tot[k].total),format(t[k].total)]))):'')+
 '<div class="v69-split">'+panel('Komponen anggaran',table(['Komponen','Pagu','Final','Komitmen','Sisa'],comp.map(k=>[esc(budgetLabels[k]),...['cap','used','committed','remaining'].map(v=>format(t[v][k]))])))+
 panel('Tujuan perjalanan teratas',table(['Kabupaten/kota / tujuan','Jumlah perjalanan'],d.destinations.map(x=>[esc(x.name),String(x.count)])))+'</div>'+
 panel('Realisasi final berdasarkan bulan berangkat (bukan arus kas)','<div class="v69-chart">'+d.monthly.map(m=>'<div class="v69-month" title="'+esc(mo[m.month-1]+' '+rp(m.final))+'"><div class="v69-track"><div style="height:'+(m.final/max*100)+'%"></div></div><span>'+mo[m.month-1].slice(0,3)+'</span></div>').join('')+'</div>'+table(['Bulan','Perjalanan','Final'],d.monthly.map(m=>[mo[m.month-1],String(m.count),format(m.final)])))+
 panel('Serapan per bidang',table(hdr,d.units.map(row)))+
 panel('Pagu kegiatan dan peringatan komponen ('+d.policy.warningPct+'% final + komitmen)',table([...hdr,'Periksa komponen'],d.activities.map(a=>[esc(a.code+' · '+a.name+' · '+a.unit),...row(a).slice(1),esc(a.configured?(a.warns.map(k=>budgetLabels[k]||k).join(', ')||'—'):'Pagu belum terpasang')]))+'<p class="muted">Sisa jika semua draft digunakan: '+format(t.remaining.total-t.draft.total)+'. Simulasi agregat tidak menggantikan pemeriksaan pagu per kegiatan/komponen.</p>')+
 (V615.history?panel('Riwayat perubahan pagu sejak V6.15',table(['Waktu','Kegiatan','Sebelum','Sesudah','Alasan'],V615.history.map(a=>[esc(a.time),esc(a.activity),esc(v615BudgetText(a.detail?.before)),esc(v615BudgetText(a.detail?.after)),esc(a.detail?.reason||'—')]))):'');
}
function v615BudgetText(a){if(!a)return 'Belum ada';return ['daily','transport','hotel'].map(k=>budgetLabels[k]+': '+rp(a[k])).join(' · ');}
function v615HealthHtml(d){
 const a=d.automation||{},c=d.counts||{},policy=d.policy;
 return v615Tiles([['Pengguna aktif',String(c.activeUsers)],['Perjalanan',String(c.trips)],['Arsip',String(c.archives)],['Relasi untuk diperiksa',String(c.orphanParticipants+c.orphanArchives+c.orphanActivities+c.missingArchiveRef)]])+
 panel('Kesehatan data',table(['Indikator','Jumlah'],[['Peserta tanpa perjalanan',c.orphanParticipants],['Arsip tanpa perjalanan',c.orphanArchives],['Perjalanan tanpa kegiatan',c.orphanActivities],['Arsip tanpa ID Drive',c.missingArchiveRef]].map(([k,v])=>[esc(k),String(v)]))+'<p class="muted">Hanya pengecekan relasi/ID; tidak membaca keberadaan semua file Drive.</p>')+
 panel('Kesiapan tahun anggaran '+d.readiness.year,table(['Indikator','Jumlah'],[['Kegiatan aktif',d.readiness.activeActivities],['Kegiatan tanpa pagu',d.readiness.withoutBudget],['Tarif aktif',d.readiness.activeRates],['Bidang tanpa profil pejabat sendiri',d.readiness.unitsWithoutProfile]].map(([k,v])=>[esc(k),String(v)]))+'<p class="muted">Profil default dapat berlaku sesuai konfigurasi. Pemeriksaan ini bersifat informatif.</p>')+
 panel('Backup & pengingat','<p>Trigger: '+esc(a.installed?'Terpasang':'Belum terpasang')+'</p><p>Backup database: '+esc(a.lastBackup||'—')+'</p><p>Proses otomatis: '+esc(a.lastRun||'—')+'</p><p>Digest: '+esc(a.lastDigest||'—')+'</p><p>Catatan: '+esc(a.note||'—')+'</p><p>Verifikasi header backup: '+esc(d.lastRecoveryCheck||'Belum diuji')+'</p><p class="muted">Pemilik menjalankan installAutomation2027, backupNow2027 atau verifyBackupV615 di editor GAS. Backup spreadsheet bukan salinan seluruh arsip Drive dan tidak melakukan restore.</p>')+
 panel('Kebijakan kontrol instansi','<div class="fields">'+field('v615Days','Pengingat SPJ (hari kerja setelah kembali)',policy.spjDays,'number',{min:1,max:90,required:true})+field('v615Pct','Ambang peringatan final + komitmen (%)',policy.warningPct,'number',{min:1,max:100,required:true})+'</div><div class="toolbar">'+btn('Simpan kebijakan','v615Policy',{},'primary')+'</div><p class="muted">Pengingat, bukan batas hukum atau penguncian transaksi. Sesuaikan kebijakan internal.</p>')+
 panel('Pengguna aktif per role',table(['Role','Pengguna aktif'],d.roles.map(x=>[esc(roleNames[x.role]||x.role),String(x.count)])));
}
function v615ReconcileForm(){
 return panel('Rekonsiliasi pembayaran','<p class="muted">Bandingkan nominal dibayar dengan CSV eksternal. Gunakan format nomor_sppd;dibayar, maksimal 500 baris. Tidak akan memposting atau mengubah pembayaran.</p><div class="toolbar"><input id="v615Csv" type="file" accept=".csv,text/csv" aria-label="Pilih CSV pembanding">'+btn('Periksa CSV','v615Reconcile',{},'primary')+btn('Unduh contoh CSV','v615Example',{},'sm')+'</div>'+
 (V615.reconcile?table(['Nomor SPPD','Pembanding','Tercatat','Selisih','Status'],V615.reconcile.rows.map(r=>[esc(r.number),esc(rp(r.external)),esc(v615Money(r.recorded)),esc(v615Money(r.diff)),esc(r.status)]))+btn('Unduh hasil CSV','v615ReconcileExport',{},'sm'):''));
}
function v615ParseCsv(s){
 s=String(s).replace(/^\uFEFF/,'');if(s.length>250000)throw Error('CSV terlalu besar.');
 const first=s.split(/\r?\n/,1)[0],sep=first.includes(';')?';':',',rows=[];let row=[],val='',quoted=false;
 for(let i=0;i<s.length;i++){const ch=s[i];if(quoted){if(ch==='"'){if(s[i+1]==='"'){val+='"';i++;}else quoted=false;}else val+=ch;}else if(ch==='"'&&val==='')quoted=true;else if(ch===sep){row.push(val.trim());val='';}else if(ch==='\n'||ch==='\r'){if(ch==='\r'&&s[i+1]==='\n')i++;row.push(val.trim());if(row.some(Boolean))rows.push(row);row=[];val='';}else val+=ch;}
 if(quoted)throw Error('Kutip CSV tidak lengkap.');row.push(val.trim());if(row.some(Boolean))rows.push(row);
 if(rows[0]?.length!==2||rows[0][0].toLowerCase()!=='nomor_sppd'||rows[0][1].toLowerCase()!=='dibayar')throw Error('Header harus nomor_sppd;dibayar.');
 if(rows.length<2||rows.length>501||rows.slice(1).some(x=>x.length!==2||!x[0]||!x[1]))throw Error('Baris CSV invalid atau lebih dari 500.');
 return rows.slice(1).map(x=>({number:x[0],paid:x[1]}));
}
function v615Csv(rows,name){
 const cell=x=>{let s=String(x??'');if(/^[=+\-@\t\r]/.test(s)&&typeof x!=='number')s="'"+s;return '"'+s.replace(/"/g,'""')+'"';};
 v66SaveBlob(new Blob(['\uFEFF'+rows.map(r=>r.map(cell).join(';')).join('\r\n')],{type:'text/csv;charset=utf-8'}),name);
}
function v615Paint(){if(S.page==='control'&&S.data)$('content').innerHTML=v615Shell();}
async function v615Load(){
 if(!S.data||S.page!=='control'||V615.view==='reconcile'||V615.loading)return;
 const key=v615Key(),serial=++V615.serial,epoch=v6Epoch;V615.loading=true;V615.error='';
 const args={year:S.data.year,view:V615.view,unit:V615.unit,query:V615.query,status:V615.status,page:V615.page,size:V615.size,compare:V615.compare};
 try{const d=await call(v615ListView()?'v615Page':V615.view==='analytics'?'v615Analytics':'v615Health',args);if(serial!==V615.serial||epoch!==v6Epoch||key!==v615Key()||S.page!=='control')return;if(v615ListView())V615.page=d.page;V615.data=d;V615.key=v615Key();}
 catch(e){if(serial===V615.serial&&epoch===v6Epoch){V615.error=String(e.message||e);}}
 finally{if(serial===V615.serial){V615.loading=false;v615Paint();}}
}
function v615AfterRender(){if(V615.key!==v615Key()&&!V615.loading&&!V615.error&&V615.view!=='reconcile')void v615Load();}
async function v615Track(id){
 const d=await call('v615TripCenter',{id});
 if(!S.detail||S.detail.trip.id!==id||String(S.detail.trip.revision)!==String(d.revision)){S.detail=await call('detail',{id});S.tab='info';}
 const t=S.detail.trip,checks=d.checks.map(c=>[esc(c.label),esc(c.state==='OK'?'Tercatat':c.state==='NA'?'N/A':'Perlu dilengkapi')]);
 modal('Tracking & pemeriksaan SPJ','<div class="toolbar">'+btn('Kembali ke detail','v615Back',{},'sm')+btn('Dokumen & unggah bukti','detailTab',{key:'docs'},'sm')+btn('Checklist SPJ','detailTab',{key:'checklist'},'sm')+'</div>'+
 panel(t.title,esc(statusLabel[d.status]||d.status)+' · Rev '+esc(d.revision)+'<p class="muted">Status di bawah berasal dari data dan audit yang tercatat. Bukan verifikasi TTE.</p>')+
 panel('Naskah SRIKANDI',table(['Jenis','Peserta','Nomor / tanggal','Status','Aksi'],d.official.map(x=>[esc(x.kind),esc(x.name),esc(x.number||'—')+'<span class="muted">'+esc(x.issueDate||'—')+'</span>',x.official?'PDF resmi tercatat':'Belum cocok / belum diterima',x.archiveId?btn('Lihat PDF','previewArchive',{id:x.archiveId},'sm'):'—'])))+
 panel('Checklist',table(['Indikator','Status'],checks))+
 panel('Verifikasi bukti',table(['Bukti','Jenis','Fingerprint','Review','Aksi'],d.proofs.map(f=>[esc(f.name),esc(f.kind),esc(f.duplicate?'Bukti identik — periksa':f.known?'Fingerprint tercatat':'Belum diperiksa fingerprint'),esc(f.review?f.review.state==='OK'?'Diperiksa':f.review.state==='REVISE'?'Perlu revisi':'Review lama — data berubah':'Belum diperiksa')+(f.review?'<span class="muted">'+esc(f.review.note||'')+'</span>':''),btn('Unduh','download',{id:f.id},'sm')+(d.canReview?btn('Sesuai','v615Review',{id:t.id,file:f.id,state:'OK',rev:d.revision},'sm')+btn('Perlu revisi','v615Review',{id:t.id,file:f.id,state:'REVISE',rev:d.revision},'sm'):'')]))+'<p class="muted">Review manual untuk membantu pemeriksaan. Fingerprint dihitung untuk bukti baru; tidak ada OCR/TTE otomatis. Review lama menjadi kedaluwarsa ketika revisi perjalanan berubah.</p>')+
 panel('Riwayat tindakan terakhir',table(['Waktu','Tindakan','Akun','Catatan'],d.timeline.map(a=>[esc(a.time),esc(a.action),esc(a.actor||'—'),esc(a.detail)]))));
}
async function v615Action(a,b){
 if(a==='v615View'){V615.view=b.dataset.view;V615.page=1;V615.query='';V615.status='';v615Reset();v615Paint();v615AfterRender();return;}
 if(a==='v615Reload'){v615Reset();v615Paint();v615AfterRender();return;}
 if(a==='v615Filter'){V615.query=$('v615Query').value.trim();V615.unit=$('v615Unit').value;V615.status=$('v615Status').value;V615.size=Number($('v615Size').value);V615.page=1;v615Reset();v615Paint();v615AfterRender();return;}
 if(a==='v615Prev'||a==='v615Next'){const next=V615.page+(a==='v615Prev'?-1:1);if(next<1||next>(V615.data?.pages||1))return;V615.page=next;V615.serial++;V615.loading=false;V615.data=null;V615.key='';V615.error='';v615Paint();v615AfterRender();return;}
 if(a==='v615PickAll'||a==='v615PickNone'){if(a==='v615PickNone')V615.selected.clear();else for(const r of V615.data?.rows||[])if(r.canApprove&&V615.selected.size<10)V615.selected.set(r.id,r);v615Paint();return;}
 if(a==='v615Approve'){const list=[...V615.selected.values()];if(!list.length)throw Error('Pilih pengajuan terlebih dahulu.');const yes=await confirmBox('Setujui pengajuan berikut setelah memeriksa setiap dokumen dan biaya? Server memvalidasi ulang satu per satu.\n'+list.map(r=>r.title+' · '+rp(r.planned)).join('\n'),{accept:'Setujui pilihan'});if(!yes)return;
  const r=await call('v615BatchApprove',{items:list.map(x=>({id:x.id,revision:x.revision})),confirm:true});await refresh();await showNotice(r.results.map((x,i)=>list[i].title+': '+(x.ok?'Disetujui':x.error)).join('\n'),{title:'Hasil persetujuan (per pengajuan)'});return;}
 if(a==='v615Open'){await openTrip(b.dataset.id);return;}
 if(a==='v615Track'){await v615Track(b.dataset.id);return;}
 if(a==='v615Back'){renderDetail();return;}
 if(a==='v615Review'){const yes=await confirmBox('Anda telah membaca bukti yang dipilih? Catat hasil pemeriksaan.',{reason:true,accept:'Simpan pemeriksaan'});if(!yes)return;await call('v615Review',{id:b.dataset.id,fileId:b.dataset.file,state:b.dataset.state,revision:b.dataset.rev,note:yes.reason,ack:true});await v615Track(b.dataset.id);return;}
 if(a==='v615Duplicate'){const t=S.detail.trip;if(!canCreate()||S.detail.crossUnitGuest)throw Error('Tidak dapat menyalin pengajuan.');if(!await confirmBox('Salin informasi kegiatan sebagai draft baru? Nomor, tanggal, peserta, biaya dan dokumen tidak disalin.',{accept:'Buat draft baru'}))return;const plan=Object.fromEntries(['activityId','type','rateId','title','origin','destination','venue','transportMode','costLevel','sppdCode'].map(k=>[k,t[k]]));tripForm(plan,[]);if($('tripForm')){$('tripForm').start.value='';$('tripForm').end.value='';updateWizardSummary();}return;}
 if(a==='v615Compare'){V615.compare=!V615.compare;v615Reset();v615Paint();v615AfterRender();return;}
 if(a==='v615History'){V615.history=await call('v615BudgetHistory',{year:S.data.year});v615Paint();return;}
 if(a==='v615Export'){const d=V615.data;if(!d)return;v615Csv([['Bidang','Kegiatan','Pagu','Final','Komitmen','Sisa','Draft'],...d.activities.map(x=>[x.unit,x.name,x.cap.total,x.used.total,x.committed.total,x.remaining.total,x.draft.total])],'REKAP_KENDALI_'+S.data.year+'.csv');return;}
 if(a==='v615Print'){
  const d=V615.data;if(!d)return;const w=window.open('','_blank');if(!w)throw Error('Izinkan popup untuk cetak.');
  w.document.write('<!doctype html><html lang="id"><meta charset="utf-8"><title>Ringkasan anggaran</title><style>body{font:13px Arial;margin:24px}table{border-collapse:collapse;width:100%}td,th{border:1px solid #777;padding:6px;text-align:left}h1{font-size:20px}</style><h1>'+esc(S.data.config.agency||'Dinas Sosial')+' — Ringkasan anggaran '+esc(d.year)+'</h1><p>Data sesuai cakupan akun · '+esc(V615.unit||'Seluruh unit yang terlihat')+' · Bukan laporan kas</p>'+table(['Bidang','Pagu','Final','Komitmen','Sisa'],d.units.map(x=>[esc(x.unit),...['cap','used','committed','remaining'].map(k=>esc(rp(x[k].total)))]))+'<p>Sisa tersedia = pagu − final − komitmen.</p></html>');w.document.close();w.focus();w.print();return;}
 if(a==='v615Policy'){const days=$('content').querySelector('[name=v615Days]').value,pct=$('content').querySelector('[name=v615Pct]').value,yes=await confirmBox('Simpan batas pengingat dan ambang peringatan?',{reason:true,accept:'Simpan'});if(!yes)return;await call('v615SavePolicy',{spjDays:days,warningPct:pct,reason:yes.reason});v615Reset();v615Paint();v615AfterRender();return;}
 if(a==='v615Example'){v615Csv([['nomor_sppd','dibayar'],['SPPD/CONTOH/001',740000]],'CONTOH_REKONSILIASI.csv');return;}
 if(a==='v615Reconcile'){const file=$('v615Csv').files[0];if(!file||file.size>250000)throw Error('Pilih CSV maksimal 250 KB.');const epoch=v6Epoch,year=S.data.year;const rows=v615ParseCsv(await file.text());const r=await call('v615Reconcile',{year,rows});if(epoch!==v6Epoch||S.page!=='control'||V615.view!=='reconcile'||S.data.year!==year)return;V615.reconcile=r;v615Paint();return;}
 if(a==='v615ReconcileExport'&&V615.reconcile){v615Csv([['Nomor SPPD','Pembanding','Tercatat','Selisih','Status'],...V615.reconcile.rows.map(r=>[r.number,r.external,r.recorded,r.diff,r.status])],'HASIL_REKONSILIASI_'+S.data.year+'.csv');return;}
}

// V7: single transaction workspace, secure access via existing RPC.
let v7ImportState=null;
function v7WorkspaceHtml(t,d){
 const admin=role('ADMIN'),operator=role('ADMIN','OPERATOR'),reviewer=role('ADMIN','APPROVER','HEAD'),canUpload=role('ADMIN','FINANCE','OPERATOR','PEGAWAI')&&['APPROVED','SPJ'].includes(t.status)&&(!role('PEGAWAI')||t.creator===S.data.user.email)&&(t.status!=='SPJ'||role('ADMIN','FINANCE'));
 const files=d.files||[],rev=d.review;
 let h=v71SectionNav()+v71Section('number','Nomor registrasi internal','<p>'+esc(d.internalNumber||'Belum dibuat')+'</p><p class="muted">Nomor internal otomatis bukan nomor Surat Tugas/SPPD resmi. Nomor resmi dicatat di tab Nomor surat.</p>'+(!d.internalNumber&&operator?btn('Buat nomor registrasi','v7Number',{},'sm'):'') )+v71Section('report','Laporan perjalanan dinas', '<p class="muted">Unggah laporan asli PDF, Word, JPG/JPEG atau PNG. Dokumen baru tidak mengganti file lama. Link Drive mengikuti izin institusi.</p>'+
 (canUpload?'<form id="v7ReportForm"><div class="fields">'+field('participantId','Laporan untuk','','select',{options:[['','Rombongan'],...S.detail.participants.map(x=>[x.id,x.name])]})+'<div class="field"><label>File laporan (maks. 5 MiB per file)</label><input type="file" name="files" multiple accept=".pdf,.doc,.docx,.jpg,.jpeg,.png" required></div></div><div class="formActions"><button class="btn primary">Unggah laporan</button></div></form>':'')+
 table(['Nama laporan','Peserta','Tanggal / versi','Aksi'],files.map(f=>[esc(f.name),esc(S.detail.participants.find(p=>p.id===f.participantId)?.name||'Rombongan / historis'),esc(f.created+' / r'+f.revision),(f.mime==='application/pdf'?btn('Lihat PDF','previewArchive',{id:f.id},'sm'):'')+btn('Unduh','download',{id:f.id},'sm')+btn('Salin link Drive','v7Link',{id:f.id},'sm')])));
 const itinerary=(d.itinerary||[]).map(x=>[esc(x.date),esc(x.destination),esc(x.venue),esc(x.agenda)]);
 h+=v71Section('itinerary','Itinerary dan pelaksanaan', table(['Tanggal','Kabupaten / kota','Tempat','Agenda'],itinerary)+
 (operator&&['DRAFT','SUBMITTED','APPROVED','SPJ'].includes(t.status)?'<form id="v7ItineraryForm"><p class="muted">Satu baris per tujuan. Format: YYYY-MM-DD | Kabupaten/kota | Tempat | Agenda. Tanggal berada dalam periode tugas.</p>'+field('itinerary','Rencana / lokasi aktual',(d.itinerary||[]).map(x=>[x.date,x.destination,x.venue,x.agenda].join(' | ')).join('\n'),'textarea',{wide:true,required:true})+field('reason','Dasar / alasan revisi','','text',{required:true})+'<button class="btn primary">Simpan tujuan</button></form>':''));
 const allocated=(d.allocation||[]).map(x=>{const a=d.activities.find(y=>y.id===x.activityId);return[esc(a?.name||x.activityId),esc(a?.unit||'-'),esc((x.bps/100).toFixed(2)+'%')];});
 h+=v71Section('allocation','Pembebanan anggaran',table(['Sumber kegiatan','Unit','Persentase'],allocated)+'<p class="muted">Pembebanan proportional per komponen dan pembulatan rupiah tepat; persentase identik pada rencana, aktual dan pembayaran. Dasar: '+esc(d.allocationBasis||'Kegiatan induk')+'</p>'+
 (admin&&['DRAFT','SUBMITTED','APPROVED'].includes(t.status)?'<form id="v7AllocForm"><details><summary>Referensi ID sumber anggaran</summary>'+table(['ID','Kegiatan / DPA','Unit'],d.activities.map(a=>[esc(a.id),esc(a.name+' / '+a.dpa),esc(a.unit)]))+'</details>'+field('sources','ID kegiatan | persentase (total 100)',d.allocation.map(x=>x.activityId+' | '+x.bps/100).join('\n'),'textarea',{wide:true,required:true})+field('basis','Dasar persetujuan pembebanan',d.allocationBasis||'','text',{required:true})+'<button class="btn primary">Simpan pembebanan</button></form>':''));
 const ext=d.external;
 h+=v71Section('external','Pengesahan eksternal',ext?'<p>'+esc(ext.mode+' · '+ext.number+' · '+ext.date)+' '+btn('Unduh bukti','download',{id:ext.fileId},'sm')+'</p>':'<p class="muted">Belum dicatat.</p>');
 if(role('ADMIN','APPROVER')&&['APPROVED','SPJ','FINISHED'].includes(t.status))h+=panel('Registrasi dokumen sah','<form id="v7ExternalForm"><div class="fields">'+field('mode','Metode',ext?.mode||'MANUAL','select',{options:[['MANUAL','Manual'],['TTE','TTE eksternal']]})+field('number','Nomor naskah',ext?.number||'','text',{required:true})+field('date','Tanggal dokumen',ext?.date||'','date',{required:true})+field('fileId','PDF bukti yang diunggah',ext?.fileId||'','select',{options:[['','Pilih file'],...S.detail.files.filter(f=>f.mime==='application/pdf').map(f=>[f.id,f.name])],required:true})+field('reason','Catatan verifikasi','','text',{required:true})+'</div><button class="btn primary">Registrasi pengesahan</button></form><p class="muted">Tidak menggantikan SRIKANDI atau TTE resmi, bukan penerbitan surat.</p>');
 const labels=['Kesesuaian tujuan','Ketercapaian hasil','Kualitas laporan','Efisiensi','Manfaat dan tindak lanjut'];
 h+=v71Section('review','Review komprehensif', '<div class="grid">'+metric('Personel',S.detail.participants.length)+metric('Estimasi',rp(S.detail.participants.reduce((n,x)=>n+costs(x,false).total,0)))+metric('Laporan',files.length)+metric('Nilai',rev?.average??'—')+'</div>'+
 (rev?'<div class="notice '+(rev.stale?'warning':'')+'">'+esc(rev.stale?'Perlu review ulang: data atau laporan berubah.':'Evaluasi tercatat '+rev.created)+'</div><p><b>Catatan:</b> '+esc(rev.note)+'</p><p><b>Rekomendasi:</b> '+esc(rev.recommendation||'—')+'</p>':'<p class="muted">Belum dievaluasi.</p>')+
 (reviewer?'<form id="v7ReviewForm"><div class="fields">'+field('mode','Metode',rev?.mode||'BOTH','select',{options:[['QUAL','Kualitatif'],['QUANT','Kuantitatif'],['BOTH','Gabungan']]})+labels.map((v,i)=>field('score'+i,v,rev?.scores?.[i]??'','number',{min:0,max:100})).join('')+field('note','Catatan evaluasi',rev?.note||'','textarea',{wide:true,required:true})+field('recommendation','Rekomendasi',rev?.recommendation||'','textarea',{wide:true})+'</div><p><label><input type="checkbox" name="confirm" required> Saya telah memeriksa laporan dan data perjalanan.</label></p><button class="btn primary">Simpan evaluasi</button></form><p class="muted">Rata-rata sederhana, indikator contoh; bukan penilaian resmi sampai disahkan.</p>':''));
 const follow=d.followup;
 h+=v71Section('follow','Tindak lanjut',follow?'<p>'+esc(follow.state+' · '+follow.owner+' · '+follow.due)+'</p><p>'+esc(follow.note)+'</p>':'<p class="muted">Belum tercatat.</p>');
 if((reviewer||operator)&&rev)h+=panel('Perbarui tindak lanjut','<form id="v7FollowForm"><div class="fields">'+field('owner','Penanggung jawab',follow?.owner||'','text',{required:true})+field('due','Target',follow?.due||'','date',{required:true})+field('state','Status',follow?.state||'OPEN','select',{options:[['OPEN','Terbuka'],['IN_PROGRESS','Dalam proses'],['DONE','Selesai']]})+field('note','Catatan tindak lanjut',follow?.note||'','textarea',{wide:true,required:true})+'</div><button class="btn primary">Simpan tindak lanjut</button></form>');
 if(superRole()&&['APPROVED','SPJ'].includes(t.status)){
 const dir=[...new Map([...(S.data.participantDirectory||[]),...S.detail.participants.map(p=>({id:p.employeeId,name:p.name,unit:p.employeeUnit||t.unit}))].map(e=>[e.id,e])).values()];
 h+=v71Section('person','Revisi susunan personel','<p class="muted">Hanya untuk perubahan penugasan sah. Peserta yang telah dibayar, memiliki realisasi, BPK atau bukti individual tidak dapat dihapus langsung. Nomor/dokumen lama disimpan; proses persetujuan dokumen diulang.</p><form id="v7PersonForm"><div class="v7-person-list">'+dir.map(e=>'<label><input type="checkbox" name="employee" value="'+esc(e.id)+'" '+(S.detail.participants.some(p=>p.employeeId===e.id)?'checked':'')+'> '+esc(e.name+' · '+e.unit)+'</label>').join('')+'</div>'+field('reason','Dasar penugasan baru / alasan','','textarea',{wide:true,required:true})+'<button class="btn primary">Ajukan revisi personel</button></form>');
 }
 h+=panel('Riwayat tambahan',table(['Jenis','Revisi','Waktu','Pengguna'],d.history.map(x=>[esc(x.kind),esc(x.revision),esc(x.created),esc(x.by)])));
 return h;
}
async function v7LoadWorkspace(){
 const id=S.detail?.trip.id;if(!id)return;const tab=$('v7WorkspaceContent');if(!tab)return;
 try{const d=await call('v7Details',{id});if(S.detail?.trip.id!==id||!$('v7WorkspaceContent'))return;S.v7=d;$('v7WorkspaceContent').innerHTML=v7WorkspaceHtml(S.detail.trip,d);v71AfterWorkspace(id);}
 catch(e){if($('v7WorkspaceContent'))$('v7WorkspaceContent').innerHTML='<div class="notice error">'+esc(e.message||e)+'</div>';}
}
function v7WorkspaceTab(){return '<div id="v7WorkspaceContent" aria-live="polite"><p>Memuat data review…</p></div>';}
function v7ImportForm(kind='trip'){
 v7ImportState=null;modal('Import Excel / CSV','<form id="v7ImportForm"><div class="fields">'+field('kind','Jenis',kind==='budget'&&role('ADMIN')?'budget':'trip','select',{options:[['trip','Pengajuan massal'],...(role('ADMIN')?[['budget','Master anggaran']]:[])]})+'<div class="field"><label>File XLSX/CSV (maks 1 MB)</label><input name="file" type="file" accept=".xlsx,.csv" required></div></div><p class="muted">Gunakan sheet pertama dengan nilai teks (tanggal YYYY-MM-DD). Satu baris per personel; gunakan ref yang sama untuk satu perjalanan. Pengajuan hasil import masuk sebagai draft.</p><div class="toolbar">'+btn('Template pengajuan','v7Template',{kind:'trip'})+(role('ADMIN')?btn('Template anggaran','v7Template',{kind:'budget'}):'')+'<button class="btn primary">Periksa dahulu</button></div></form><div id="v7ImportResult"></div>');
}
function v7FileData(f){return new Promise((resolve,reject)=>{const r=new FileReader();r.onload=()=>resolve(String(r.result).split(',')[1]);r.onerror=()=>reject(Error('Gagal membaca berkas'));r.readAsDataURL(f);});}
async function v7Action(a,b){
 if(a==='v7Number'){const t=S.detail.trip;await call('v7InternalNumber',{id:t.id,revision:t.revision});await v7LoadWorkspace();return;}
 if(a==='v7OpenImport'){v7ImportForm(b.dataset.kind||'trip');return;}
 if(a==='v7Template'){
 const budget=b.dataset.kind==='budget',headers=budget?['activityId','daily','transport','hotel']:['ref','activityId','rateId','type','title','origin','destination','start','end','employeeId','nights','fuel','toll','other','hotel'];
 v615Csv([headers],budget?'TEMPLATE_ANGGARAN.csv':'TEMPLATE_PERJALANAN.csv');return;
 }
 if(a==='v7Link'){const r=await call('v7Link',{fileId:b.dataset.id});try{await navigator.clipboard.writeText(r.url);toast('Link privat disalin. Izin Drive tetap berlaku.');}catch(e){await confirmBox('Link dokumen (salin secara manual): '+r.url,{accept:'Tutup'});}return;}
 if(a==='v7CommitImport'){
 if(!v7ImportState)throw Error('Preview dahulu.');if(!await confirmBox('Simpan baris hasil preview? Kegagalan diproses per pengajuan. Data tidak otomatis disetujui.',{accept:'Simpan'}))return;
 const d=await call('v7ImportCommit',{...v7ImportState,confirm:true});v7ImportState=null;$('v7ImportResult').innerHTML=table(['Ref / ID','Status','Pesan'],d.results.map(x=>[esc(x.key),x.ok?'Berhasil':'Gagal',esc(x.error||x.id||'')]));
 await refresh(S.data.year);toast('Import diproses. Periksa hasil per baris.');return;
 }
}
async function v7Submit(f,data){
 if(f.id==='v7ImportForm'){
  const file=f.elements.file.files[0];if(!file||file.size>1000000)throw Error('Pilih file maksimal 1 MB.');
  const d=await call('v7ImportPreview',{kind:data.kind,name:file.name,base64:await v7FileData(file)});v7ImportState={kind:data.kind,rows:d.rows};
  $('v7ImportResult').innerHTML=table(['Ref/ID','Judul','Validasi'],d.preview.map(x=>[esc(x.key),esc(x.label),esc(x.ok?'Siap':x.error)]))+(d.preview.every(x=>x.ok)?btn('Konfirmasi import','v7CommitImport',{},'primary'):'<p class="notice warning">Perbaiki semua baris yang gagal kemudian unggah ulang.</p>');return;
 }
 const t=S.detail.trip,base={id:t.id,revision:t.revision};
 if(f.id==='v7ReportForm'){
  const list=[...f.elements.files.files];if(!list.length||list.length>10||list.some(x=>x.size>5*1024*1024))throw Error('Maksimum 10 file, 5 MiB tiap file.');
  let done=0;for(const file of list){try{await call('v7UploadReport',{...base,participantId:data.participantId,name:file.name,base64:await v7FileData(file)});done++;}catch(e){await v7LoadWorkspace();throw Error(done+' file telah tersimpan. '+e.message);}}
 }else if(f.id==='v7ItineraryForm'){
  const rows=data.itinerary.split(/\r?\n/).filter(x=>x.trim()).map(x=>{const [date,destination,venue,agenda]=x.split('|').map(x=>x.trim());return {date,destination,venue,agenda};});await call('v7Itinerary',{...base,rows,reason:data.reason});
 }else if(f.id==='v7AllocForm'){
  const sources=data.sources.split(/\r?\n/).filter(x=>x.trim()).map(x=>{const [activityId,pct]=x.split('|').map(x=>x.trim());return {activityId,bps:Math.round(Number(pct)*100)};});await call('v7Alloc',{...base,sources,basis:data.basis});
 }else if(f.id==='v7ReviewForm'){
  if(data.mode!=='QUAL'&&Array.from({length:5},(_,i)=>data['score'+i]).some(x=>String(x??'').trim()===''))throw Error('Isi seluruh nilai 0–100 untuk evaluasi kuantitatif.');
  await call('v7ReviewResult',{...base,mode:data.mode,scores:Array.from({length:5},(_,i)=>Number(data['score'+i])),note:data.note,recommendation:data.recommendation,confirm:f.elements.confirm.checked});
 }else if(f.id==='v7FollowForm'){await call('v7Followup',{...base,owner:data.owner,due:data.due,state:data.state,note:data.note});
 }else if(f.id==='v7ExternalForm'){await call('v7External',{...base,...data});
 }else if(f.id==='v7PersonForm'){
  if(!await confirmBox('Pastikan perubahan berdasarkan penugasan yang sah. Dokumen lama tetap tersimpan dan perlu verifikasi ulang.',{accept:'Revisi'}))return;
  await call('v7PersonRevision',{...base,employeeIds:[...f.querySelectorAll('input[name=employee]:checked')].map(x=>x.value),reason:data.reason});
 }
 await refreshDetail('workspace');toast('Data berhasil disimpan.');
}


// V7.1 workspace registry — one read model, existing transactional forms, no duplicated workflow.
const V71_PAGES={
 planning:{mode:'plan',title:'Perencanaan perjalanan dinas',desc:'Rencana, usulan, peserta lintas bidang dan tujuan perjalanan.',states:[['DRAFT','Draft'],['SUBMITTED','Menunggu persetujuan'],['APPROVED','Disetujui / terjadwal']]},
 spjCenter:{mode:'spj',title:'Pusat penyelesaian SPJ',desc:'Pantau kelengkapan, tenggat, realisasi dan status verifikasi.',states:[['APPROVED','Belum diajukan SPJ'],['SPJ','Verifikasi SPJ'],['FINISHED','Selesai'],['OVERDUE','Lewat pengingat']]},
 reports:{mode:'reports',title:'Laporan perjalanan dinas',desc:'Daftar laporan lintas perjalanan dalam cakupan akun. Unggah, baca dan unduh dokumen asli.',states:[['AVAILABLE','Laporan terunggah'],['MISSING','Belum ada laporan'],['HISTORIC','Laporan historis (teks)']]},
 reviewCenter:{mode:'review',title:'Review & evaluasi 360°',desc:'Evaluasi hasil per perjalanan, periksa laporan dan rekomendasi.',states:[['WAITING_REPORT','Menunggu laporan'],['NOT_REVIEWED','Belum dievaluasi'],['STALE','Perlu review ulang'],['CURRENT','Evaluasi mutakhir'],['NOT_DUE','Belum selesai pelaksanaan']]},
 followupCenter:{mode:'followup',title:'Tindak lanjut evaluasi',desc:'Monitor penanggung jawab, target dan penyelesaian hasil evaluasi.',states:[['NONE','Belum ditetapkan'],['OPEN','Terbuka'],['IN_PROGRESS','Dalam proses'],['DONE','Selesai'],['OVERDUE','Lewat target']]},
 travelAnalytics:{mode:'analytics',title:'Analitik perjalanan dinas',desc:'Cakupan laporan, evaluasi mutakhir, penugasan dan tindak lanjut.',states:[]},
 yearArchive:{mode:'archive',title:'Arsip tahunan',desc:'Penelusuran baca-saja tahun sebelumnya dan snapshot terpisah.',states:[['FINISHED','Selesai'],['CANCELLED','Batal'],['OPEN','Belum ditutup']]},
 importCenter:{mode:'import',title:'Import data massal',desc:'Impor pengajuan kolektif dan master anggaran dari Excel atau CSV.',states:[]}
};
let V71={key:'',query:'',unit:'',state:'',year:null,page:1,data:null,serial:0};
let v71Pending=null;
function v71Forget(){V71={key:'',query:'',unit:'',state:'',year:null,page:1,data:null,serial:V71.serial+1};v71Pending=null;}
function v71PageContext(){return S.page+'|'+S.data.year+'|'+S.data.user.email+'|'+S.data.user.role+'|'+S.data.user.unit;}
function v71StateLabel(page,key){return V71_PAGES[page]?.states.find(x=>x[0]===key)?.[1]||key||'—';}
function v71ScopeLabel(){return S.data.user.unit==='*'?'Cakupan akun: seluruh dinas':'Cakupan akun: '+S.data.user.unit;}
function v71Badge(text,kind='neutral'){return '<span class="v71-tag v71-'+esc(kind)+'">'+esc(text)+'</span>';}
function v71Section(id,title,content){return '<section id="v71Section_'+id+'" tabindex="-1" class="panel v71-detail-section"><h3>'+esc(title)+'</h3>'+content+'</section>';}
function v71SectionNav(){return '<nav class="v71-detail-nav" aria-label="Bagian Review 360°">'+[['number','Registrasi'],['report','Laporan'],['itinerary','Tujuan'],['allocation','Anggaran'],['external','Pengesahan'],['review','Evaluasi'],['follow','Tindak lanjut'],...(superRole()&&['APPROVED','SPJ'].includes(S.detail.trip.status)?[['person','Personel']]:[])].map(([section,label])=>btn(label,'v71Focus',{section},'sm')).join('')+'</nav>';}
function v71Focus(section){const el=$('v71Section_'+section);if(el){el.scrollIntoView({block:'start',behavior:'auto'});el.focus({preventScroll:true});}}
function v71AfterWorkspace(id){if(v71Pending?.id!==id)return;const section=v71Pending.section;v71Pending=null;v71Focus(section);}
function v71Kpi(label,val,detail,tone='mint'){
 return '<div class="v71-kpi v71-tint-'+tone+'"><span>'+esc(label)+'</span><strong>'+esc(String(val))+'</strong><small>'+esc(detail)+'</small></div>';
}
function v71DashboardStrip(ts){
 const plan=ts.filter(t=>['DRAFT','SUBMITTED'].includes(t.status)).length,spj=ts.filter(t=>['APPROVED','SPJ'].includes(t.status)).length;
 const modules=[['planning','01','Perencanaan',plan+' draft / usulan','mint'],['spjCenter','02','Penyelesaian SPJ',spj+' perjalanan aktif','peach'],['reports','03','Laporan','Dokumen pelaksanaan','cream'],['reviewCenter','04','Evaluasi 360°','Review hasil dan laporan','mint'],['followupCenter','05','Tindak lanjut','Target dan rekomendasi','peach'],['travelAnalytics','06','Analitik','Pantau hasil perjalanan','cream']];
 return '<section class="v71-launchpad"><div class="v71-section-head"><div><h2>Ruang kerja terintegrasi</h2><p>Langsung ke proses yang kamu butuhkan.</p></div>'+v71Badge('V7.1','good')+'</div><div class="v71-launch-grid">'+modules.map(([page,no,label,desc,tone])=>'<button class="v71-launch v71-tint-'+tone+'" data-act="nav" data-page="'+page+'"><div class="v71-launch-top"><span class="v71-launch-icon" aria-hidden="true">'+v71Glyph(page)+'</span><span aria-hidden="true">↗</span></div><strong>'+esc(label)+'</strong><small>'+esc(desc)+'</small></button>').join('')+'</div></section>';
}
function v71Glyph(page){
 // Small line icons (decorative, no external assets or network).
 const paths={planning:'<rect x="4" y="5" width="16" height="15" rx="2"/><path d="M8 3v4m8-4v4M4 10h16m-11 5h6"/>',spjCenter:'<rect x="5" y="4" width="14" height="17" rx="2"/><path d="M9 4V2h6v2M8 13l3 3 5-6"/>',reports:'<path d="M6 3h8l5 5v13H6zM14 3v6h5M9 13h7m-7 4h7"/>',reviewCenter:'<circle cx="11" cy="11" r="7"/><path d="m16 16 5 5M8 11l2 2 4-4"/>',followupCenter:'<path d="M4 5h16M4 12h16M4 19h16M7 3v4m9 3v4m-6 3v4"/>',travelAnalytics:'<path d="M4 20h16M7 18v-5m5 5V6m5 12V9"/>',yearArchive:'<path d="M4 4h16v4H4zM5 8v12h14V8m-10 4h6"/>',importCenter:'<path d="M12 3v12m-4-4 4 4 4-4M4 17v4h16v-4"/>'};
 return '<svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round">'+(paths[page]||paths.planning)+'</svg>';
}
function v71Shell(){
 const m=V71_PAGES[S.page];
 if(m.mode==='import')return v71ImportPage();
 const actions=(S.page==='planning'&&canCreate()?btn('＋ Rencana / pengajuan','newTrip',{},'primary'):'')+(S.page==='spjCenter'?btn('Pusat pemeriksaan','v71Control',{},''):'')+(S.page==='travelAnalytics'?btn('Monitoring anggaran','nav',{page:'budget'},''):'')+btn('Muat ulang','v71Reload',{},'');
 return '<div class="v71-workspace"><section class="v71-module-head"><div class="v71-head-icon">'+v71Glyph(S.page)+'</div><div class="v71-head-text"><div class="v71-scope">'+esc(v71ScopeLabel())+' · '+(m.mode==='archive'?'Historis':'TA '+esc(S.data.year))+'</div><h1>'+esc(m.title)+'</h1><p>'+esc(m.desc)+'</p></div><div class="v71-head-actions">'+actions+'</div></section><div id="v71ModuleBody" aria-live="polite">'+v71Skeleton()+'</div></div>';
}
function v71Skeleton(){return '<div class="v71-loading" role="status"><span class="v71-loader" aria-hidden="true"></span> Memuat data sesuai cakupan akun…</div><div class="v71-kpi-grid" aria-hidden="true">'+Array.from({length:4},()=>'<div class="v71-skeleton"></div>').join('')+'</div>';}
async function v71Load(){
 const m=V71_PAGES[S.page];if(!m||m.mode==='import')return;
 const ctx=v71PageContext();if(V71.key!==ctx){V71={key:ctx,query:'',unit:'',state:'',year:null,page:1,data:null,serial:V71.serial+1};}
 const serial=++V71.serial,body=$('v71ModuleBody');if(!body)return;
 body.innerHTML=v71Skeleton();
 try{
  const d=await call('v71Register',{mode:m.mode,year:m.mode==='archive'?V71.year:S.data.year,query:V71.query,unit:V71.unit,state:V71.state,page:V71.page,size:15});
  if(serial!==V71.serial||v71PageContext()!==ctx||!$('v71ModuleBody'))return;
  V71.data=d;V71.page=d.page;if(m.mode==='archive')V71.year=d.year;
  $('v71ModuleBody').innerHTML=v71RenderData(S.page,d);
 }catch(e){if(serial===V71.serial&&v71PageContext()===ctx&&$('v71ModuleBody'))$('v71ModuleBody').innerHTML='<div class="notice error">'+esc(e.message||e)+'</div>'+btn('Coba lagi','v71Reload',{},'primary');}
}
function v71Filters(page,d){
 const m=V71_PAGES[page];
 return '<form id="v71FilterForm" class="v71-filters">'+
 (page==='yearArchive'?'<label>Tahun arsip'+selectHtml('v71Year',(d.years||[]).map(v=>[v,v]),V71.year)+'</label>':'')+
 '<label>Unit'+selectHtml('v71Unit',[['','Semua unit'],...(d.units||[]).map(v=>[v,v])],V71.unit)+'</label>'+
 (m.states.length?'<label>Status'+selectHtml('v71State',[['','Semua status'],...m.states],V71.state)+'</label>':'')+
 '<label class="v71-filter-search">Cari perjalanan<input id="v71Query" maxlength="200" value="'+esc(V71.query)+'" placeholder="Kegiatan, tujuan, nama, nomor…"></label><button class="btn primary">Terapkan</button>'+btn('Reset','v71Reset',{},'')+'</form>';
}
function v71Metrics(page,d){
 const counts=d.counts||{},m=V71_PAGES[page],tone=['mint','cream','peach','mint','cream','peach'];
 return '<div class="v71-kpi-grid">'+m.states.map(([k,label],idx)=>'<button class="v71-filter-card v71-tint-'+tone[idx%tone.length]+(V71.state===k?' selected':'')+'" data-act="v71Status" data-state="'+esc(k)+'" aria-pressed="'+String(V71.state===k)+'"><span>'+esc(label)+'</span><strong>'+Number(counts[k]||0)+'</strong><small>Lihat perjalanan</small></button>').join('')+'</div>';
}
function v71TitleRow(r){return '<strong>'+esc(r.title||r.destination)+'</strong><span class="muted">'+esc(r.destination+' · '+r.unit)+'</span>'+(r.number?'<span class="muted">'+esc(r.number)+'</span>':'');}
function v71DateRow(r){return esc(r.start)+' – '+esc(r.end)+'<span class="muted">'+esc(r.participants)+' peserta</span>';}
function v71LinkButton(r,section,label,cls='sm'){return btn(label,'v71Open',{id:r.id,section},cls);}
function v71Rows(page,rows){
 if(page==='planning')return table(['Kegiatan / unit','Periode','Rencana','Tujuan / anggaran','Status','Aksi'],rows.map(r=>[v71TitleRow(r),v71DateRow(r),esc(rp(r.estimated)),esc(r.destinations)+' lokasi · '+esc(r.sources)+' sumber',badge(r.status),btn('Buka','open',{id:r.id},'sm primary')+v71LinkButton(r,'itinerary','Tujuan')+v71LinkButton(r,'allocation','Anggaran')]));
 if(page==='spjCenter')return table(['Kegiatan / unit','Periode','Checklist','Laporan','Status / tenggat','Aksi'],rows.map(r=>[v71TitleRow(r),v71DateRow(r),'<strong>'+esc(r.checkReady)+' / '+esc(r.checkTotal)+'</strong><span class="muted">'+esc(r.missing.slice(0,2).join('; ')+(r.missing.length>2?' …':''))+'</span>',v71Badge(v71StateLabel('reports',r.reportState),r.reportState==='MISSING'?'warn':'good'),badge(r.status)+(r.lateDays?v71Badge(r.lateDays+' hari kerja lewat','warn'):''),btn('Checklist','openChecklist',{id:r.id},'sm primary')+btn('Realisasi','openActual',{id:r.id},'sm')+v71LinkButton(r,'report','Laporan')]));
 if(page==='reports')return table(['Kegiatan / unit','Periode','Laporan','File terakhir','Status perjalanan','Aksi'],rows.map(r=>[v71TitleRow(r),v71DateRow(r),v71Badge(v71StateLabel(page,r.reportState),r.reportState==='MISSING'?'warn':'good')+'<span class="muted">'+r.reportCount+' file</span>',r.reportLatest?esc(r.reportLatest.name):'—',badge(r.status),v71LinkButton(r,'report','Buka laporan','sm primary')+(r.reportLatest?btn('Unduh terakhir','download',{id:r.reportLatest.id},'sm')+btn('Salin link','v7Link',{id:r.reportLatest.id},'sm'):'')]));
 if(page==='reviewCenter')return table(['Kegiatan / unit','Periode','Laporan','Evaluasi','Nilai','Aksi'],rows.map(r=>[v71TitleRow(r),v71DateRow(r),v71Badge(v71StateLabel('reports',r.reportState),r.reportState==='MISSING'?'warn':'good'),v71Badge(v71StateLabel(page,r.reviewState),r.reviewState==='CURRENT'?'good':r.reviewState==='STALE'?'warn':'neutral'),r.score===null?'—':esc(r.score)+'/100',v71LinkButton(r,'review','Buka review','sm primary')+v71LinkButton(r,'report','Laporan')]));
 if(page==='followupCenter')return table(['Kegiatan / unit','Penanggung jawab','Target','Status','Evaluasi','Aksi'],rows.map(r=>[v71TitleRow(r),esc(r.followOwner||'—'),esc(r.followDue||'—'),v71Badge(v71StateLabel(page,r.followState),r.followState==='DONE'?'good':r.followLate?'warn':'neutral')+(r.followLate?v71Badge('Lewat target','warn'):''),v71Badge(v71StateLabel('reviewCenter',r.reviewState),r.reviewState==='CURRENT'?'good':'neutral'),v71LinkButton(r,'follow','Buka tindak lanjut','sm primary')]));
 return table(['Kegiatan / unit','Periode','Status','Laporan','Evaluasi','Aksi'],rows.map(r=>[v71TitleRow(r),v71DateRow(r),badge(r.status),v71Badge(v71StateLabel('reports',r.reportState),r.reportState==='MISSING'?'warn':'good'),v71Badge(v71StateLabel('reviewCenter',r.reviewState),r.reviewState==='CURRENT'?'good':'neutral'),btn('Lihat arsip','v71ArchiveOpen',{id:r.id},'sm primary')]));
}
function v71Analytics(d){
 const z=d.summary||{},pct=(a,b)=>b?Math.round(a/b*100):0;
 const month=z.monthly||[],max=Math.max(1,...month.map(x=>x.trips));
 const bars=month.map(x=>'<div class="v71-month"><div class="v71-colbars"><span class="v71-bar-t" style="--v71-h:'+Math.round(x.trips/max*100)+'%" title="'+esc(x.trips+' penugasan')+'"></span><span class="v71-bar-r" style="--v71-h:'+Math.round(x.reports/max*100)+'%" title="'+esc(x.reports+' laporan')+'"></span><span class="v71-bar-e" style="--v71-h:'+Math.round(x.reviews/max*100)+'%" title="'+esc(x.reviews+' evaluasi')+'"></span></div><small>'+esc(mo[x.month-1].slice(0,3))+'</small><span class="v71-chart-count">'+x.trips+'</span></div>').join('');
 return '<div class="v71-kpi-grid">'+v71Kpi('Perjalanan selesai periode pelaksanaan',z.performed||0,'Disetujui / SPJ / selesai','mint')+v71Kpi('Cakupan laporan',pct(z.reports,z.performed)+'%',(z.reports||0)+' dari '+(z.performed||0)+' perjalanan','cream')+v71Kpi('Evaluasi mutakhir',pct(z.reviews,z.performed)+'%',(z.reviews||0)+' mutakhir · '+(z.stale||0)+' perlu review ulang','peach')+v71Kpi('Rata-rata nilai',z.average===null||z.average===undefined?'—':z.average+'/100',(z.scored||0)+' evaluasi dengan nilai','mint')+'</div>'+
 '<div class="v71-analysis-grid">'+panel('Tren berdasarkan bulan mulai perjalanan','<div class="v71-legend"><span><i></i>Penugasan</span><span><i></i>Laporan tersedia*</span><span><i></i>Evaluasi mutakhir*</span></div><div class="v71-chart" role="img" aria-label="Grafik jumlah penugasan, laporan dan evaluasi per bulan">'+bars+'</div><p class="muted">*Berdasarkan perjalanan yang telah selesai periode pelaksanaan; bukan tanggal file diunggah. Perjalanan batal dikecualikan.</p>')+panel('Pengendalian pekerjaan','<div class="v71-ring" style="--v71-pct:'+pct(z.reviews,z.performed)+'%"><div><strong>'+pct(z.reviews,z.performed)+'%</strong><small>Evaluasi mutakhir</small></div></div><div class="v71-counter-list"><span>SPJ lewat pengingat</span><b>'+Number(z.spjLate||0)+'</b><span>Tindak lanjut terbuka / proses</span><b>'+Number(z.followOpen||0)+'</b><span>Tindak lanjut selesai</span><b>'+Number(z.followDone||0)+'</b></div>')+'</div>'+
 panel('Ringkasan per unit',btn('Unduh CSV ringkasan','v71ExportAnalytics',{},'sm')+table(['Unit','Penugasan','Periode selesai','Laporan','Review mutakhir','Perlu review ulang','Rata-rata'],(z.byUnit||[]).map(g=>[esc(g.unit),g.trips,g.performed,g.reports,g.reviews,g.stale,g.average===null?'—':esc(g.average)])));
}
function v71ArchivePanel(d){
 if(!d.canSnapshot)return '<div class="notice">Tampilan baca-saja tahun sebelumnya. Akses snapshot terpisah dikelola pemilik sistem.</div>';
 return panel('Snapshot arsip terpisah','<p class="muted">Snapshot hanya dibuat untuk tahun sebelum tahun aktif jika semua transaksi selesai atau batal. Data dan tautan Drive asal tidak dihapus atau dipindah. Izin Drive tetap berlaku.</p>'+
 (d.canCreateSnapshot?btn('Buat snapshot tahun '+d.year,'v71Snapshot',{},'primary'):v71Badge('Tahun belum siap / tidak ada data','warn'))+
 table(['Waktu snapshot','Spreadsheet arsip'],(d.snapshots||[]).map(a=>[esc(a.time),'<a href="'+esc(a.url)+'" target="_blank" rel="noopener noreferrer">Buka snapshot ↗</a>'])));
}
function v71RenderData(page,d){
 const m=V71_PAGES[page];
 if(page==='yearArchive'&&d.year===null)return panel('Belum ada arsip','<p>Tidak ada perjalanan tahun sebelum '+esc(d.activeYear)+' dalam cakupan akun.</p>');
 if(page==='travelAnalytics')return v71Filters(page,d)+v71Analytics(d);
 return v71Metrics(page,d)+(page==='yearArchive'?v71ArchivePanel(d):'')+v71Filters(page,d)+
 panel('Daftar '+(m.mode==='plan'?'rencana / pengajuan':'perjalanan'),v71Rows(page,d.rows||[])+
 '<div class="list-controls"><span>'+esc(d.total)+' hasil · Halaman '+esc(d.page)+' dari '+esc(d.pages)+'</span><div class="toolbar">'+(d.page>1?btn('‹ Sebelumnya','v71Page',{delta:-1},'sm'):'')+(d.page<d.pages?btn('Berikutnya ›','v71Page',{delta:1},'sm'):'')+'</div></div>');
}
function v71ImportPage(){
 if(!role('ADMIN','OPERATOR'))return heading('Import data massal','Akses admin atau operator diperlukan.');
 return '<div class="v71-workspace"><section class="v71-module-head"><div class="v71-head-icon">'+v71Glyph('importCenter')+'</div><div class="v71-head-text"><div class="v71-scope">TA '+esc(S.data.year)+'</div><h1>Import data massal</h1><p>Masukkan data dari Excel tanpa membuat transaksi ganda.</p></div></section>'+
 '<div class="v71-import-grid">'+panel('Pengajuan perjalanan kolektif','<p>Kelompokkan peserta memakai ref yang sama. Data menjadi draft dan mengikuti persetujuan biasa.</p>'+btn('Unduh format CSV','v7Template',{kind:'trip'},'')+btn('Import pengajuan','v7OpenImport',{kind:'trip'},'primary'))+(role('ADMIN')?panel('Master anggaran','<p>Impor pagu kegiatan dan komponen biaya. Sesuaikan dengan DPA resmi.</p>'+btn('Unduh format CSV','v7Template',{kind:'budget'},'')+btn('Import anggaran','v7OpenImport',{kind:'budget'},'primary')):'')+'</div>'+
 panel('Referensi pengisian','<p>Gunakan ID yang benar dan tanggal berbentuk YYYY-MM-DD. XLSX atau CSV maksimal 1 MB; pratinjau terlebih dahulu sebelum menyimpan. Tidak ada persetujuan otomatis.</p>'+btn('Unduh referensi ID kegiatan, pegawai, dan tarif','v71RefExport',{},'')+btn('Lihat daftar pengajuan','nav',{page:'trips'},'') )+'</div>';
}
async function v71Action(a,b){
 if(a==='v71Reload'){await v71Load();return;}
 if(a==='v71Reset'){V71.query='';V71.unit='';V71.state='';V71.page=1;await v71Load();return;}
 if(a==='v71Status'){V71.state=V71.state===b.dataset.state?'':b.dataset.state;V71.page=1;await v71Load();return;}
 if(a==='v71Page'){V71.page+=Number(b.dataset.delta);await v71Load();return;}
 if(a==='v71Open'){v71Pending={id:b.dataset.id,section:b.dataset.section};await openTrip(b.dataset.id,'workspace');return;}
 if(a==='v71Focus'){v71Focus(b.dataset.section);return;}
 if(a==='v71Control'){await navTo('control');V615.view='issues';V615.page=1;v615Reset();v615Paint();v615AfterRender();return;}
 if(a==='v71ArchiveOpen'){
  const d=await call('v71ArchiveDetail',{id:b.dataset.id}),t=d.trip;S.detail=null;
  modal('Arsip '+t.year+' — baca saja',panel(t.title,'<p>'+esc(t.destination+' · '+t.unit+' · '+t.start+' – '+t.end)+'</p>'+badge(t.status))+panel('Peserta dan biaya',table(['Nama','Unit','Estimasi','Realisasi'],d.participants.map(r=>[esc(r.name),esc(r.unit),esc(rp(r.estimated)),r.actual===null?'—':esc(rp(r.actual))])))+panel('Dokumen arsip',table(['Berkas','Jenis','Tanggal','Aksi'],d.files.map(f=>[esc(f.name),esc(f.kind),esc(f.created),btn('Unduh','download',{id:f.id},'sm')+btn('Salin link','v7Link',{id:f.id},'sm')])))+panel('Evaluasi',d.review?'<p>'+esc(d.review.note)+'</p><p>'+esc(d.review.recommendation||'')+'</p>'+v71Badge(d.review.stale?'Perlu review ulang':'Mutakhir'): '<p>Belum ada evaluasi.</p>')+panel('Tindak lanjut',d.followup?'<p>'+esc(d.followup.state+' · '+d.followup.owner+' · '+d.followup.due)+'</p><p>'+esc(d.followup.note)+'</p>':'Belum tercatat.'));
  return;
 }
 if(a==='v71Snapshot'){
  if(!V71.data?.canCreateSnapshot)return;
  const y=V71.data.year;if(!await confirmBox('Buat snapshot arsip tahun '+y+'? Data asal tetap dipertahankan. Akses spreadsheet privat mengikuti izin pemilik.',{accept:'Buat snapshot'}))return;
  await call('v71Snapshot',{year:y,confirm:true});toast('Snapshot arsip dibuat.');await v71Load();return;
 }
 if(a==='v71ExportAnalytics'){
  if(!V71.data)return;v615Csv([['unit','penugasan','periode_selesai','laporan','review_mutakhir','review_ulang','rata_rata'],...(V71.data.summary.byUnit||[]).map(g=>[g.unit,g.trips,g.performed,g.reports,g.reviews,g.stale,g.average])],'ANALITIK_ESPPD_'+V71.data.year+'.csv');return;
 }
 if(a==='v71RefExport'){
  const m=S.data.master,rows=[['jenis','id','nama','unit_atau_wilayah','kode_atau_jenis'],...m.activities.map(x=>['activityId',x.id,x.name,x.unit,x.code]),...(S.data.participantDirectory||[]).map(x=>['employeeId',x.id,x.name,x.unit,x.position]),...m.rates.map(x=>['rateId',x.id,x.destination,x.destination,x.type])];v615Csv(rows,'REFERENSI_IMPORT_'+S.data.year+'.csv');return;
 }
}
async function v71Submit(){
 const next=$('v71Year')?.value||null;
 if(next&&Number(next)!==Number(V71.year)){V71.unit='';V71.state='';}else{V71.unit=$('v71Unit')?.value||'';V71.state=$('v71State')?.value||'';}
 V71.year=next?Number(next):null;V71.query=$('v71Query')?.value.trim()||'';V71.page=1;await v71Load();
}
function v71Motion(){
 const id='ESPPD_UI_MOTION_V71';let v='auto';try{v=localStorage.getItem(id)==='off'?'off':'auto';}catch(e){}
 const el=$('v71Motion');function apply(value){v=value==='off'?'off':'auto';document.documentElement.dataset.v71Motion=v;if(el)el.value=v;try{localStorage.setItem(id,v);}catch(e){}}
 apply(v);el?.addEventListener('change',e=>apply(e.target.value));$('v610PrefsReset')?.addEventListener('click',()=>apply('auto'));
}

init();
