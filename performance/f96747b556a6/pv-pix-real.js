'use strict';
(()=>{
 const $=id=>document.getElementById(id),panel=$('pvPixReal'),form=$('pvPixRealForm'),order=$('pvPixRealOrder'),check=$('pvPixRealCheck');
 const legacy=$('pvManualPayment');if(legacy)legacy.hidden=true;
 let busy=false,available=false,availabilityKnown=false,active=false,code='',terms=null;
 const money=new Intl.NumberFormat('pt-BR',{style:'currency',currency:'BRL'});
 const api=(action,data={})=>window.meritAPI('play/pix-real',{action,...data});
 const msg=text=>$('pvPixRealStatus').textContent=text;
 const date=v=>String(v||'').split('-').reverse().join('/');
 const labels={creating:'Cobrança em preparação. Consulte novamente; não pague outra cobrança.',pending:'Aguardando a confirmação do Pix.',approved:'Pagamento confirmado. Voltando ao jogo…',terminal:'Cobrança encerrada sem confirmação. Você pode gerar outra.',review:'Cobrança em revisão. Procure a administração antes de pagar novamente.'};
 function clearPayment(){
  code='';$('pvPixRealCopy').hidden=true;
  const img=$('pvPixRealQR');img.hidden=true;img.removeAttribute('src');
  const ticket=$('pvPixRealTicket');ticket.hidden=true;ticket.removeAttribute('href');
 }
 function render(data){
  panel.hidden=false;
  clearPayment();
  if(!data||data.state==='none'){
   active=false;form.hidden=!available;order.hidden=true;
   msg(available?'Gere uma cobrança individual para esta conta.':'O pagamento pelo Mercado Pago está temporariamente indisponível. Consulte novamente.');
   return;
  }
  const open=['creating','pending','review'].includes(data.state);
  active=open;
  if(data.state==='approved'&&data.confirmed){form.hidden=true;msg(labels.approved);location.reload();return;}
  form.hidden=!(available&&(!open||data.state==='creating'));
  order.hidden=!open;
  $('pvPixRealTerms').textContent=money.format(data.amount_cents/100)+' · acesso até '+date(data.valid_until);
  code=data.state==='pending'?data.pix_code||'':'';
  $('pvPixRealCopy').hidden=!code;
  const img=$('pvPixRealQR');img.hidden=!(data.state==='pending'&&data.qr_base64);
  if(!img.hidden)img.src='data:image/png;base64,'+data.qr_base64;
  const ticket=$('pvPixRealTicket');
  try{const u=new URL(data.ticket_url);if(data.state==='pending'&&u.protocol==='https:'&&['mercadopago.com.br','www.mercadopago.com.br'].includes(u.hostname)){ticket.href=u.href;ticket.hidden=false;}}catch{}
  msg(labels[data.state]||'Consulte a administração.');
 }
 function setBusy(value){busy=value;check.disabled=value;$('pvPixRealCreate').disabled=value;}
 async function poll(){
  if(busy||!active)return;setBusy(true);
  try{render(await api('status'));}catch(e){msg(e.message||'Aguarde e consulte novamente; não faça outro pagamento.');}
  finally{setBusy(false);}
 }
 async function init(){
  if(busy)return;setBusy(true);panel.hidden=false;form.hidden=true;
  msg('Consultando Mercado Pago…');
  try{
   const [a,t]=await Promise.all([api('availability'),window.meritAPI('play/commercial-status',{})]);available=!!a.enabled;availabilityKnown=true;terms=t;
   if(t.state!=='expired'){location.reload();return;}
   if(Number.isInteger(t.price_cents))$('pvCommercialPrice').textContent=money.format(t.price_cents/100);
   if(a.has_open){active=true;render(await api('status'));}
   else render({state:'none'});
  }catch{availabilityKnown=false;available=false;form.hidden=true;order.hidden=true;clearPayment();msg('Não foi possível verificar a cobrança no Mercado Pago. Consulte novamente antes de fazer qualquer pagamento.');}
  finally{setBusy(false);}
 }
 form.addEventListener('submit',async e=>{
  e.preventDefault();if(busy||!available||!terms||!form.reportValidity())return;
  if(!confirm('Gerar Pix de '+money.format(terms.price_cents/100)+' com acesso até '+date(terms.suggested_paid_until)+'? O pagamento é único.'))return;
  setBusy(true);active=true;form.hidden=true;clearPayment();msg('Gerando cobrança…');
  try{render(await api('create',{email:$('pvPixRealEmail').value.trim(),amount_cents:terms.price_cents,valid_until:terms.suggested_paid_until}));}
  catch(e){msg(e.message||'Não foi possível gerar. Consulte antes de tentar novamente.');order.hidden=false;$('pvPixRealTerms').textContent='Confira se a cobrança foi criada.';}
  finally{setBusy(false);}
 });
 $('pvPixRealCopy').addEventListener('click',async()=>{if(!code)return;try{await navigator.clipboard.writeText(code);msg('Código Pix copiado.');}catch{msg('Abra o pagamento no Mercado Pago para copiar o código.');}});
 check.addEventListener('click',()=>{if(!availabilityKnown||!active){void init();return;}void poll();});
 window.addEventListener('pv-commercial-lock',()=>void init());
 setInterval(()=>{if(!document.hidden&&active)void poll();},20000);
})();
