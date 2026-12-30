/* PV Game V11: dashboard and history UI. Balances, grades and corrections are
   authoritative server responses; this module does not change wallet or progress. */
(() => {
  'use strict';
  const nf=new Intl.NumberFormat('pt-BR');
  const df=new Intl.DateTimeFormat('pt-BR',{dateStyle:'short',timeStyle:'short',timeZone:'America/Sao_Paulo'});
  const n=v=>Number.isFinite(Number(v))?Math.max(0,Number(v)):0;
  const fmt=v=>nf.format(n(v));
  const pct=(a,b)=>n(b)>0?Math.round(100*n(a)/n(b)):null;
  const validCredit=c=>c&&c.daily===16&&Number.isSafeInteger(c.available)&&c.available>=0&&Number.isSafeInteger(c.used_today)&&c.used_today>=0;
  const date=v=>v&&Number.isFinite(Date.parse(v))?df.format(new Date(v)):'Data não registrada';
  const el=(tag,text='',className='')=>{const x=document.createElement(tag);if(text!=='')x.textContent=text;if(className)x.className=className;return x;};
  const btn=(label,action,cls='')=>{const x=el('button',label,cls);x.type='button';x.addEventListener('click',action);return x;};
  const line=(label,value,cls='')=>{const x=el('div','','pv11-stat '+cls);x.append(el('span',label),el('strong',value));return x;};
  function creditPanel(credit,{refresh,history}={}){
    const section=el('section','','pv11-credit');
    section.setAttribute('aria-label','Créditos de questões');
    section.append(el('h3','Créditos da escola'));
    if(validCredit(credit)){
      const grid=el('div','','pv11-credit-grid');
      grid.append(line('Disponíveis',fmt(credit.available),'pv11-credit-remaining'),line('Usadas hoje',fmt(credit.used_today)),line('Créditos por dia','+16'));
      section.append(grid,el('p','Os créditos não usados acumulam. A segunda tentativa é gratuita.','pv11-credit-note'));
      if(credit.available===0)section.append(el('p','Sem créditos para novas questões. Você ainda pode concluir uma segunda tentativa e consultar seu histórico.','pv11-credit-empty'));
    }else{
      section.append(el('p','Não foi possível confirmar seus créditos. A atualização V11 do servidor precisa estar ativa.','pv11-credit-empty'));
    }
    const actions=el('div','','pv11-actions');
    if(history)actions.append(btn('📊 Meu Desempenho',history,'primary'));
    if(refresh)actions.append(btn('↻ Atualizar créditos',refresh));
    if(actions.children.length)section.append(actions);
    return section;
  }
  function updateCredit(root,credit,callbacks){
    const current=root.querySelector('.pv11-credit');
    if(current)current.replaceWith(creditPanel(credit,callbacks));
  }
  function showSummary(root,data,subjects){
    const s=data.totals||{};
    const kpis=el('div','','pv11-kpis');
    const first=pct(s.correct_first,s.answered),final=pct(s.correct_final,s.completed);
    kpis.append(
      line('Questões respondidas',fmt(s.answered)),
      line('Acertos na 1ª tentativa',first===null?'—':first+'%','pv11-good'),
      line('Aproveitamento final',final===null?'—':final+'%','pv11-good'),
      line('Acertos finais',fmt(s.correct_final),'pv11-good'),
      line('Erros após 2 tentativas',fmt(s.incorrect),'pv11-bad'),
      line('Aguardando 2ª tentativa',fmt(s.pending)),
      line('Merit Coins conquistadas',fmt(s.coins),'pv11-coins')
    );
    root.append(kpis,el('p','O aproveitamento final considera apenas questões encerradas. O total de moedas vem das recompensas de desafios registradas no Banco.','pv11-note'));
    const graph=el('section','','pv11-graph');
    graph.append(el('h3','Desempenho por disciplina'));
    const legend=el('div','','pv11-legend');
    legend.append(el('span','■ Primeira tentativa','pv11-first-label'),el('span','■ Aproveitamento final','pv11-final-label'));
    graph.append(legend);
    for(const subject of subjects){
      const v=data.subjects?.[subject.key]||{};
      const row=el('div','','pv11-subject-stat');
      const head=el('div','','pv11-subject-head');
      head.append(el('strong',subject.icon+' '+subject.label),el('span',fmt(v.answered)+' respondidas'));
      row.append(head);
      for(const [label,pc,cls] of [['1ª tentativa',pct(v.correct_first,v.answered),'pv11-first'],['Final',pct(v.correct_final,v.completed),'pv11-final']]){
        const barrow=el('div','','pv11-bar-row');
        const track=el('div','','pv11-track');track.setAttribute('aria-label',label+': '+(pc===null?'sem dados':pc+'%'));
        const bar=el('div','',cls);bar.style.width=Math.min(100,pc??0)+'%';track.append(bar);
        barrow.append(el('span',label),track,el('strong',pc===null?'—':pc+'%'));
        row.append(barrow);
      }
      graph.append(row);
    }
    root.append(graph);
  }
  function status(h){
    if(!h.finished)return ['Aguardando 2ª tentativa','pv11-pending'];
    if(!h.correct)return ['Erro final','pv11-bad'];
    return [h.attempts===1?'Acertou na 1ª tentativa':'Acertou na 2ª tentativa','pv11-good'];
  }
  function historyItem(h,subjects){
    const [label,cls]=status(h);
    const subject=subjects.find(s=>s.key===h.subject)?.label||h.subject;
    const item=el('details','','pv11-history-item');
    const summary=el('summary');
    const row=el('div','','pv11-history-top'),tag=el('span',label,'pv11-tag '+cls);
    row.append(el('strong',subject+' · '+h.grade+'º ano'),tag);
    summary.append(row,el('span',typeof h.prompt==='string'?h.prompt:'Enunciado não disponível no histórico antigo.','pv11-prompt'),el('small',date(h.last_at)+' · '+h.attempts+' tentativa'+(h.attempts===1?'':'s')));
    item.append(summary);
    const body=el('div','','pv11-history-detail');
    const opts=Array.isArray(h.options)?h.options:[];
    if(opts.length){
      const list=el('ol','','pv11-options');
      for(let i=0;i<opts.length;i++){
        const row=el('li','','pv11-option');
        row.append(el('span',String.fromCharCode(65+i)+') '+String(opts[i])));
        const tags=el('div','','pv11-option-tags');
        if(h.first_choice===i)tags.append(el('span','Sua 1ª tentativa','pv11-attempt-tag'));
        if(h.second_choice===i)tags.append(el('span','Sua 2ª tentativa','pv11-attempt-tag'));
        if(h.finished&&h.correct_index===i){row.classList.add('pv11-option-correct');tags.append(el('span','✓ Gabarito','pv11-correct-tag'));}
        if(tags.children.length)row.append(tags);
        list.append(row);
      }
      body.append(list);
    }
    const attempts=el('div','','pv11-attempts');
    const chosen=(v)=>Number.isInteger(v)&&v>=0?(String.fromCharCode(65+v)+(opts[v]!==undefined?' — '+opts[v]:'')):'Alternativa não registrada';
    for(let i=1;i<=n(h.attempts);i++){
      const choice=i===1?h.first_choice:h.second_choice;
      const good=i===1?h.correct&&h.attempts===1:h.correct;
      const section=el('div','','pv11-attempt-detail');
      section.append(el('strong',i+'ª tentativa · '+(good?'Acerto':'Erro'),good?'pv11-good':'pv11-bad'),
        el('p',chosen(choice)),el('small',date(i===1?h.first_at:h.second_at)));
      attempts.append(section);
    }
    body.append(attempts);
    if(h.finished){
      if(Number.isInteger(h.correct_index))body.append(el('p','Resposta correta: '+chosen(h.correct_index),'pv11-answer-key'));
      else body.append(el('p','Gabarito não disponível para esta questão antiga.','pv11-note'));
      if(typeof h.explanation==='string'&&h.explanation.trim())body.append(el('h4','Explicação'),el('p',h.explanation,'pv11-explanation'));
      else body.append(el('p','Esta questão não tem explicação cadastrada.','pv11-note'));
    }else{
      body.append(el('p','O gabarito e a explicação serão liberados após encerrar as tentativas.','pv11-note'));
    }
    body.append(el('p',h.coins===null||h.coins===undefined?'Recompensa individual antiga não registrada. Consulte o total no painel.':'Merit Coins desta questão: '+fmt(h.coins),'pv11-reward'));
    if(h.legacy)body.append(el('p','Registro anterior à V11: alternativas erradas e datas podem não ter sido armazenadas.','pv11-note'));
    item.append(body);return item;
  }
  function selectField(label,values){
    const group=el('label','','pv11-field'),input=el('select');
    group.append(el('span',label));
    for(const [value,text] of values){const option=el('option',text);option.value=value;input.append(option);}
    group.append(input);return {group,input};
  }
  function dateField(label){
    const group=el('label','','pv11-field'),input=el('input');input.type='date';
    group.append(el('span',label),input);return {group,input};
  }
  function openPerformance({root,request,back,subjects,active}){
    const nav=el('div','','pv11-actions');
    nav.append(btn('← Mapa da escola',back));root.append(nav);
    const dashboard=el('div','','pv11-dashboard'),filters=el('form','','pv11-filters');
    const discipline=selectField('Disciplina',[['','Todas'],...subjects.map(s=>[s.key,s.label])]);
    const state=selectField('Resultado',[['all','Todos'],['correct','Acertos'],['incorrect','Erros finais'],['pending','2ª tentativa pendente']]);
    const from=dateField('De'),to=dateField('Até');
    filters.append(discipline.group,state.group,from.group,to.group);
    const filterActions=el('div','','pv11-actions');
    const apply=el('button','Filtrar histórico','primary');apply.type='submit';
    const clear=btn('Limpar filtros',()=>{filters.reset();load(0);});
    filterActions.append(apply,clear);filters.append(filterActions);
    const heading=el('h3','Histórico de questões');
    const notice=el('p','','pv11-note');notice.setAttribute('role','status');
    const list=el('div','','pv11-history-list'),paging=el('div','','pv11-pagination');
    root.append(dashboard,heading,filters,el('p','O filtro por data usa a última tentativa registrada, no horário de Brasília. Registros antigos sem data aparecem sem o filtro.','pv11-note'),notice,list,paging);
    let seq=0,applied={p_subject:null,p_status:'all',p_from:null,p_to:null};
    function load(offset,filter=true){
      const next=filter?{p_subject:discipline.input.value||null,p_status:state.input.value,p_from:from.input.value||null,p_to:to.input.value||null}:applied;
      if(next.p_from&&next.p_to&&next.p_from>next.p_to){notice.textContent='A data inicial não pode ser posterior à final.';return;}
      applied=next;const id=++seq;
      notice.textContent='Carregando seu desempenho…';apply.disabled=true;clear.disabled=false;
      list.replaceChildren();paging.replaceChildren();
      Promise.resolve().then(()=>request({...next,p_offset:offset})).then(data=>{
        if(id!==seq||!active())return;
        if(!data||!validCredit(data.school_credit)||!data.totals||!Array.isArray(data.history))throw new Error('O servidor ainda não retornou o desempenho da V11.');
        dashboard.replaceChildren(creditPanel(data.school_credit,{refresh:()=>load(offset,false)}));
        showSummary(dashboard,data,subjects);
        const total=n(data.filtered_count),size=Math.max(1,n(data.page_size));
        const start=total>0?offset+1:0,end=Math.min(total,offset+data.history.length);
        notice.textContent=total===0?'Nenhuma questão encontrada.':fmt(start)+'–'+fmt(end)+' de '+fmt(total)+' questões';
        for(const h of data.history)list.append(historyItem(h,subjects));
        if(total===0)list.append(el('p','Responda aos desafios da escola e volte aqui para acompanhar suas conquistas.','pv11-note'));
        if(offset>0){const prev=btn('← Anterior',()=>load(Math.max(0,offset-size),false));paging.append(prev);}
        if(offset+size<total)paging.append(btn('Próxima →',()=>load(offset+size,false)));
      }).catch(error=>{
        if(id!==seq||!active())return;
        notice.textContent='Não foi possível consultar o histórico. '+(error?.message||'Tente novamente.');
        paging.append(btn('Tentar novamente',()=>load(offset,false),'primary'));
      }).finally(()=>{if(id===seq&&active())apply.disabled=false;});
    }
    filters.addEventListener('submit',e=>{e.preventDefault();load(0);});
    load(0);
  }
  window.pvSchoolV11=Object.freeze({creditPanel,validCredit,updateCredit,openPerformance});
})();
