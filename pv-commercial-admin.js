'use strict';
(() => {
 const $=id=>document.getElementById(id),form=$('commercialSettings'),list=$('commercialStudents'),dialog=$('commercialStudentDialog');
 let config=null,students=[],licenses=new Map(),selected=null,requestId=0,educationBusy=false;
 const checked=new Set();let visible=[];
 const money=new Intl.NumberFormat('pt-BR',{style:'currency',currency:'BRL'});
 const dateOnly=v=>v?new Intl.DateTimeFormat('pt-BR',{timeZone:'America/Sao_Paulo',dateStyle:'short'}).format(new Date(v+'T12:00:00-03:00')):'—';
 const timestamp=v=>v?new Intl.DateTimeFormat('pt-BR',{timeZone:'America/Sao_Paulo',dateStyle:'short',timeStyle:'short'}).format(new Date(v)):'—';
 const status=(text)=>{$('commercialStatus').textContent=text;};
 const label={disabled:'Controle desligado',not_started:'Não iniciou',trial:'Demonstração',paid:'Pago',educational:'Educacional gratuita',expired:'Vencido'};
 function button(text,click){const b=document.createElement('button');b.type='button';b.textContent=text;b.addEventListener('click',click);return b;}
 function td(value){const cell=document.createElement('td');if(value instanceof Node)cell.append(value);else cell.textContent=String(value??'—');return cell;}
 function displayConfig(){
  form.elements.enabled.checked=!!config.enabled;form.elements.demo_days.value=config.demo_days;
  form.elements.price.value=(Number(config.price_cents)/100).toFixed(2);form.elements.pix_key.value=config.pix_key||'';
  form.elements.whatsapp.value=config.whatsapp||'';form.elements.paid_until_default.value=config.paid_until_default||'';
  $('commercialDefaultDate').textContent='Se deixar a data em branco, a validade sugerida será o último dia de fevereiro do ano seguinte ('+dateOnly(config.suggested_paid_until)+').';
  $('commercialMode').textContent=config.enabled?'Demonstrações e vencimentos ativos':'Controle comercial desligado';
 }
 function setSelection(){
  const shownSelected=visible.filter(id=>checked.has(id)).length,hiddenSelected=checked.size-shownSelected;
  $('eduSelected').textContent=checked.size+' aluno(s) selecionado(s)'+(hiddenSelected?' — '+hiddenSelected+' fora dos filtros atuais.':' — a seleção permanece ao alterar filtros.');
  $('eduSelectAll').disabled=educationBusy||visible.length===0;
  for(const id of ['eduGrant','eduRevoke'])$(id).disabled=educationBusy||checked.size===0;
 }
 function render(){
  const search=$('commercialSearch').value.toLowerCase().trim(),filter=$('commercialFilter').value,modality=$('commercialModality').value;
  visible=[];
  list.replaceChildren();
  for(const s of students){
   const l=licenses.get(s.id);const identity=(s.login_code||s.username||s.id).toUpperCase(),name=s.username||'';
   const educationActive=l?.education_active??s.education_active;
   const studentModality=educationActive===true||l?.state==='educational'?'educational':educationActive===false?'commercial':'unknown';
   if((search&&!(identity+' '+name+' '+(l?.institution||'')).toLowerCase().includes(search))
     ||(filter&&l?.state!==filter)||(modality&&studentModality!==modality))continue;
   visible.push(s.id);
   const tr=document.createElement('tr');const controls=document.createElement('div');controls.className='student-actions';
   controls.append(button('Gerenciar acesso',()=>open(s,l)));
   const cb=document.createElement('input');cb.type='checkbox';cb.checked=checked.has(s.id);cb.setAttribute('aria-label','Selecionar '+identity);cb.addEventListener('change',()=>{if(cb.checked)checked.add(s.id);else checked.delete(s.id);setSelection();});
   const education=window.pvLicenseSelector?window.pvLicenseSelector({...s,...l,education_suggested_until:s.education_suggested_until||config?.suggested_paid_until},async(action,until)=>{
    if(educationBusy)throw new Error('Aguarde a operação em andamento.');
    educationBusy=true;setSelection();
    try{const res=await window.meritAPI('admin/educational-access',{p_students:[s.id],p_action:action,p_institution:null,p_free_until:until});if(!res?.ok)throw new Error('Não foi possível confirmar a licença.');await load();status('Modalidade atualizada.');}
    finally{educationBusy=false;setSelection();}
   }):(l?.education_active?'Gratuito até '+dateOnly(l.education_valid_until):'Cobrar após demonstração');
   for(const cell of [identity+(name&&name.toUpperCase()!==identity?' — '+name:''),label[l?.state]||'—',l?.demo_started_at?timestamp(l.demo_started_at):'—',l?.state==='educational'?dateOnly(l.education_valid_until):l?.paid_until?dateOnly(l.paid_until):l?.expires_at?timestamp(l.expires_at):'—',l?.remaining_days??'—',controls,education,cb])tr.append(td(cell));
   list.append(tr);
  }
  $('commercialResultCount').textContent=visible.length+' de '+students.length+' aluno(s) — resultado dos filtros.';
  if(!list.children.length){const row=document.createElement('tr'),c=td('Nenhum aluno encontrado.');c.colSpan=8;row.append(c);list.append(row);}
  setSelection();
 }
 async function load(){
  const id=++requestId;status('Carregando configuração e licenças…');
  try{
   const [c,s,l]=await Promise.all([window.meritAPI('admin/commercial-settings',{}),window.meritAPI('admin/players',{}),window.meritAPI('admin/commercial-students',{})]);
   if(id!==requestId)return;config=c;students=s;licenses=new Map(l.map(x=>[x.id,x]));
   for(const id of checked)if(!licenses.has(id))checked.delete(id);displayConfig();if(!$('eduUntil').value)$('eduUntil').value=config.suggested_paid_until||'';render();status('');
  }catch(e){if(id===requestId)status('Não foi possível consultar o módulo comercial. Verifique a migração V12. '+e.message);}
 }
 form.addEventListener('submit',async event=>{
  event.preventDefault();const submit=form.querySelector('button[type=submit]');submit.disabled=true;
  const f=form.elements,pix=f.pix_key.value.trim(),whatsapp=f.whatsapp.value.replace(/\D/g,'');
  const value=Number(f.price.value),days=Number(f.demo_days.value);
  if(f.enabled.checked&&(!pix||!/^[1-9][0-9]{9,14}$/.test(whatsapp))){status('Informe Pix e WhatsApp com DDI antes de ativar.');submit.disabled=false;return;}
  if(f.enabled.checked&&!config?.enabled&&!confirm('Ativar demonstrações e vencimentos para todos os alunos? As contas existentes iniciarão a demonstração no próximo acesso ao jogo.')){submit.disabled=false;return;}
  try{
   config=await window.meritAPI('admin/commercial-settings',{p_config:{enabled:f.enabled.checked,demo_days:days,price_cents:Math.round(value*100),pix_key:pix,whatsapp,paid_until_default:f.paid_until_default.value||null}});
   displayConfig();await load();status('Configurações comerciais salvas.');
  }catch(e){status(e.message);}finally{submit.disabled=false;}
 });
 function open(s,l){
  selected=s;const f=$('commercialStudentForm').elements;f.days.value=l?.demo_days||config.demo_days;
  f.paid_until.value=l?.paid_until||config.paid_until_default||config.suggested_paid_until;
  f.free_until.value=l?.education_active?l.education_valid_until:config.paid_until_default||config.suggested_paid_until||'';
  $('eduStudentInfo').textContent=l?.education_valid_until?'Licença gratuita até '+dateOnly(l.education_valid_until)+(l.education_active?' (vigente)':' (vencida)'):'Sem licença educacional gratuita.';
  $('commercialStudentIdentity').textContent='Aluno: '+(s.login_code||s.username||s.id)+' · '+(label[l?.state]||'—');
  $('commercialStudentInfo').textContent=l?.paid_until?'Validade atual: '+dateOnly(l.paid_until):l?.demo_started_at?'Início da demonstração: '+timestamp(l.demo_started_at):'Demonstração ainda não iniciada.';
  $('commercialDemo').disabled=!!l?.paid_until;$('commercialStudentStatus').textContent='';dialog.showModal();
 }
 async function change(mode){
  if(!selected)return;const f=$('commercialStudentForm').elements;
  if(mode==='paid'&&!confirm('Confirma que verificou o pagamento deste aluno e deseja liberar até '+dateOnly(f.paid_until.value)+'?'))return;
  if(mode==='demo'&&!confirm('Alterar a duração da demonstração deste aluno? A contagem considera a data original de início, se já iniciou.'))return;
  const buttons=[...dialog.querySelectorAll('button')];buttons.forEach(b=>b.disabled=true);
  try{
   const result=await window.meritAPI('admin/commercial-student',{p_student:selected.id,p_action:mode,p_days:mode==='demo'?Number(f.days.value):null,p_paid_until:mode==='paid'?f.paid_until.value:null});
   licenses.set(selected.id,{...result,id:selected.id});render();dialog.close();status(mode==='paid'?'Pagamento registrado e acesso comercial liberado. O bloqueio manual do aluno continua independente.':'Duração da demonstração alterada.');
  }catch(e){$('commercialStudentStatus').textContent=e.message;}
  finally{buttons.forEach(b=>b.disabled=false);}
 }
 async function educationChange(action,individual=false){
  if(educationBusy)return;
  const ids=individual?(selected?[selected.id]:[]):[...checked];
  const f=$('commercialStudentForm').elements;
  const until=individual?f.free_until.value:$('eduUntil').value;
  const feedback=msg=>{if(individual)$('commercialStudentStatus').textContent=msg;else status(msg);};
  if(!ids.length||ids.length>500){feedback('Selecione de 1 a 500 alunos.');return;}
  if(action==='grant'&&!until){feedback('Informe a data de validade.');return;}
  const text=action==='grant'?'Liberar gratuitamente até '+dateOnly(until):'Retirar gratuidade e voltar às regras de cobrança';
  const hiddenCount=individual?0:ids.filter(id=>!visible.includes(id)).length;
  if(!confirm(text+' para '+ids.length+' aluno(s)?'+(hiddenCount?' Atenção: '+hiddenCount+' selecionado(s) estão fora dos filtros atuais.':'')+' Pagamentos e progresso não serão alterados.'))return;
  educationBusy=true;setSelection();
  const buttons=[...dialog.querySelectorAll('button')],previous=buttons.map(b=>b.disabled);
  buttons.forEach(b=>b.disabled=true);
  try{
   await window.meritAPI('admin/educational-access',{p_students:ids,p_action:action,p_institution:null,p_free_until:action==='grant'?until:null});
   checked.clear();if(individual)dialog.close();await load();status('Operação educacional concluída para '+ids.length+' aluno(s).');
  }catch(e){feedback(e.message);}
  finally{educationBusy=false;buttons.forEach((b,i)=>b.disabled=previous[i]);setSelection();}
 }
 $('eduSelectAll').addEventListener('click',()=>{visible.forEach(id=>checked.add(id));render();});
 $('eduClear').addEventListener('click',()=>{checked.clear();render();});
 for(const [id,action] of [['eduGrant','grant'],['eduRevoke','revoke'],['eduIndividualGrant','grant'],['eduIndividualRevoke','revoke']])$(id).addEventListener('click',()=>educationChange(action,id.startsWith('eduIndividual')));
 $('commercialStudentForm').addEventListener('submit',e=>e.preventDefault());
 $('commercialDemo').addEventListener('click',()=>change('demo'));
 $('commercialPaid').addEventListener('click',()=>change('paid'));
 $('commercialClose').addEventListener('click',()=>dialog.close());
 $('commercialReload').addEventListener('click',load);
 $('commercialSearch').addEventListener('input',render);$('commercialFilter').addEventListener('change',render);$('commercialModality').addEventListener('change',render);
 document.querySelector('[data-view=commercial]').addEventListener('click',load);
})();
