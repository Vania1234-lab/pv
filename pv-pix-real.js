'use strict';
(()=>{
 const $=id=>document.getElementById(id),panel=$('pvPixReal'),form=$('pvPixRealForm'),manual=$('pvManualPayment');
 let busy=false,available=false,availabilityKnown=false,active=false,code='',terms=null;
 const money=new Intl.NumberFormat('pt-BR',{style:'currency',currency:'BRL'});
 const api=(action,data={})=>window.meritAPI('play/pix-real',{action,...data});
 const msg=text=>$('pvPixRealStatus').textContent=text;
 const date=v=>String(v||'').split('-').reverse().join('/');
 const labels={creating:'Cobrança em preparação. Consulte novamente; não pague outra cobrança.',pending:'Aguardando a confirmação do Pix.',approved:'Pagamento confirmado. Voltando ao jogo…',terminal:'Cobrança encerrada sem confirmação. Você pode gerar outra.',review:'Cobrança em revisão. Procure a administração antes de pagar novamente.'};
 function render(data){
  if(!data||data.state==='none'){active=false;manual.hidden=false;form.hidden=!available;$('pvPixRealOrder').hidden=true;return;}
  const open=['creating','pending','review'].includes(data.state);
  active=open;manual.hidden=open;panel.hidden=!available&&!open;
  if(data.state==='approved'&&data.confirmed){msg(labels.approved);location.reload();return;}
  form.hidden=!(available&&(!open||data.state==='creating'));
  $('pvPixRealOrder').hidden=!open;
  $('pvPixRealTerms').textContent=money.format(data.amount_cents/100)+' · acesso até '+date(data.valid_until);
  code=data.state==='pending'?data.pix_code||'':'';
  $('pvPixRealCopy').hidden=!code;
  const img=$('pvPixRealQR');img.hidden=!(data.state==='pending'&&data.qr_base64);
  if(!img.hidden)img.src='data:image/png;base64,'+data.qr_base64;else img.removeAttribute('src');
  const ticket=$('pvPixRealTicket');ticket.hidden=true;ticket.removeAttribute('href');
  try{const u=new URL(data.ticket_url);if(data.state==='pending'&&u.protocol==='https:'&&['mercadopago.com.br','www.mercadopago.com.br'].includes(u.hostname)){ticket.href=u.href;ticket.hidden=false;}}catch{}
  msg(labels[data.state]||'Consulte a administração.');
 }
 async function poll(){
  if(busy||!active)return;busy=true;
  try{render(await api('status'));}catch(e){msg(e.message||'Aguarde e consulte novamente; não faça outro pagamento.');}
  finally{busy=false;}
 }
 async function init(){
  if(busy)return;busy=true;
  try{
   const [a,t]=await Promise.all([api('availability'),window.meritAPI('play/commercial-status',{})]);available=!!a.enabled;availabilityKnown=true;terms=t;
   panel.hidden=!available&&!a.has_open;
   form.hidden=!available;manual.hidden=!!a.has_open;
   if(a.has_open){active=true;render(await api('status'));}
   else if(available)msg('Gere uma cobrança individual para esta conta.');
  }catch{availabilityKnown=false;panel.hidden=false;form.hidden=true;manual.hidden=true;$('pvPixRealOrder').hidden=false;msg('Não foi possível verificar a cobrança. Consulte novamente antes de fazer qualquer pagamento.');}
  finally{busy=false;}
 }
 form.addEventListener('submit',async e=>{
  e.preventDefault();if(busy||!available||!terms||!form.reportValidity())return;
  if(!confirm('Gerar Pix de '+money.format(terms.price_cents/100)+' com acesso até '+date(terms.suggested_paid_until)+'? O pagamento é único.'))return;
  busy=true;active=true;manual.hidden=true;$('pvPixRealCreate').disabled=true;msg('Gerando cobrança…');
  try{render(await api('create',{email:$('pvPixRealEmail').value.trim(),amount_cents:terms.price_cents,valid_until:terms.suggested_paid_until}));}
  catch(e){msg(e.message||'Não foi possível gerar. Consulte antes de tentar novamente.');$('pvPixRealOrder').hidden=false;$('pvPixRealTerms').textContent='Confira se a cobrança foi criada.';}
  finally{busy=false;$('pvPixRealCreate').disabled=false;}
 });
 $('pvPixRealCopy').addEventListener('click',async()=>{if(!code)return;try{await navigator.clipboard.writeText(code);msg('Código Pix copiado.');}catch{msg('Abra o pagamento no Mercado Pago para copiar o código.');}});
 $('pvPixRealCheck').addEventListener('click',()=>{if(!availabilityKnown){void init();return;}active=true;void poll();});
 window.addEventListener('pv-commercial-lock',()=>void init());
 setInterval(()=>{if(!document.hidden&&active)void poll();},20000);
})();
