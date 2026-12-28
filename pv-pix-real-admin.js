'use strict';
(()=>{
 const $=id=>document.getElementById(id),status=$('pvRealStatus'),tbody=$('pvRealOrders');
 const api=action=>window.meritAPI('admin/pix-real',{action});
 const money=new Intl.NumberFormat('pt-BR',{style:'currency',currency:'BRL'});
 const date=v=>v?String(v).split('-').reverse().join('/'):'—';
 const labels={creating:'Criação em conferência',pending:'Aguardando Pix',approved:'Confirmado',terminal:'Encerrado sem pagamento',review:'REVISÃO MANUAL'};
 async function check(){const btn=$('pvRealCheck');btn.disabled=true;status.textContent='Verificando credenciais…';
  try{const r=await api('check');status.textContent=r.seller_candidate&&!r.seller_verified?'Conta encontrada. User ID: '+r.seller_candidate+' — cadastre no Supabase como MP_PROD_USER_ID e verifique novamente.':!r.configured?'Produção não configurada. Nenhum Pix real disponível.':!r.seller_verified?'Conta recebedora não verificada. Não ative.':r.enabled?'Produção habilitada. Conta recebedora verificada.':'Conta recebedora verificada; Pix real ainda desativado.';}
  catch(e){status.textContent=e.message;}finally{btn.disabled=false;}}
 async function list(){const btn=$('pvRealList');btn.disabled=true;
  try{const r=await api('list');tbody.replaceChildren();for(const o of r.orders){const tr=document.createElement('tr');for(const x of [o.student_label,money.format(o.amount_cents/100),date(o.valid_until),labels[o.state]||o.state,o.confirmed_at?new Date(o.confirmed_at).toLocaleString('pt-BR',{timeZone:'America/Sao_Paulo'}):'—',o.provider_order_id||'—']){const td=document.createElement('td');td.textContent=x;tr.append(td);}tbody.append(tr);}if(!r.orders.length){const tr=document.createElement('tr'),td=document.createElement('td');td.colSpan=6;td.textContent='Nenhuma cobrança registrada.';tr.append(td);tbody.append(tr);}status.textContent=r.orders.length+' cobrança(s) mais recente(s). '+(r.enabled?'Produção habilitada.':'Produção não habilitada.');}
  catch(e){status.textContent=e.message;}finally{btn.disabled=false;}}
 $('pvRealCheck').addEventListener('click',check);$('pvRealList').addEventListener('click',list);
 document.querySelector('[data-view=commercial]').addEventListener('click',list);
})();
