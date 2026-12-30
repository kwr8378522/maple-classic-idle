"""Real page tests for individual copies, ranking, title, and new save generation."""
import os
import smoke
from playwright.sync_api import sync_playwright

def game_features(browser):
    # Two distinct copies of one star + one item with fixed legal rolls.
    s={"schema":6,"nickname":"별빛도적","level":45,"jobTier":2,"rebirthCount":1,"meso":100000,
       "sound":False,"bgm":False,"maxStageUnlocked":2,"stageIndex":0,"lootSeq":7,
       "upgrades":{"att":200,"luk":200,"haste":20},"skills":{"4001344":20},
       "lootBag":{"i1":{"id":"2070001","uid":"i1","rarity":4,"att":10,"luk":7,"boss":7,"crit":6,"source":"0"},
                  "i2":{"id":"2070001","uid":"i2","rarity":1,"att":1,"luk":1,"haste":2,"source":"0"},
                  "i3":{"id":"field_0","uid":"i3","rarity":3,"att":5,"luk":3,"boss":3,"exp":4,"source":"0"}},
       "equipUids":{"star":"i2"},"pinStar":True,"scrollStock":{"100":1,"60":1,"10":1},"huntMarks":{"0":15},"powder":15}
    p=smoke.launch(browser,s,stepped=True)
    assert p.evaluate("window.MAPLE_CHAT.presetCount")>=1000
    assert "별빛도적" in p.inner_text("#heroTitle")
    smoke.tab(p,"stars")
    assert p.locator("[data-pick-loot=i1]").count()==1 and p.locator("[data-pick-loot=i2]").count()==1
    p.click("[data-pick-loot=i1]")
    assert "드롭 상위" in p.inner_text("#lootDetail")
    p.click("[data-loot-equip=i1]")
    assert smoke.read(p)["equipUids"]["star"]=="i1"
    # deterministic 100% successful roll, different copy unaffected
    p.click("[data-upgrade-loot=i1][data-scroll-type='100']")
    a=smoke.read(p)
    assert 1<=a["lootBag"]["i1"]["power"]<=2 and a["lootBag"]["i2"]["power"]==0
    assert "강화 상위" in p.inner_text("#lootDetail")
    p.click("[data-share=i1]")
    p.evaluate("MAPLE_CHAT.tick(8,{map:'헤네시스',level:45})")
    p.click(".wc-toggle")
    assert "월비 표창" in p.locator("#worldChatMount").inner_text()
    p.click(".wc-toggle")
    smoke.tab(p,"equip")
    p.click("[data-pick-loot=i3]")
    p.click("[data-inherit=i3]")
    assert smoke.read(p)["inheritUid"]=="i3"
    p.click("[data-loot-equip=i3]")
    p.click("[data-craft='10']");assert smoke.read(p)["scrollStock"]["10"]>=2
    p.click("[data-loot-view='catalog']")
    p.click("[data-target=field_0]")
    p.evaluate("window.savedRandom=Math.random;Math.random=()=>0.999999")
    p.click("#targetRedeem")
    p.evaluate("Math.random=window.savedRandom")
    assert any(i["rarity"]==5 for i in smoke.read(p)["lootBag"].values() if i["id"]=="field_0")
    assert "미스틱 숲의 냄비뚜껑" in p.locator("#worldChatMount").text_content()
    p.locator("#lootBanner .btn-amber").click()
    d=smoke.read(p);assert d["lootBag"][d["equipUids"]["hat"]]["rarity"]==5
    assert len([i for i in smoke.read(p)["lootBag"].values() if i["id"]=="field_0"])>=2
    smoke.tab(p,"book");assert p.is_visible("#rankMount")
    p.click("#dojo");smoke.tick(p,5)
    d=smoke.read(p);assert d["bestFloor"]==1 and d["dojoTime"]>0
    crystal=d["rebirthCrystals"]
    p.click("#dojoReplay");smoke.tick(p,5)
    assert smoke.read(p)["bestFloor"]==1 and smoke.read(p)["rebirthCrystals"]==crystal
    smoke.tab(p,"rebirth");p.click("#btnOpenRebirth");p.click("#btnRbConfirm")
    d=smoke.read(p)
    assert d["rebirthCount"]==2 and "i1" in d["lootBag"] and "i3" in d["lootBag"] and d["nickname"]=="별빛도적"
    assert d["lootBag"]["i1"]["power"]==a["lootBag"]["i1"]["power"]
    p.set_viewport_size({"width":320,"height":640})
    for tab in ("equip","stars","book","rebirth"):
        smoke.tab(p,tab)
        assert p.evaluate("document.documentElement.scrollWidth<=innerWidth && tabBody.scrollWidth<=tabBody.clientWidth+1"),tab
    p.close()
    print("Nickname, 1515+ chat, independent star copies, upgrade ranks, share, craft, target exchange, inheritance, dojo replay, mobile UI OK",flush=True)

def new_save(browser):
    p=smoke.launch(browser,None,title=True,stepped=True)
    p.evaluate("localStorage.setItem('maple_classic_idle_nl_v1',JSON.stringify({level:999,rebirthCount:99,jobTier:4}))")
    smoke.enter_game(p)
    d=smoke.read(p)
    assert d["level"]==1 and d["rebirthCount"]==0 and d["schema"]==6
    assert p.evaluate("JSON.parse(localStorage.getItem('maple_classic_idle_nl_v1')).level")==999
    assert d["nickname"]=="테스트캐릭터"
    p.close()
    print("v0.5 save untouched; v0.6 starts new character",flush=True)

if __name__=="__main__":
    with sync_playwright() as pw:
        b=pw.chromium.launch(executable_path=os.environ.get("CHROMIUM_PATH"))
        game_features(b);new_save(b);b.close()
    assert not smoke.ERRORS,smoke.ERRORS[:3]
