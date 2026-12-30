"""v0.5 regression tests using real page entry and storage, not production saves."""
import os
import smoke
from playwright.sync_api import sync_playwright

def features(browser):
    s={"level":125,"jobTier":4,"rebirthCount":5,"sound":False,"bgm":False,"meso":20000,"sp":20,
       "ownedStars":{"2070000":1,"2070002":20,"2070006":10,"2070004":6},
       "upgrades":{"att":200,"luk":200,"haste":30},"skills":{"4121007":20},"maxStageUnlocked":8,
       "quests":{"chapter":0},"hardShards":9,"records":{"n0":True},"activeTab":"stats"}
    p=smoke.launch(browser,s,stepped=True)
    p.click("#questButton")
    assert p.is_enabled("[data-first-rebirth]")
    p.click("[data-first-rebirth]")
    assert smoke.read(p)["rebirthCrystals"]==5
    assert p.is_disabled("[data-first-rebirth]")
    p.click("#closeQuests")
    smoke.tab(p,"job")
    p.click("#careerClaim")
    assert smoke.read(p)["rebirthCrystals"]==31
    assert p.is_disabled("#careerClaim")
    smoke.tab(p,"stars")
    p.click("[data-star-strategy='boss']")
    assert smoke.read(p)["starStrategy"]=="boss" and not smoke.read(p)["pinStar"]
    assert p.locator(".compare-row").count()>=1
    smoke.tab(p,"equip")
    p.click("[data-loot-view='bag']")
    assert p.locator("#tabBody [data-buy-loot]").count()==0
    p.click("[data-loot-view='shop']")
    assert p.locator("#tabBody [data-buy-loot]").count()>0
    p.click("#stageSelectBtn");p.click("[data-tier='2']")
    assert "예상 분당 EXP" in p.inner_text("#stageListBody")
    p.click("[data-stage='0']")
    p.click("#btnChallengeBoss");smoke.tick(p,3)
    assert smoke.read(p)["hardShards"]==0 and smoke.read(p)["rebirthCrystals"]==32
    smoke.tab(p,"rebirth")
    p.check("[data-auto='stats']");p.check("[data-auto='skills']");p.check("[data-auto='job']")
    before=smoke.read(p)
    smoke.tick(p,6)
    after=smoke.read(p)
    assert sum(after["upgrades"].values())>sum(before["upgrades"].values())
    assert after["sp"]<before["sp"]
    p.click("#btnOpenRebirth");p.click("#btnRbConfirm")
    after=smoke.read(p)
    assert after["automation"]["job"] and after["quests"]["firstRebirthClaimed"] and after["careerRewards"]==4
    assert after["records"]["n0"] and after["records"]["h0"]
    p.close()
    print("Independent quest, career, presets, shop/bag, estimates, HARD shards, automation, rebirth migration OK",flush=True)

def save_conflict(browser):
    p=smoke.launch(browser,{"level":32,"jobTier":1,"sound":False,"bgm":False},stepped=True)
    p.click("#btnSaveModal");p.click("#btnManualSave")
    other={**smoke.read(p),"level":99}
    p.evaluate("([key,save])=>localStorage.setItem(key,JSON.stringify(save))",[smoke.KEY,other])
    p.click("#btnManualSave")
    assert smoke.read(p)["level"]==99
    assert "저장 중지" in p.inner_text("#saveWarning")
    p.reload();smoke.enter_game(p)
    assert not p.is_visible("#saveWarning")
    assert smoke.read(p)["level"]==99
    p.close()
    print("Conflict warning and overwrite protection OK",flush=True)

def difficulty_and_low_fps(browser):
    base={"level":35,"jobTier":1,"rebirthCount":5,"sound":False,"bgm":False,
          "upgrades":{"att":20,"luk":20,"haste":10},"skills":{"4001344":20},"stageIndex":2,"maxStageUnlocked":2}
    results=[]
    for difficulty,frame_ms in [(0,20),(1,20),(2,20),(0,100)]:
        p=smoke.launch(browser,{**base,"difficulty":difficulty},stepped=True)
        p.evaluate("""()=>{let seed=9;Math.random=()=>((seed=Math.imul(1664525,seed)+1013904223>>>0)/4294967296)}""")
        p.evaluate("ms=>window.advanceCombat(60,ms)",frame_ms)
        p.click("#btnSaveModal");p.click("#btnManualSave")
        after=smoke.read(p)
        def need(lv):
            return round(32*lv**1.38 if lv<10 else 62*lv**1.54 if lv<30 else 45*lv**1.8 if lv<70 else 32*lv**2.02 if lv<120 else 28*lv**2.18)
        gained=after["exp"]+sum(need(lv) for lv in range(base["level"],after["level"]))
        results.append((difficulty,frame_ms,after["totalKills"],gained,after["meso"]))
        p.close()
    assert all(r[2]>0 and r[3]>0 and r[4]>0 for r in results)
    # Slow display frames should not drop five times as much simulation time.
    assert .65<=results[3][2]/results[0][2]<=1.35,results
    print("60-second real combat by difficulty and frame interval (tier, ms/frame, kills, XP, meso):",results,flush=True)

if __name__=="__main__":
    with sync_playwright() as pw:
        b=pw.chromium.launch(executable_path=os.environ.get("CHROMIUM_PATH"))
        features(b);save_conflict(b);difficulty_and_low_fps(b);b.close()
    assert not smoke.ERRORS,smoke.ERRORS[:3]
