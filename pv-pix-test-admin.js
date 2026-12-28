"use strict";
(() => {
 const $=id=>document.getElementById(id);
 const check=$("pvPixCheck"),create=$("pvPixCreate"),status=$("pvPixStatus"),notice=$("pvPixNotice");
 let request=null,order=null,busy=false;
 function setBusy(value){busy=value;check.disabled=value;create.disabled=value;status.disabled=value||!order;}
 function describe(result){
  if(result.sandbox!==true||result.licenses_changed!==false)throw new Error("Resposta de teste inválida.");
  if(result.credential_verified){notice.textContent="Conexão com a conta de teste confirmada.";return;}
  if(!result.order_id)throw new Error("Identificador de teste ausente.");
  order=result.order_id;
  if(result.simulated_approved){notice.textContent="PIX FICTÍCIO CONFIRMADO. A regra de liberação seria acionada em produção. Nenhuma licença real foi alterada.";}
  else {notice.textContent="Ordem de teste criada/consultada. Situação: "+result.status+" / "+result.detail+". Aguarde e clique em Consultar confirmação.";}
 }
 async function action(kind){
   if(busy)return;
   setBusy(true);notice.textContent="Comunicando com o Mercado Pago…";
   try{
     if(kind==="create"){
       if(order){if(!confirm("Criar um novo pagamento fictício?")){notice.textContent="Teste anterior mantido.";return;}order=null;request=null;}
       // reuse same key if creation response was lost
       request ||= crypto.randomUUID();
     }
     const payload={action:kind};
     if(kind!=="check")payload.request_id=request;
     if(kind==="status")payload.order_id=order;
     describe(await window.meritAPI("admin/pix-test",payload));
   }catch(e){notice.textContent=e.message||"Erro no laboratório de teste.";}
   finally{setBusy(false);}
 }
 check.addEventListener("click",()=>action("check"));
 create.addEventListener("click",()=>action("create"));
 status.addEventListener("click",()=>action("status"));
})();
