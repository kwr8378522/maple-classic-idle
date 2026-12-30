"""Timed first-life route in Chromium. Skip painting only, never grant stats or rewards."""
import os
import smoke
from playwright.sync_api import sync_playwright

def route(browser, seed, cadence):
    page = smoke.launch(browser, None, stepped=True)
    page.evaluate("""seed => {
      Math.random = () => ((seed = Math.imul(1664525, seed) + 1013904223 >>> 0) / 4294967296);
      document.querySelector('#btnSound[aria-pressed=true]')?.click();
      document.querySelector('#btnBgm[aria-pressed=true]')?.click();
    }""", seed)
    times = page.evaluate("""([key,cadence]) => {
      const click = sel => document.querySelector(sel)?.click();
      const tab = name => click('[role=tab][data-tab='+name+']');
      const milestones = {};
      for (let t=5;t<=1800;t+=5) {
        window.advanceCombat(5);
        click('#btnManualSave');
        const s = JSON.parse(localStorage.getItem(key));
        for (const lv of [5,10,15,22,30]) if (s.level>=lv) milestones[lv] ??= t;
        if (s.level >= 30) {
          tab('rebirth'); click('#btnOpenRebirth'); click('#btnRbConfirm');
          milestones.rebirth = JSON.parse(localStorage.getItem(key)).rebirthCount;
          break;
        }
        if (t % cadence) continue;
        if (s.level >= 10 && !s.jobTier) {
          tab('job'); click('[data-job="1"]'); click('#btnJobAction'); click('#btnJobCancel');
        }
        if (s.level >= 2) {
          tab('skills');
          if (s.level<10) click('[data-sk="0001000"]');
          else { click('[data-sk5="4001344"]'); click('[data-sk="4001344"]'); }
        }
        tab('stats');
        for (const stat of ['att','luk','exp','haste']) click('[data-up='+stat+']');
        if (s.level>=10 && !s.autoBoss) {
          click('#btnBossMenu'); click('#btnToggleAutoBoss'); click('#btnCloseBossModal');
        }
        if (s.stageIndex<2) click('#btnNextStage');
      }
      return milestones;
    }""", [smoke.KEY, cadence])
    page.close()
    print(f"seed {seed}, check every {cadence}s, milestones in seconds", times, flush=True)
    assert times.get("rebirth") == 1 and times["30"] <= 1800

if __name__ == "__main__":
    smoke.GAME = smoke.GAME.replace(b'      renderFrame();', b'      /* skip scene painting */')
    with sync_playwright() as pw:
        browser = pw.chromium.launch(executable_path=os.environ.get("CHROMIUM_PATH"))
        for seed, cadence in [(seed,cadence) for seed in (11,22) for cadence in (30,60,120,180)]:
            route(browser,seed,cadence)
        browser.close()
    assert not smoke.ERRORS, smoke.ERRORS[:3]
