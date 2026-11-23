/* Week 12 controller. Shared course transport and receiver remain authoritative. */
const $=id=>document.getElementById(id), M=Week12Model;
const fmt=n=>(Math.round((n+1e-10)*100)/100).toFixed(2);
const COMPARISON_VERSION='2026-11-22-offers-v1';
const VERSION='2026-11-02-week12-learning-v1',KEY='fina3020_week12_learning_v1';
const VIEWS={example:1,practice:2,decision:3,waterfall:4,distribution:4,comparison:4,extension:4};
const view=new URLSearchParams(window.location.search||'').get('view'),demo=Object.hasOwn(VIEWS,view);
if(demo) FINA3020Utils.flushPending=async()=>0;
const FIELDS=['student-id-input','student-name-input','student-section-input','reflection-input','fl-slider','sub-slider','grant-slider','fl-slider-s3','sub-slider-s3','grant-slider-s3','realized-state','junior-input','junior-answer','probability','probability-s3'];
let transportNotice='';
let state={stage:1,maxStage:1,practiceIndex:0,attempts:{},answers:{},help:{},comparisonSeen:false,submissionId:null,deals:{},activeCase:''},busy=false;
const charts={};
const cases=['','-s3'];
const instruments=['fl','sub','grant'];
const packages={
 'keep-cash':{title:'Keep all cash',amounts:[0,0,0],description:'Offer no support'},
 guarantee:{title:'Small guarantee',amounts:[8,0,0],description:'Reserve $8M'},
 subsidy:{title:'Subsidy only',amounts:[0,2,0],description:'Pay $2M up front'},
 split:{title:'Guarantee + subsidy',amounts:[18,2,0],description:'Reserve $18M and pay $2M'},
 'full-guarantee':{title:'Full guarantee reserve',amounts:[20,0,0],description:'Reserve all $20M'}
};
const practice=[
 {title:'Budget used',question:'How much public support does the example commit?',unit:'USD M',answer:20,hint:'Add all three uses of the public budget.',formula:'Budget = guarantee + subsidy + grant = 12 + 5 + 3.',solution:'12 + 5 + 3 = $20M. The full budget is committed, with $0M unallocated. The $20M sponsor equity is separate.',next:'More guarantee must replace another use of support if you stay within $20M.',wrong:v=>v===100?'The project cost is $100M. This question asks only for the separate support budget.':''},
 {title:'Loss in default',question:'If the baseline loan defaults, how much loss reaches the private lender after the $12M guarantee?',unit:'USD M',answer:48,hint:'Subtract the guarantee once from the stated loan loss, with a zero floor.',formula:'Private loss = max(D − G, 0) = max(60 − 12, 0).',solution:'Private loss = $48M. Public payout = min(60, 12) = $12M. Check: 48 + 12 = $60M. These amounts occur only in default.',next:'Use $48M, not $60M, in the expected private loss calculation.',wrong:v=>v===28?'The $60M is already loan loss after sponsor equity. Do not subtract the sponsor’s $20M again.':v<0?'Report loss as a positive dollar amount.':''},
 {title:'Expected loss',question:'What is the baseline expected private loss, before the default outcome is known?',unit:'USD M',answer:4.8,hint:'Weight each possible private loss by its probability.',formula:'E[private loss] = 0.90 × 0 + 0.10 × 48.',solution:'Expected private loss = $4.80M. Expected public payout = 0.10 × 12 = $1.20M. Total expected loan loss = 4.80 + 1.20 = $6M. The reserve commitment remains $12M.',next:'Divide $4.80M by the $80M loan to assess the lender’s percentage limit.',wrong:v=>v===480?'Use 10% as 0.10, not 10, when multiplying.':v===48?'$48M is the loss conditional on default. Multiply by the 10% default probability.':''},
 {title:'Loss rate',question:'What percentage of the $80M loan is the expected private loss of $4.80M?',unit:'% (enter 6 for 6%)',answer:6,hint:'The lender’s denominator is loan principal, not project cost or public support.',formula:'Loss rate (%) = 100 × expected private loss / loan = 100 × 4.80 / 80.',solution:'The expected private loss rate is 6.00%, above the 2.00% limit. The lender declines. The gap is 4 percentage points. This is a loss rate, not an investment return.',next:'Find the guarantee that would reduce the expected rate to the limit.',wrong:v=>Math.abs(v-.06)<1e-9?'0.06 is the decimal rate. This box expects a percentage: enter 6.':Math.abs(v-4.8)<1e-9?'Use the $80M loan as the denominator, not the $100M project.':''},
 {title:'Required guarantee',question:'What minimum baseline guarantee would meet the 2% expected-loss limit on the fixed $80M loan?',unit:'USD M',answer:44,hint:'Work backwards from the allowed expected loss to the loss allowed in default.',formula:'G required = D − (x × loan)/p = 60 − (0.02 × 80)/0.10.',solution:'Allowed expected loss = $1.60M. Allowed default loss = 1.60/0.10 = $16M. Required guarantee = 60 − 16 = $44M. This exceeds the $20M budget by $24M.',next:'Compare the best feasible guarantee with this threshold. Do not search for a successful allocation that does not exist.',wrong:v=>v===50?'$50M solves the separate junior-capital model with a changing senior principal. Here the loan stays at $80M.':''},
 {title:'Mobilization ratio',question:'The lender declines the example. What is actual committed private capital per dollar of the $20M public package?',unit:'times (enter 0 or 0.00)',answer:0,hint:'Use private capital actually committed, not the loan requested.',formula:'Mobilization = committed private capital / public support = 0 / 20.',solution:'Actual mobilization is 0×. If the $80M loan closed, the ratio would be 80/20 = 4×. Total project cost/public support = 100/20 = 5× is a different ratio. With zero support, the mobilization ratio is undefined.',next:'A high hypothetical ratio cannot establish financing feasibility, additionality or social value.',wrong:v=>v===4?'4× assumes the $80M loan closes. It does not meet the lender’s limit.':v===5?'5× uses total project cost, not actual committed private capital.':''}
];
const supportOutcome=(...a)=>M.outcome(...a);
function supportValues(s=''){return instruments.map(k=>Number($(k+'-slider'+s).value));}
function probability(s=''){return Number($('probability'+s).value)/100;}
function caseLabel(s){return s?'Case B':'Case A';}
function caseError(s){
 const raw=$('probability'+s).value, vals=supportValues(s), limit=M.lendingTerms.publicBudget;
 if(raw.trim()===''||!Number.isFinite(Number(raw))||Number(raw)<0||Number(raw)>100)return 'Enter a default probability from 0 to 100%.';
 if(instruments.some(k=>$(k+'-slider'+s).value.trim()==='')||vals.some(v=>!Number.isFinite(v)||v<0||v>limit))return `Enter each support amount from 0 to ${limit} USD M.`;
 if(vals.reduce((a,b)=>a+b,0)>limit+1e-9)return `Total support exceeds $${limit}M. Reduce one or more allocations.`;
 return '';
}
function missingChoice(){return cases.find(s=>!state.deals[s]);}
function allocationError(){
 for(const s of cases){const err=caseError(s);if(err)return `${caseLabel(s)}. ${err}`;}
 const missing=missingChoice();
 return !demo&&missing!==undefined?`Make an offer for ${caseLabel(missing)} or choose to keep all cash.`:'';
}
function decision(s=''){return M.decision(...supportValues(s),!!s,probability(s));}
function comparisonKey(){return JSON.stringify(cases.map(s=>[...supportValues(s),probability(s)]));}
function money(n){return `$${Number(fmt(n))}M`;}
function setAmounts(s, amounts){instruments.forEach((k,i)=>$(k+'-slider'+s).value=String(amounts[i]));}
function choosePackage(s,id){
 setAmounts(s,packages[id].amounts);
 state.deals[s]=id;
 updateCalculations();
}
function chooseCustom(s=''){
 state.deals[s]='custom';
 updateCalculations();
}
function decisionReason(o,s){
 const [guarantee,subsidy]=supportValues(s);
 if(o.mobilized){
  const unsupported=M.decision(0,0,0,!!s,o.p);
  const needsSubsidy=subsidy>0&&!M.decision(guarantee,0,0,!!s,o.p).npvPass;
  if(unsupported.mobilized)return 'The loan meets the lender’s tests on its own. Keeping the public budget free is also an option.';
  if(!unsupported.lossPass&&needsSubsidy)return 'Your guarantee limits the lender’s losses. Your subsidy lets it earn enough to approve.';
  if(needsSubsidy)return 'The loan is within the lender’s loss limit. Your subsidy lets it earn enough to approve.';
  return 'Your guarantee covers enough of the first losses for the lender to approve.';
 }
 if(!o.lossPass){
  if(o.requiredProtection>M.lendingTerms.publicBudget+1e-9)return 'Even a guarantee using the whole public budget would leave too much loss with the lender.';
  if(guarantee>0)return 'Your guarantee takes the first losses. The lender still faces too much loss. Try a larger guarantee.';
  if(subsidy>0)return 'The subsidy pays the lender today. It still faces the same loss if the farm defaults. Try covering part of that loss.';
  return 'The lender faces too much loss if the farm defaults. Try covering the first part of that loss with a guarantee.';
 }
 return 'The lender can take the risk, but it expects to earn too little. Try paying it a subsidy up front.';
}
function showSupport(s=''){
 const options=$('deal-options'+s);
 if(!options.innerHTML)options.innerHTML=Object.entries(packages).map(([id,{title,description}])=>
  `<button type="button" class="deal-option" id="deal-${id}${s}" aria-controls="support-results${s}" aria-pressed="false" onclick="choosePackage('${s}','${id}')"><span class="deal-option-title">${title}</span><span class="deal-option-amount">${description}</span></button>`).join('');
 const selected=state.deals[s];
 for(const id of Object.keys(packages))$('deal-'+id+s).setAttribute('aria-pressed',String(id===selected));
 const result=$('support-results'+s), err=caseError(s), pct=probability(s)*100;
 const {loss}=M.decisionScenarios[s?1:0];
 $('deal-facts'+s).textContent=Number.isFinite(pct)&&pct>=0&&pct<=100&&$('probability'+s).value.trim()!==''
  ?`${Number(fmt(pct))}% chance the borrower cannot repay. The lender loses $${loss}M in default before support.`
  :`The lender loses $${loss}M in default before support.`;
 $('deal-next'+s).hidden=!selected||!!err;
 if(s)$('deal-next'+s).textContent=(!state.deals['']||caseError(''))?'Finish Case A →':'Replay your offers →';
 result.classList.remove('deal-accepted','deal-declined');
 if(err||!selected){result.textContent=err||'Choose an offer to see the lender’s answer.';return;}
 const o=decision(s);
 result.classList.add(o.mobilized?'deal-accepted':'deal-declined');
 result.innerHTML=`<p class="deal-verdict-title"><strong>${o.mobilized?'Loan approved':'Loan declined'}</strong> · ${packages[selected]?.title||'Your custom offer'}</p><p>${decisionReason(o,s)}</p><div class="deal-verdict-grid"><p><strong>${money(o.privateCapital)}</strong> private loan approved</p><p><strong>${money(M.lendingTerms.publicBudget-o.budget)}</strong> public budget ${o.mobilized?'still free':'would still be free under this offer'}</p></div>`;
}
function showDealCase(s,focus=false){
 state.activeCase=s;
 for(const other of cases)$('deal-case'+other).hidden=other!==s;
 $('deal-tab-a').setAttribute('aria-pressed',String(!s));
 $('deal-tab-b').setAttribute('aria-pressed',String(!!s));
 if(focus){$('deal-heading'+s).focus();saveDraft();}
}
function renderOffers(){
 for(const s of cases)showSupport(s);
 $('copy-case-a').disabled=!state.deals['']||!!caseError('');
}
function updateCalculations(){
 if(state.stage===3)$('game-message').textContent='';
 renderOffers();
 if(state.stage===4)renderComparisons();
 saveDraft();
}
function copyBaseline(){
 if(!state.deals['']||caseError(''))return;
 setAmounts('-s3',supportValues());
 state.deals['-s3']=state.deals[''];
 updateCalculations();
}
function selectPractice(i){state.practiceIndex=i;renderPractice();saveDraft();}
function renderPractice(){
 const i=state.practiceIndex,q=practice[i];
 $('practice-nav').innerHTML=practice.map((x,j)=>`<button class="btn btn-secondary" ${j===i?'aria-current="step"':''} onclick="selectPractice(${j})">${j+1}. ${x.title}${state.attempts[j]?' ✓':''}</button>`).join('');
 $('practice-card').innerHTML=`<h3>${i+1}. ${q.title}</h3><p>${q.question}</p><label for="practice-answer">Answer in ${q.unit}</label><input id="practice-answer" class="input-field" inputmode="decimal" autocomplete="off"><p class="muted">Two decimal places are enough. Commas and a trailing % are accepted. Use the stated units.</p><div class="game-actions"><button class="btn btn-primary" onclick="checkPractice()">Check answer</button><button class="btn btn-secondary" onclick="showHelp(1)">Hint 1</button><button class="btn btn-secondary" onclick="showHelp(2)">Hint 2</button><button class="btn btn-secondary" onclick="showHelp(3)">Solution</button></div><p id="practice-feedback" class="feedback" role="status"></p><div id="practice-help" class="feedback" role="status"></div><button class="btn btn-secondary" onclick="selectPractice(${(i+1)%practice.length})">${i===5?'Return to calculation 1':'Next calculation →'}</button>`;
 $('practice-answer').value=state.answers[i]||'';
 $('practice-answer').addEventListener('input',()=>{state.answers[i]=$('practice-answer').value;saveDraft();});
 if(state.help[i])renderHelp(state.help[i]);
 $('practice-progress').textContent=`${Object.keys(state.attempts).length} of 6 calculation types reviewed. An attempted numeric answer or a solution counts. Correct guesses are not required.`;
}
function checkPractice(){const i=state.practiceIndex,q=practice[i],raw=$('practice-answer').value,v=M.parse(raw);state.answers[i]=raw;if(!Number.isFinite(v)){$('practice-feedback').textContent='Enter a number in the stated units, or use the solution. Your input is preserved.';return;}state.attempts[i]=true;const ok=Math.abs(v-q.answer)<=.020001;renderPractice();$('practice-feedback').textContent=(ok?'Correct within the stated rounding tolerance. ':'Not yet. '+(q.wrong(v)||'Follow the relationship below, then compare the units.')+' ')+q.formula+' '+q.solution+' Next: '+q.next;saveDraft();}
function renderHelp(level){const q=practice[state.practiceIndex];$('practice-help').textContent=level===1?q.hint:level===2?q.hint+' '+q.formula:q.formula+' '+q.solution+' Next: '+q.next;}
function showHelp(level){state.help[state.practiceIndex]=level;if(level===3)state.attempts[state.practiceIndex]=true;renderPractice();saveDraft();}
function draw(id,type,data,options){if(typeof Chart==='undefined')return;charts[id]?.destroy();Chart.defaults.color='#e2e8f0';Chart.defaults.font.size=15;charts[id]=new Chart($(id),{type,data,options:{responsive:true,maintainAspectRatio:false,animation:false,plugins:{legend:{labels:{usePointStyle:true}},...options.plugins},...options}});}
function table(headers,rows){return '<div class="table-scroll" tabindex="0" role="region" aria-label="Scrollable data table"><table><thead><tr>'+headers.map(x=>'<th scope="col">'+x+'</th>').join('')+'</tr></thead><tbody>'+rows.map(r=>'<tr>'+r.map((x,i)=>i===0?'<th scope="row">'+x+'</th>':'<td>'+x+'</td>').join('')+'</tr>').join('')+'</tbody></table></div>';}
function renderComparisons(){
 const stateSelect=$('realized-state');
 const result=$('realized-results');
 const err=allocationError();
 stateSelect.disabled=Boolean(err);
 if(err){
     result.className='feedback';
     result.textContent=err;
     for(const id of ['support-summary','waterfall-values','distribution-values'])$(id).textContent=err;
     for(const id of Object.keys(charts)){charts[id].destroy();delete charts[id];}
     return;
 }

 const occurs=stateSelect.value!=='survive';
 const choices=cases.map(s=>supportValues(s));
 const outs=cases.map(s=>decision(s));
 result.className='two-cols';
 result.innerHTML=outs.map((outcome,index)=>{
     const name=caseLabel(cases[index]);
     const chance=Number(fmt(100*(occurs?outcome.p:1-outcome.p)));
     const financing=outcome.mobilized?'The lender accepts this package.':'The lender declines. There is no loan and no guarantee payout. The figures show what would happen if the loan went ahead.';
     const [reserve,subsidy,grant]=choices[index];
     const upfrontCosts=[];
     if(subsidy>0)upfrontCosts.push(`${money(subsidy)} to the lender as a subsidy`);
     if(grant>0)upfrontCosts.push(`${money(grant)} for project preparation`);
     const upfrontSpending=upfrontCosts.length?`<p>The public budget pays ${upfrontCosts.join(' and ')} up front in either outcome.</p>`:'';
     const publicPayment=outcome.publicLoss>0?'The guarantee covers the first':'The guarantee pays';
     const release=reserve>0?` The public budget can release the ${money(reserve)} held in reserve.`:'';
     const lossShare=occurs
         ? `<p>The loan loses <strong>${money(outcome.loss)}</strong>. ${publicPayment} <strong class="public-payout">${money(outcome.publicLoss)}</strong>. The lender bears the remaining <strong class="private-loss">${money(outcome.seniorLoss)}</strong>.</p><div class="loss-split" aria-hidden="true"><span style="--public-share: ${100*outcome.publicLoss/outcome.loss}%"></span></div>`
         : `<p>The borrower repays <strong>${money(outcome.calmPayment)}</strong>, including interest, and the guarantee pays <strong>${money(0)}</strong>.${release}</p>`;
     return `<div class="game-result"><h3>${name}</h3><p><strong>${chance}% chance</strong> of this outcome.</p><p>${financing}</p>${lossShare}${upfrontSpending}</div>`;
 }).join('');

 if(!$('comparison-reference').open)return;
 const packages=[['Case A choice',choices[0]],['Case B choice',choices[1]],['No support',[0,0,0]],['All guarantee',[20,0,0]]];
 for(const [label,shock,suffix] of [['Minimum for A',false,''],['Minimum for B',true,'-s3']]){const m=M.minimumSupport(shock,probability(suffix));packages.push([label,[m.guarantee,m.subsidy,0]]);}
 const rows=packages.map(([name,v])=>[name,v.map(fmt).join(' / '),...['','-s3'].map(s=>{const o=M.decision(...v,!!s,probability(s));return '$'+fmt(o.expectedNPV)+'M; '+fmt(o.lossRate)+'%; '+(o.mobilized?'accept':o.feasible?'decline':'over budget');})]);
 const recommendations=['','-s3'].map((suffix,i)=>{const m=M.minimumSupport(!!i,probability(suffix)), name=i?'Case B':'Case A';if(!m.feasible)return `<p><strong>${name}: decline.</strong> No package meets both tests within $20M.</p>`;if(m.budget<1e-9)return `<p><strong>${name}: no support is needed.</strong> The loan meets both tests with $0M public budget.</p>`;return `<p><strong>${name}: minimum public budget is about $${fmt(m.budget)}M.</strong> Set aside about $${fmt(m.guarantee)}M as guarantee and pay about $${fmt(m.subsidy)}M as subsidy. Figures are rounded; use full precision for the tests.</p>`;}).join('');
 $('support-summary').innerHTML=recommendations+table(['Package','Guarantee / subsidy / grant (USD M)','Case A: NPV; loss rate; decision','Case B: NPV; loss rate; decision'],rows);
 const maxP=Math.min(100,Math.max(10,probability()*100*1.25));
 const line=(name,color,v)=>({label:name,borderColor:color,backgroundColor:color,pointRadius:0,data:Array.from({length:101},(_,i)=>{const x=maxP*i/100;return {x,y:M.decision(...v,false,x/100).expectedNPV};})});
 draw('frontier-chart','line',{datasets:[line('Case A choice','#60a5fa',supportValues()),line('No support','#fb923c',[0,0,0]),line('All guarantee','#34d399',[20,0,0]),{label:'Zero NPV',borderColor:'#e2e8f0',borderDash:[6,4],pointRadius:0,data:[{x:0,y:0},{x:maxP,y:0}]}]}, {scales:{x:{type:'linear',min:0,max:maxP,title:{display:true,text:'Default probability (%)'}},y:{title:{display:true,text:'Expected lender NPV (USD M)'}}}});
 draw('waterfall-chart','bar',{labels:['Case A','Case B'],datasets:[{label:'Public payout',data:outs.map(o=>occurs?o.publicLoss:0),backgroundColor:'#e0a800'},{label:'Private loss',data:outs.map(o=>occurs?o.seniorLoss:0),backgroundColor:'#60a5fa'}]},{scales:{x:{stacked:true},y:{stacked:true,min:0,max:80,title:{display:true,text:'Loss in selected state (USD M)'}}}});
 $('waterfall-values').innerHTML=table(['Case','Public payout (USD M)','Private loss (USD M)','Total loss (USD M)'],outs.map((o,i)=>['Case '+(i?'B':'A'),...[o.publicLoss,o.seniorLoss,o.loss].map(v=>fmt(occurs?v:0))]));
 draw('distribution-chart','bar',{labels:['No default / calm','Default / stress'],datasets:outs.map((o,i)=>({label:'Case '+(i?'B':'A'),data:[100*(1-o.p),100*o.p],backgroundColor:i?'#fb923c':'#60a5fa'}))},{scales:{y:{min:0,max:100,title:{display:true,text:'Probability (%)'}}}});
 $('distribution-values').innerHTML=table(['Case','Default probability','Expected private loss','Expected public payout'],outs.map((o,i)=>['Case '+(i?'B':'A'),fmt(o.p*100)+'%','$'+fmt(o.expectedLoss)+'M','$'+fmt(o.expectedPublicLoss)+'M']));renderExtension();
}
function renderSupportSummary(){renderComparisons();}
function renderExtension(){const raw=$('junior-input').value,J=Number(raw);if(raw.trim()===''||!Number.isFinite(J)||J<0||J>=100){$('junior-results').textContent='Enter public junior capital from 0 to 99 USD M.';return;}const a=M.junior(J),b=M.junior(J,true);$('junior-results').textContent=`At J = $${fmt(J)}M, senior principal is $${fmt(a.senior)}M. Expected senior loss rate: baseline ${fmt(a.lossRate)}%. Stress ${fmt(b.lossRate)}%. Compare with 2% in both cases. This extension has no $20M slider cap so you can locate the threshold. Amounts above $20M exceed the original budget.`;}
function checkJunior(){const v=M.parse($('junior-answer').value);$('junior-feedback').textContent=(Number.isFinite(v)&&Math.abs(v-2)<=.020001?'Correct. ':'Use the changing senior principal. ')+'At J = 50: 100 × 0.10 × (60 − 50)/(100 − 50) = 2%. This exceeds the original $20M public budget.';saveDraft();}
function snapshot(){return {version:VERSION,...state,fields:Object.fromEntries(FIELDS.map(id=>[id,$(id).value]))};}
function saveDraft(){if(demo)return;FINA3020Storage.setItem(KEY,JSON.stringify(snapshot()));$('draft-status').textContent=FINA3020Storage.available?'Saved on this device in this tab. Refresh is supported. Download a backup before closing the tab.':'Storage unavailable: draft exists only in this open page. Download a backup before leaving.';if(state.stage===5)updateReceipt();}
function navigate(n){
 if(!Number.isInteger(n)||n<1||n>5)return;
 const error=n===4&&!demo?allocationError():'';
 if(error){
  state.activeCase=cases.find(s=>caseError(s))??missingChoice();
  n=3;
 }
 $('game-message').textContent=error;
 state.stage=n;
 state.maxStage=Math.max(state.maxStage,n);
 if(n===4&&!demo){state.comparisonSeen=true;state.comparisonKey=comparisonKey();}
 show();
 saveDraft();
 window.scrollTo?.({top:0,behavior:'smooth'});
}
function show(){
 for(let i=1;i<=5;i++){
  $('stage-'+i+'-panel').hidden=i!==state.stage;
  $('step-'+i).setAttribute('aria-current',i===state.stage?'step':'false');
 }
 if(state.stage===2)renderPractice();
 if(state.stage===3){showDealCase(state.activeCase);renderOffers();}
 if(state.stage===4)renderComparisons();
 updateReceipt();
}
function requirements(){const missing=[],err=allocationError();if(err)missing.push(err);else if(state.comparisonKey!==comparisonKey())missing.push('Open Replay to review your current choices.');if(!$('reflection-input').value.trim())missing.push('Write your reflection.');return missing;}
function credentialErrors(){const id=$('student-id-input').value.trim(),name=$('student-name-input').value.trim(),section=$('student-section-input').value;return [!/^\d{10}$/.test(id)?'Enter exactly 10 digits.':'',!name||name.length>160?'Enter your full name (up to 160 characters).':'',!['A','B','C'].includes(section)?'Select section A, B or C.':''];}
function currentRecord(){return FINA3020Utils._readHistory().find(r=>r.submissionId===state.submissionId)||FINA3020Utils._readPending().find(r=>r.submissionId===state.submissionId);}
function updateReceipt(){
 const r=currentRecord(), credentialIssues=credentialErrors(); ['student-id-error','student-name-error','student-section-error'].forEach((id,i)=>$(id).textContent=credentialIssues[i]);$('btn-submit-game').disabled=demo||busy||!!state.submissionId;$('retry-game').hidden=demo||!state.submissionId||!!r?.delivered;$('retry-game').disabled=busy;
 for(const id of FIELDS.slice(0,4))$(id).disabled=demo||!!state.submissionId;
 $('submission-fixes').innerHTML=demo||state.submissionId?'':(allocationError()?'<button class="btn btn-secondary" onclick="gameSession.navigate(4)">Review your offers</button>':state.comparisonKey!==comparisonKey()?'<button class="btn btn-secondary" onclick="gameSession.navigate(4)">Replay your offers</button>':'')+(!$('reflection-input').value.trim()?'<button class="btn btn-secondary" onclick="document.getElementById(\'reflection-input\').focus()">Write reflection</button>':'');
 $('submission-checklist').textContent=demo?'Demonstration only: submission is disabled.':state.submissionId?'This response has a stable submission identifier.':requirements().join(' ')||'Learning steps complete. Enter your name, 10-digit CUHK ID and section, then submit.';
 if(demo){$('submission-feedback').textContent='Demonstration does not create participation records.';return;}
 if(r?.delivered){transportNotice='';} if(transportNotice&&!state.submissionId)$('submission-feedback').textContent=transportNotice;
 if(r?.delivered)$('submission-feedback').textContent='Confirmed by the server. Receipt: '+r.receiptId+'. Saved at '+r.serverTimestamp+'. You can close this tab after saving a copy if desired.';
 else if(state.submissionId)$('submission-feedback').textContent=(transportNotice?transportNotice+' ':'')+(busy?'Submission in progress. ':'Submission status uncertain. ')+(FINA3020Storage.available?'A copy is saved in this tab. ':'A copy is held only in this open page. ')+'The server has not confirmed receipt. Retry the same submission or download a backup for the TA.';
 if(state.submissionId&&r){$('frozen-note').hidden=false;$('frozen-record').hidden=false;$('frozen-record').textContent=recordText(r);}
}
function recordText(r){const x=r||{...payload(),studentId:$('student-id-input').value,fullName:$('student-name-input').value,section:$('student-section-input').value};return ['FINA3020 Week 12 response', 'Status: '+(x.delivered?'confirmed by server':x.submissionId?'unconfirmed':'draft only. Not submitted'),'Submission ID: '+(x.submissionId||'not yet assigned'),'Receipt: '+(x.receiptId||'none'),'Name: '+x.fullName,'Student ID: '+x.studentId,'Section: '+x.section,'Time: '+(x.serverTimestamp||x.timestamp||'draft'),'Baseline G / S / H (USD M): '+[x.flS2,x.subS2,x.grantS2].join(' / '),'Stress G / S / H (USD M): '+[x.flS3,x.subS3,x.grantS3].join(' / '),'Reflection:',x.responseText||''].join('\n');}
function payload(){const text=$('reflection-input').value;const data={mode:'Blended_Finance_Game',activityName:'Blended Finance',week:12,targetTab:'Blended_Finance',activityVersion:VERSION,comparisonVersion:COMPARISON_VERSION,recordType:'final',question:'Which package would you recommend in each case? Explain what changed your choice when the loan became riskier.',responseText:text,reflection:text,gameProgress:snapshot(),practiceReviewed:state.attempts,practiceAnswers:state.answers};for(const k of instruments){data[k+'S2']=$(k+'-slider').value;data[k+'S3']=$(k+'-slider-s3').value;}if(!allocationError()){data.baselineOutcome=decision();data.shockOutcome=decision('-s3');data.defaultProbabilityA=probability();data.defaultProbabilityB=probability('-s3');}return data;}
async function submitGame(){
 if(demo||busy||state.submissionId)return;
 const missing=requirements();if(missing.length){$('game-message').textContent=missing.join(' ');$('submission-feedback').textContent=missing.join(' ');return;}
 if(!FINA3020Utils.setStudentCredentials(...FIELDS.slice(0,3).map(id=>$(id).value))){updateReceipt();$('submission-feedback').textContent='Correct the marked identity fields. Your answers are preserved.';const bad=credentialErrors().findIndex(Boolean);if(bad>=0)$(FIELDS[bad]).focus?.();return;}
 busy=true;$('game-message').textContent='';updateReceipt();
 try{const response=FINA3020Utils.recordResponse(payload());state.submissionId=response.submissionId;saveDraft();updateReceipt();await response.deliveryPromise;}
 catch(e){transportNotice='Unable to submit: '+e.message+'. Your answers remain here. Correct the issue and try again.';}
 finally{busy=false;updateReceipt();}
}
async function retry(){if(demo||busy||!state.submissionId)return;const r=FINA3020Utils._readPending().find(x=>x.submissionId===state.submissionId);if(!r){updateReceipt();return;}busy=true;updateReceipt();try{transportNotice='';await FINA3020Utils._deliver(r);}catch(e){transportNotice='Retry failed: '+e.message+'.';}finally{busy=false;updateReceipt();}}
function downloadRecord(){const blob=new Blob([recordText(currentRecord())],{type:'text/plain;charset=utf-8'}),url=URL.createObjectURL(blob),a=document.createElement('a');a.href=url;a.download='FINA3020-Week12-response.txt';a.click();setTimeout(()=>URL.revokeObjectURL(url),1000);$('export-feedback').textContent='Response downloaded. A backup is not a server receipt. Share it privately with the TA if recovery is needed.';}
async function copyRecord(){try{await navigator.clipboard.writeText(recordText(currentRecord()));$('export-feedback').textContent='Copied this response. Keep your identification private.';}catch(_){$('export-feedback').textContent='Clipboard access is unavailable. Use Download this response.';}}
function start(){
 if(demo){
  $('demo-banner').hidden=false;
  state.stage=VIEWS[view];
  for(const s of cases){
   state.deals[s]='full-guarantee';
   setAmounts(s,packages['full-guarantee'].amounts);
  }
 }
 else{
  try{
   const saved=JSON.parse(FINA3020Storage.getItem(KEY)||'null');
   if(saved?.version===VERSION){
    for(const id of FIELDS)if(typeof saved.fields?.[id]==='string')$(id).value=saved.fields[id];
    state={...state,...saved};
    delete state.fields;
    delete state.version;
    state.stage=Math.max(1,Math.min(5,Number(state.stage)||1));
    state.practiceIndex=Math.max(0,Math.min(5,Number(state.practiceIndex)||0));
    state.activeCase=state.activeCase==='-s3'?'-s3':'';
    if(!saved.deals){
     for(const s of cases){
      const id=Object.keys(packages).find(id=>packages[id].amounts.every((amount,i)=>amount===supportValues(s)[i]));
      state.deals[s]=id||'custom';
     }
    }
   }
  }catch(_){$('game-message').textContent='The saved draft could not be read. You can start again or use your downloaded backup.';}
 // Recover an acknowledgement even if a refresh happened just after recordResponse.
 if(!state.submissionId){const r=FINA3020Utils._readHistory().filter(x=>x.targetTab==='Blended_Finance'&&x.activityVersion===VERSION).pop();if(r){state.submissionId=r.submissionId;for(const id of FIELDS.slice(0,4))if(typeof r.gameProgress?.fields?.[id]==='string')$(id).value=r.gameProgress.fields[id];}}
 }
 const demoTarget=demo?(view==='example'?$('worked-example'):$(view)):null;
 if(demo&&view==='waterfall')$('realized-state').value='default';
 for(let ancestor=demoTarget;ancestor;ancestor=ancestor.parentElement){
     if(ancestor.tagName==='DETAILS')ancestor.open=true;
 }
 document.addEventListener('input',saveDraft);document.addEventListener('change',saveDraft);FINA3020Utils.onDeliveryChange(updateReceipt);show();saveDraft();
 demoTarget?.scrollIntoView?.({block:'start',behavior:'instant'});
}
const gameSession={state,start,navigate,jump:navigate,save:saveDraft,retry,locked:()=>!!state.submissionId};
// Keep the exposed state reference current after a restored draft.
document.addEventListener('DOMContentLoaded',()=>{start();gameSession.state=state;});
