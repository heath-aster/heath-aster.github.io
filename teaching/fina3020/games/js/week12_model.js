/* Week 12 external guarantee model. Dollar amounts are USD millions; one illustrative
   project period. Loss is loan loss BEFORE the external guarantee, AFTER sponsor equity.
   Keep this distinct from junior capital replacing senior principal. */
const Week12Model = (() => {
    const scenarios = Object.freeze([
        Object.freeze({name:'Baseline',p:0.10,loss:60,limit:2}),
        Object.freeze({name:'Stress',p:0.15,loss:70,limit:2.5})
    ]);
    function outcome(fl, sub, grant, shock=false) {
        for(const v of [fl,sub,grant]) if(!Number.isFinite(v)||v<0) throw Error('Support must be a nonnegative amount in USD millions.');
        const {p,loss,limit}=scenarios[shock?1:0], budget=fl+sub+grant;
        const publicLoss=Math.min(loss,fl), seniorLoss=Math.max(0,loss-fl), expectedLoss=p*seniorLoss;
        const lossRate=100*expectedLoss/80, requiredProtection=Math.max(0,loss-(limit/100*80)/p);
        const feasible=budget<=20+1e-9, mobilized=feasible&&lossRate<=limit+1e-9;
        return {budget,p,loss,limit,publicLoss,seniorLoss,expectedPublicLoss:p*publicLoss,expectedLoss,lossRate,requiredProtection,feasible,mobilized,privateCapital:mobilized?80:0,leverage:budget>0?(mobilized?80:0)/budget:null};
    }
    function junior(J,shock=false) {
        if(!Number.isFinite(J)||J<0||J>=100)throw Error('Junior capital must lie from 0 to less than 100.');
        const {p,loss}=scenarios[shock?1:0],senior=100-J,seniorLoss=Math.max(0,loss-J);
        return {senior,seniorLoss,lossRate:100*p*seniorLoss/senior,required:(p*loss-2)/(p-.02)};
    }
    // Separate decision exercise. The original 10%/15% loss-only example above
    // remains unchanged. These lower default probabilities let students compare
    // funding and declining a loan rather than finding every package infeasible.
    const decisionScenarios = Object.freeze([
        Object.freeze({name:'Case A: lower default losses',p:0.03,loss:60,limit:2}),
        Object.freeze({name:'Case B: higher default losses',p:0.04,loss:70,limit:2.5})
    ]);
    const lendingTerms = Object.freeze({principal:80,interestRate:0.085,discountRate:0.05,publicBudget:20});
    function decision(fl,sub,grant,shock=false,probability=null) {
        for(const v of [fl,sub,grant]) if(!Number.isFinite(v)||v<0)throw Error('Support must be a nonnegative amount in USD millions.');
        const scenario=decisionScenarios[shock?1:0],p=probability==null?scenario.p:probability;
        if(!Number.isFinite(p)||p<0||p>1)throw Error('Default probability must lie from 0 to 1.');
        const {principal,interestRate,discountRate,publicBudget}=lendingTerms,{loss,limit}=scenario;
        const budget=fl+sub+grant,publicLoss=Math.min(loss,fl),seniorLoss=Math.max(0,loss-fl);
        const expectedLoss=p*seniorLoss,lossRate=100*expectedLoss/principal;
        // At time 0 the lender pays the principal and receives subsidy S.
        // At time 1 calm repayment includes interest. Default has partial
        // principal recovery plus the guarantee payout, with no interest.
        // H is preparation spending with no modelled lender-cash-flow effect.
        const calmPayment=principal*(1+interestRate),defaultPayment=principal-seniorLoss;
        const calmNPV=sub+calmPayment/(1+discountRate)-principal;
        const defaultNPV=sub+defaultPayment/(1+discountRate)-principal;
        const expectedNPV=(1-p)*calmNPV+p*defaultNPV;
        const feasible=budget<=publicBudget+1e-9,npvPass=expectedNPV>=-1e-9,lossPass=lossRate<=limit+1e-9;
        const mobilized=feasible&&npvPass&&lossPass;
        const requiredProtection=p===0?0:Math.max(0,loss-(limit/100*principal)/p);
        return {budget,p,loss,limit,principal,interestRate,discountRate,publicLoss,seniorLoss,
            expectedPublicLoss:p*publicLoss,expectedPublicCost:sub+grant+p*publicLoss,
            expectedLoss,lossRate,requiredProtection,calmPayment,defaultPayment,calmNPV,defaultNPV,
            expectedNPV,npvPass,lossPass,feasible,mobilized,privateCapital:mobilized?principal:0,
            leverage:budget>0?(mobilized?principal:0)/budget:null};
    }
    // Public objective: commit the least budget that meets both lender tests.
    // A dollar of upfront subsidy raises NPV by $1. A dollar of guarantee raises
    // expected NPV by p/(1+r), so extra guarantee is costlier than subsidy once
    // the required loss protection is in place. Preparation spending is zero.
    function minimumSupport(shock=false,probability=null) {
        const unsupported=decision(0,0,0,shock,probability),guarantee=unsupported.requiredProtection;
        const protectedLoan=decision(guarantee,0,0,shock,probability);
        const subsidy=Math.max(0,-protectedLoan.expectedNPV);
        return {guarantee,subsidy,grant:0,...decision(guarantee,subsidy,0,shock,probability)};
    }
    function parse(text) {
        // Accept standard thousands separators and a trailing percent sign, not partial numbers.
        const s=String(text).trim().replace(/%\s*$/,'').trim();
        if(!/^[+-]?(?:(?:\d+|\d{1,3}(?:,\d{3})+)(?:\.\d+)?|\.\d+)$/.test(s))return NaN;
        return Number(s.replace(/,/g,''));
    }
    return {scenarios,outcome,junior,decisionScenarios,lendingTerms,decision,minimumSupport,parse};
})();
if(typeof module!=='undefined')module.exports=Week12Model;
