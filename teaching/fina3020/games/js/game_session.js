/* Browser-tab practice progress and stage navigation. */
const FINA3020GameSession = {
    create(config) {
        const stageCount=config.stageCount||5;
        const version=config.version||'2026-10-04-later-games-v1', key=config.storageKey;
        const el=id=>document.getElementById(id);
        const state={stage:1,maxStage:1};
        const message=text=>{
            el('game-message').textContent=text;
            config.onMessage?.(text);
        };
        const getFields=()=>Object.fromEntries(config.fields.map(id=>[id,el(id).value]));
        const snapshot=()=>({...state,version,fields:getFields(),choices:config.getChoices?.()||{}});
        function save() {
            FINA3020Storage.setItem(key,JSON.stringify(snapshot()));
            el('draft-status').textContent=FINA3020Storage.available
                ? 'Progress is saved in this tab. Click an unlocked tab to go back.'
                : 'Progress is available while this page is open.';
        }
        function validate(n) {
            const error=config.validate?.(n);
            if(error) {message(error);return false;} return true;
        }
        function show() {
            for(let i=1;i<=stageCount;i++) {
                el('stage-'+i+'-panel').style.display=i===state.stage?'block':'none';
                const b=el('step-'+i); b.disabled=i>state.maxStage;
                b.className='stepper-step'+(i===state.stage?' active':i<=state.maxStage?' completed':'');
                if(i===state.stage)b.setAttribute('aria-current','step');else b.removeAttribute('aria-current');
            }
            config.onShow?.(state.stage); config.onAfterShow?.(state.stage);
        }
        function navigate(n,backTab=false) {
            if(!Number.isInteger(n)||n<1||n>stageCount||n>(backTab?state.maxStage:state.maxStage+1)) return;
            if(n>state.stage&&!validate(n)) return;
            if(n===3 && state.maxStage<3) for(const [from,to] of config.copyToShock||[]) el(to).value=el(from).value;
            state.stage=n;state.maxStage=Math.max(state.maxStage,n);
            message('');show();save();window.scrollTo?.({top:0,behavior:'smooth'});
        }
        function restore(record) {
            if(!record||record.version!==version)return;
            for(const id of config.fields) if(typeof record.fields?.[id]==='string') {
                const input=el(id), v=record.fields[id];
                if(input.type==='range' && (!Number.isFinite(Number(v))||Number(v)<Number(input.min)||Number(v)>Number(input.max)))continue;
                input.value=v;
            }
            config.setChoices?.(record.choices||{});
            state.maxStage=Number.isInteger(record.maxStage)?Math.max(1,Math.min(stageCount,record.maxStage)):1;
            state.stage=Number.isInteger(record.stage)?Math.max(1,Math.min(state.maxStage,record.stage)):1;
        }
        function start() {
            try {restore(JSON.parse(FINA3020Storage.getItem(key)||'null'));} catch(_){message('The saved draft could not be read. You can start again.');}
            show();save();
            document.addEventListener('input',save);
            document.addEventListener('change',save);
            document.addEventListener('click',save);
        }
        return {state,start,save,navigate,jump:n=>navigate(n,true)};
    }
};
