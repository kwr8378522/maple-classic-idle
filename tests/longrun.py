"""Repeated active-play route and checkpoints; actual combat loop, no injected stats."""
import os
import smoke
from playwright.sync_api import sync_playwright

def run(browser, seed=22):
    p=smoke.launch(browser,None,stepped=True)
    p.evaluate("""seed=>{
      Math.random=()=>((seed=Math.imul(1664525,seed)+1013904223>>>0)/4294967296);
      document.querySelector('#btnSound[aria-pressed=true]')?.click();
      document.querySelector('#btnBgm[aria-pressed=true]')?.click();
    }""",seed)
    total=0
    for target in range(1,21):
        result=p.evaluate("""([key,target])=>{
          const click=sel=>{const b=document.querySelector(sel);if(b&&!b.disabled)b.click();};
          const tab=name=>click('[role=tab][data-tab='+name+']');
          const save=()=>{click('#btnManualSave');return JSON.parse(localStorage.getItem(key))};
          const close=()=>{for(const id of ['closeQuests','btnJobCancel','btnCloseBossModal','btnCloseStageModal','awayOK']){let b=document.getElementById(id);if(b?.offsetParent) b.click()}};
          // First-life check every 60s; following lives have a more active route.
          const cadence=target===1?60:15;
          if(target>1){
            tab('rebirth');
            for(let i=0;i<4;i++)for(const b of ['chrono','shadowBook','memory','prodigy','mapleLeaf','starSeeker'])click('[data-rbup='+b+']');
            for(const k of ['stats','skills','job']){
              const b=document.querySelector('[data-auto='+k+']');if(b&&!b.disabled&&!b.checked)b.click();
            }
            click('[data-auto-strategy="growth"]');
          }
          for(let t=5;t<=1800;t+=5){
            window.advanceCombat(5);const s=save();
            if(s.level>=Math.max(30,s.runStart+10)){
              close();tab('rebirth');click('#btnOpenRebirth');click('#btnRbConfirm');
              const a=save();
              if(a.rebirthCount===target)return {seconds:t,level:s.level,crystals:a.rebirthCrystals};
            }
            if(t%cadence)continue;
            close();
            if(s.level>=10&&!s.jobTier){tab('job');click('[data-job="1"]');click('#btnJobAction');click('#btnJobCancel');}
            tab('skills');
            if(!s.jobTier&&s.level<10)click('[data-sk="0001000"]');
            else{click('[data-sk5="4001344"]');click('[data-sk="4001344"]');}
            tab('stats');click('[data-qty="max"]');
            for(const k of ['att','luk','exp','haste'])click('[data-up='+k+']');
            if(s.level>=10&&!s.autoBoss){click('#btnBossMenu');click('#btnToggleAutoBoss');click('#btnCloseBossModal');}
            if(s.stageIndex<2)click('#btnNextStage');
          }
          return {failed:true, level:save().level};
        }""",[smoke.KEY,target])
        assert not result.get("failed"),(target,result)
        total+=result["seconds"]
        if target in (1,5,10,20):print(f"rebirth {target}: cumulative {total}s; latest {result}",flush=True)
    p.close()

if __name__=="__main__":
    smoke.GAME=smoke.GAME.replace(b"      renderFrame();",b"      /* skip scene painting */")
    with sync_playwright() as pw:
        b=pw.chromium.launch(executable_path=os.environ.get("CHROMIUM_PATH"));run(b);b.close()
    assert not smoke.ERRORS,smoke.ERRORS[:3]
