/* Week 11 hedge fund: transparent quarterly classroom scenarios.
   All positions, cash, payoffs and NAV are USD millions. Returns are decimals.
   Bonds enter at par. Repricing is complete by the redemption checkpoint, with
   unchanged subsequent bond marks. Original derivative notionals settle later.
   investmentNav is ending NAV plus paid withdrawals, an adjusted performance measure. */
(function(root){
'use strict';
const scenarios=[
 {id:'base',name:'Base case: conditions stay calm',local:.06,fx:0,dollar:.06,recovery:null,redemption:10,haircut:0,policy:'Markets remain calm. Local bonds return 6% in local currency, the exchange rate stays unchanged, and USD bonds return 6%. These returns include income and price changes. Withdrawals are paid without a sale discount.'},
 {id:'stabilization',name:'Recovery: confidence improves',local:.10,fx:.03,dollar:.12,recovery:null,redemption:10,haircut:0,policy:'Official financing and bank support improve confidence. Local rates fall and bond prices rise. Local bonds return 10% in local currency, the currency gains 3%, and USD bonds return 12%.'},
 {id:'sudden',name:'Sudden stop',local:-.08,fx:-.15,dollar:-.12,recovery:null,redemption:20,haircut:.05,policy:'Dollar funding dries up. The central bank raises rates and sells reserves. Borrower stress and sovereign spreads rise.'},
 {id:'restructuring',name:'Restructuring',local:-.15,fx:-.25,dollar:-.40,recovery:.60,redemption:30,haircut:.15,policy:'Official talks delay repayment. The USD sovereign bond recovers 60% of its initial value and a covered CDS credit event settles.'}
];
const example=[40,40,0,20,20];
function validate(v){
 if(!Array.isArray(v)||v.length!==5||!v.every(Number.isFinite))return 'Enter all five amounts in USD millions.';
 const [a,b,l,h,p]=v;
 if(v.some(x=>x<0)||a>150||b>150||l>50||h>a||p>b)return 'Use nonnegative amounts. Borrowing is at most USD 50m. FX hedge cannot exceed the initial local bond position. CDS cannot exceed the initial USD bond position.';
 if(v.some(x=>Math.abs(x-Math.round(x))>1e-8))return 'Use whole USD millions for each position.';
 const cash=100+l-a-b,cost=.01*h+.0075*p+.015*l,collateral=.10*h+.05*p;
 if(cash+1e-9<cost+collateral)return 'Keep enough cash for segregated collateral and all prefunded quarterly costs. Reduce positions or hedges, or add borrowing within its limit.';
 return '';
}
function outcome(a,b,l,h,p,scenario='sudden'){
 const s=typeof scenario==='string'?scenarios.find(x=>x.id===scenario):scenario;
 if(!s)throw Error('Unknown scenario');
 const error=validate([a,b,l,h,p]);if(error)throw Error(error);
 const cash=100+l-a-b,fxCost=.01*h,cdsCost=.0075*p,financeCost=.015*l,cost=fxCost+cdsCost+financeCost,collateral=.10*h+.05*p,liquid=cash-cost-collateral;
 const localReturn=(1+s.local)*(1+s.fx)-1,localMark=a*(1+localReturn),dollarMark=b*(1+s.dollar),markedBonds=localMark+dollarMark;
 const shortfall=Math.max(0,s.redemption-liquid),soldMark=Math.min(markedBonds,shortfall/(1-s.haircut)),saleProceeds=soldMark*(1-s.haircut),saleLoss=soldMark*s.haircut,unmet=Math.max(0,shortfall-saleProceeds),paid=s.redemption-unmet;
 const fxPayoff=-h*s.fx,cdsPayoff=s.recovery===null?0:p*(1-s.recovery);
 const investmentNav=cash-cost+markedBonds-l+fxPayoff+cdsPayoff-saleLoss;
 return {scenario:s.id,cash,fxCost,cdsCost,financeCost,cost,collateral,liquid,localReturn,localMark,dollarMark,markedBonds,shortfall,soldMark,saleProceeds,saleLoss,unmet,paid,fxPayoff,cdsPayoff,investmentNav,investmentReturn:investmentNav-100,remainingNav:investmentNav-paid,checkpointCash:Math.max(0,liquid+saleProceeds-paid)};
}
const alternatives=[{name:'Example book',values:example},{name:'Cash reserve',values:[30,30,0,20,20]},{name:'Unhedged bonds',values:[50,40,0,0,0]},{name:'Borrowed, with protection',values:[60,50,30,50,40]}];
// Illustrative beliefs, not forecasts. Order always follows scenarios.
const defaultProbabilities=[.60,.20,.15,.05];
const quarterlyDiscountRate=.01;
function validateProbabilities(probabilities){
 if(!Array.isArray(probabilities)||probabilities.length!==scenarios.length||!probabilities.every(Number.isFinite))return 'Enter a probability for each of the four scenarios.';
 if(probabilities.some(p=>p<0||p>1))return 'Each probability must be between 0% and 100%.';
 if(Math.abs(probabilities.reduce((sum,p)=>sum+p,0)-1)>1e-8)return 'Scenario probabilities must add to 100%.';
 return '';
}
function expectedOutcome(values,probabilities=defaultProbabilities,discountRate=quarterlyDiscountRate){
 const error=validate(values)||validateProbabilities(probabilities);if(error)throw Error(error);
 if(!Number.isFinite(discountRate)||discountRate<=-1)throw Error('The quarterly discount rate must be greater than −100%.');
 const rows=scenarios.map((scenario,index)=>{const result=outcome(...values,scenario);return {scenario:scenario.id,probability:probabilities[index],investmentNav:result.investmentNav,npv:result.investmentNav/(1+discountRate)-100,saleLoss:result.saleLoss};});
 // Withdrawals and remaining NAV are both valued at quarter end. The checkpoint
 // ordering affects liquidity only; adding withdrawals again would double count.
 const expectedNav=rows.reduce((sum,row)=>sum+row.probability*row.investmentNav,0);
 return {expectedNpv:rows.reduce((sum,row)=>sum+row.probability*row.npv,0),expectedNav,expectedReturn:expectedNav-100,expectedSaleLoss:rows.reduce((sum,row)=>sum+row.probability*row.saleLoss,0),scenarioNpvs:rows};
}
function stressProbabilities(probabilities,stress){
 const error=validateProbabilities(probabilities);if(error)throw Error(error);
 if(!Number.isFinite(stress)||stress<0||stress>1)throw Error('Total stress probability must be between 0% and 100%.');
 const benign=probabilities[0]+probabilities[1],crisis=probabilities[2]+probabilities[3];
 // A zero-probability group has no conditional mix. Use the default mix for
 // that group so the full 0%–100% stress graph remains defined at endpoints.
 const benignBase=benign>0?probabilities[0]/benign:defaultProbabilities[0]/(defaultProbabilities[0]+defaultProbabilities[1]);
 const crisisSudden=crisis>0?probabilities[2]/crisis:defaultProbabilities[2]/(defaultProbabilities[2]+defaultProbabilities[3]);
 return [(1-stress)*benignBase,(1-stress)*(1-benignBase),stress*crisisSudden,stress*(1-crisisSudden)];
}
function parseNumber(value){const s=String(value).trim().replace(/−/g,'-').replace(/%\s*$/,'').trim();if(!/^[+-]?(?:\d+(?:\.\d*)?|\.\d+)$/.test(s)&&!/^[+-]?\d{1,3}(?:,\d{3})+(?:\.\d*)?$/.test(s))return NaN;return Number(s.replace(/,/g,''));}
const questions=[
 {id:'local-return',title:'Convert the local bond return to USD',question:'In the sudden stop, the local bond loses 8% in local currency and the USD value of one local-currency unit falls 15%. What is the total USD return?',unit:'% return',answer:-21.8,tolerance:.011,hint:'Apply both changes to the same initial value. The second change applies to the value after the first.',formula:'USD return = (1 − 0.08) × (1 − 0.15) − 1.',solution:'0.92 × 0.85 − 1 = −0.218 = −21.80%. The example’s USD 40m local bond position becomes USD 31.28m. The local return includes local-currency income and price change.',mistake:'Multiply the two value factors, then subtract one. Adding −8% and −15% misses their interaction.'},
 {id:'fx-payoff',title:'Find the FX hedge payoff',question:'The fund sells USD 20m of initial local-currency principal forward. With an FX return of −15%, what is its gross hedge payoff at quarter end?',unit:'USD millions',answer:3,tolerance:.011,hint:'Selling local currency forward gains when the local currency loses USD value. Use the initial principal hedge amount.',formula:'Gross FX payoff = −H × f = −20 × (−0.15).',solution:'The gross hedge payoff is USD 3.00m. The quarter’s hedge cost is separately 1% × 20 = USD 0.20m. The hedge covers half of the initial USD 40m local bond principal. Changes in bond value leave additional FX exposure.',mistake:'Use a positive payoff for a short local-currency hedge when the currency falls. Keep the separately charged hedge cost out of the gross payoff.'},
 {id:'cds-premium',title:'Convert the annual CDS premium',question:'CDS means credit default swap. The fund buys USD 20m of sovereign default protection at a 300 basis point annual premium. Under simple quarterly accrual, what premium does it prefund for this quarter?',unit:'USD millions',answer:.15,tolerance:.0051,hint:'100 basis points is 1 percentage point. One quarter is one fourth of the stated annual premium.',formula:'Quarterly premium = 20 × (300 / 10000) / 4.',solution:'The quarter’s premium is USD 0.15m. It is 0.75% of the protected notional. The premium is paid in every scenario, including when no credit event occurs.',mistake:'Convert basis points to a decimal annual rate, then divide by four. Use the CDS notional, not total fund NAV.'},
 {id:'liquid-cash',title:'Separate available cash from collateral',question:'The example invests 40m in local bonds and 40m in USD bonds, has no borrowing, hedges 20m of FX and buys 20m of CDS protection. Starting NAV is 100m. What cash is available at the redemption checkpoint after costs and collateral?',unit:'USD millions',answer:16.65,tolerance:.011,hint:'Collateral stays in the fund but cannot meet this checkpoint’s redemptions.',formula:'C = 100 − 40 − 40 = 20. Costs = .01×20 + .0075×20 = .35. Collateral = .10×20 + .05×20 = 3. Available = C − costs − collateral.',solution:'Available cash = 20 − 0.35 − 3 = USD 16.65m. Collateral remains an asset. Future FX and CDS payoffs cannot fund an earlier redemption.',mistake:'Deduct all prefunded costs and blocked collateral from residual cash. Do not count later derivative settlements as cash available now.'},
 {id:'cds-payout',title:'Calculate the credit protection payout',question:'In the restructuring scenario, a covered CDS credit event settles with 60% recovery. What is the gross payout on USD 20m of protection?',unit:'USD millions',answer:8,tolerance:.011,hint:'The protection pays the loss fraction of the protected notional under the stated settlement assumption.',formula:'CDS payout = P × (1 − recovery) = 20 × (1 − 0.60).',solution:'The gross payout is USD 8.00m. The USD sovereign bond separately loses 40% of its initial value. This scenario’s −40% bond return already represents that recovery. Do not add another default loss to the bond.',mistake:'Use the 40% loss fraction, not the 60% recovery fraction. Keep the premium separate from the gross payout.'},
 {id:'forced-sale',title:'Find the forced-sale loss',question:'The restructuring checkpoint requires USD 30m of redemptions. Available cash is USD 16.65m. A sale raises 85% of a bond’s marked value. What extra loss does selling enough bonds create?',unit:'USD millions',answer:2.3558823529411765,tolerance:.011,hint:'The cash deficit is 13.35m. A sale of marked value V raises 0.85V, so solve for V before finding the loss.',formula:'V = (30 − 16.65) / .85 = 15.705882353. Extra loss = .15 × V.',solution:'Sell USD 15.705882353m of marked bonds. The sale raises USD 13.35m and loses USD 2.355882353m, displayed as USD 2.36m. The example has enough marked bonds to meet the deficit. Mark-to-market losses and the extra sale discount are separate.',mistake:'Divide the cash deficit by 0.85. Taking 15% of the cash deficit understates the marked value that must be sold.'},
 {id:'investment-nav',title:'Find adjusted investment NAV',question:'In restructuring the example has residual cash 20m, prefunded costs 0.35m, marked bonds 49.5m, no borrowing, FX payoff 5m, CDS payout 8m and forced-sale loss 2.355882353m. What is adjusted investment NAV, equal to final remaining NAV plus withdrawals paid?',unit:'USD millions',answer:79.79411764705883,tolerance:.011,hint:'Add assets and derivative payoffs. Deduct costs and the extra sale loss. Collateral is already inside residual cash.',formula:'Investment NAV = 20 − .35 + 49.5 + 5 + 8 − 2.355882353.',solution:'Investment NAV is USD 79.79411765m, displayed as USD 79.79m. Relative to initial USD 100m, the investment return is −20.21%. After paying USD 30m of redemptions, remaining NAV is USD 49.79m. Investor withdrawals are distinct from investment losses.',mistake:'Do not add collateral again or count the redemption itself as an investment loss. In a borrowed book, subtract borrowing once.'}
];
const api={scenarios,example,alternatives,outcome,validate,questions,parseNumber,defaultProbabilities,quarterlyDiscountRate,validateProbabilities,expectedOutcome,stressProbabilities};if(typeof module!=='undefined')module.exports=api;root.Week11Model=api;
})(typeof window==='undefined'?globalThis:window);
