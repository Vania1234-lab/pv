'use strict';
(() => {
 const $=id=>document.getElementById(id);
 const panel=$('pvCommercial'),notice=$('pvTrialNotice');
 let current=null,busy=false,active=false,locked=false;
 const price=new Intl.NumberFormat('pt-BR',{style:'currency',currency:'BRL'});
 const api=()=>window.meritAPI('play/commercial-status',{});
 const date=v=>v?new Intl.DateTimeFormat('pt-BR',{timeZone:'America/Sao_Paulo',dateStyle:'short'}).format(new Date(v+'T12:00:00-03:00')):'';
 function statusText(msg){$('pvCommercialFeedback').textContent=msg;}
 function hideGame(){
  window.dispatchEvent(new Event('pv-commercial-lock'));
  panel.hidden=false;notice.hidden=true;
 }
 function render(data){
  current=data;
  $('pvCommercialPrice').textContent=Number.isInteger(data.price_cents)?price.format(data.price_cents/100):'Consulte';
  $('pvCommercialHeading').textContent=data.paid_until||data.education_valid_until?'Sua licença terminou!':'Sua demonstração terminou!';
  $('pvCommercialValidity').textContent=data.suggested_paid_until?'Acesso até '+date(data.suggested_paid_until):'Validade informada pela administração.';
  const pix=String(data.pix_key||'').trim(),whatsapp=String(data.whatsapp||'');
  $('pvCommercialPixDisplay').textContent=pix||'Chave Pix ainda não informada.';
  $('pvCopyPix').disabled=!pix;
  $('pvSendWhats').disabled=!/^[1-9][0-9]{9,14}$/.test(whatsapp);
 }
 async function refresh(manual=false){
  if(busy)return;busy=true;
  try{
   const data=await api();
   if(data.state==='expired'){
    if(!locked){locked=true;hideGame();}
    render(data);if(manual)statusText('O acesso ainda não foi liberado.');
   }else if(locked){
    statusText('Acesso liberado! Retornando ao jogo…');
    location.reload();
   }else{
    notice.hidden=data.state!=='trial'||data.remaining_days>3;
    if(!notice.hidden)notice.textContent=data.remaining_days===1?'Último dia da demonstração.':data.remaining_days+' dias restantes de demonstração.';
   }
  }catch(error){
   if(locked&&manual)statusText(error.message||'Não foi possível consultar seu acesso.');
  }finally{busy=false;}
 }
 function lock(){
  if(!locked){locked=true;current=null;hideGame();statusText('Consultando condições de acesso…');}
  void refresh();
 }
 $('pvCopyPix').addEventListener('click',async()=>{
  const key=String(current?.pix_key||'').trim();if(!key)return;
  try{
   if(navigator.clipboard?.writeText)await navigator.clipboard.writeText(key);
   else{
    const el=document.createElement('textarea');el.value=key;el.style.position='fixed';el.style.opacity='0';document.body.append(el);el.select();
    const ok=document.execCommand('copy');el.remove();if(!ok)throw new Error('copy');
   }
   statusText('Chave Pix copiada!');
  }catch{statusText('Não foi possível copiar automaticamente. Selecione a chave exibida e copie.');}
 });
 $('pvSendWhats').addEventListener('click',()=>{
  const number=String(current?.whatsapp||'');
  if(!/^[1-9][0-9]{9,14}$/.test(number))return;
  const msg='Olá! Quero liberar meu acesso ao PV Game. Meu login é '+String(current.login||'')+'. Vou anexar o comprovante Pix.';
  window.open('https://wa.me/'+number+'?text='+encodeURIComponent(msg),'_blank','noopener,noreferrer');
 });
 $('pvCheckPayment').addEventListener('click',()=>refresh(true));
 $('pvCommercialExit').addEventListener('click',async()=>{try{await window.meritAPI('logout',{});}catch{}location.reload();});
 window.addEventListener('vila-commercial-expired',lock);
 window.pvCommercial=Object.freeze({start(){active=true;void refresh();},lock});
 setInterval(()=>{if(active||locked)void refresh();},30000);
 document.addEventListener('visibilitychange',()=>{if(!document.hidden&&(active||locked))void refresh();});
})();
