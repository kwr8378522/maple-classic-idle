"""Browser regression for new market, builds, drops, titles, dojo and large damage."""
import os
import smoke
from playwright.sync_api import sync_playwright

def save_fixture():
    return {"schema":6,"nickname":"메이플검증","level":85,"jobTier":3,"rebirthCount":1,
      "meso":100000000,"sound":False,"bgm":False,"maxStageUnlocked":4,"stageIndex":0,
      "lootSeq":10,"bestFloor":4,"dojoTime":1.5,"rebirthCrystals":12,
      "upgrades":{"att":250,"luk":250,"haste":6},"skills":{"4001344":20},
      "lootBag":{
        "i1":{"id":"2070001","uid":"i1","rarity":4,"att":10,"luk":7,"crit":7,"boss":7,"source":"0:0:1"},
        "i2":{"id":"2070001","uid":"i2","rarity":1,"att":3,"luk":1,"haste":2,"source":"0:0:1"},
        "i3":{"id":"field_0","uid":"i3","rarity":3,"att":5,"luk":3,"boss":3,"exp":4,"source":"0:0:1"},
        "i4":{"id":"field_0","uid":"i4","rarity":1,"att":0,"luk":0,"meso":1,"source":"0:0:1"},
        "i5":{"id":"field_0","uid":"i5","rarity":0,"att":0,"luk":0,"source":"0:0:0"},
        "i6":{"id":"field_0","uid":"i6","rarity":1,"att":0,"luk":0,"crit":1,"source":"0:0:1"}},
      "collection":{"2070001:4":True,"field_0:3":True,"field_0:1":True},
      "equipUids":{"star":"i2","hat":"i3"},"pinStar":True,
      "scrollStock":{"100":1,"60":1,"10":1},"huntMarks":{"0":15},"powder":15}

def exercise(browser):
    p=smoke.launch(browser,save_fixture(),stepped=True)
    p.on("dialog",lambda dialog:dialog.accept())
    s=smoke.read(p)
    assert s["nickname"]=="메이플검증" and s["schema"]==6 and s["lootBag"]["i1"]["rarity"]==4
    smoke.tab(p,"equip")
    # Lock a low-rarity duplicate, then bulk salvage only unprotected duplicates.
    p.click("[data-pick-loot=i4]")
    p.click("[data-lock-loot=i4]")
    assert smoke.read(p)["lockedLoot"]["i4"]
    p.click("#bulkSalvage")
    s=smoke.read(p);assert "i4" in s["lootBag"] and "i5" not in s["lootBag"] and "i3" in s["lootBag"] and s["powder"]>15
    # Collapsing does not prevent reopening; stateful and persistent builds.
    p.click("#compactLoot");assert not p.is_visible("[data-salvage=i4]")
    p.click("#compactLoot");assert p.is_visible("[data-salvage=i4]")
    p.locator("#gearBuilds summary").click()
    p.click("[data-build-mode=crit]")
    p.click("#applyBuild")
    assert smoke.read(p)["equipUids"]["star"]=="i1"
    p.click("#saveBuild");assert smoke.read(p)["gearPresets"]["crit"]["star"]=="i1"
    smoke.tab(p,"stars");p.click("[data-pick-loot=i2]");p.click("[data-loot-equip=i2]")
    smoke.tab(p,"equip")
    if not p.locator("#gearBuilds").evaluate("(el)=>el.open"):p.locator("#gearBuilds summary").click()
    p.click("[data-build-mode=crit]");p.click("#loadBuild")
    assert smoke.read(p)["equipUids"]["star"]=="i1"
    # Stable NPC stock, actual purchase, no duplicate sale or purchase.
    p.click("[data-loot-view=market]")
    p.locator(".market-card [data-market-buy]:enabled").first.wait_for()
    offer=p.locator(".market-card [data-market-buy]:enabled").first.get_attribute("data-market-buy")
    before=smoke.read(p)
    p.click("[data-market-buy='"+offer+"']")
    after=smoke.read(p);assert after["meso"]<before["meso"] and after["collection"]==before["collection"]
    acquired=list(set(after["lootBag"])-set(before["lootBag"]));assert len(acquired)==1
    uid=acquired[0];assert after["lootBag"][uid]["source"]=="market"
    assert p.is_disabled("[data-market-buy='"+offer+"']")
    p.click("[data-market-tab=sell]")
    assert p.is_disabled("[data-market-sell=i4]") and p.is_disabled("[data-market-sell=i1]")
    p.click("[data-market-sell='"+uid+"']")
    sold=smoke.read(p);assert uid not in sold["lootBag"] and before["meso"]>sold["meso"]>after["meso"]
    p.click("[data-market-tab=history]");assert "구매" in p.inner_text("#freeMarket") and "판매" in p.inner_text("#freeMarket")
    # Target exchange drops remain true drops, celebrating and filing the item.
    p.click("[data-loot-view=catalog]");p.click("[data-target=field_0]")
    p.evaluate("window.savedRandom=Math.random;Math.random=()=>0.999999")
    p.click("#targetRedeem");p.evaluate("Math.random=window.savedRandom")
    s=smoke.read(p);assert s["recentLoot"][0]["rarity"]==5 and s["recentLoot"][0]["status"]=="stored"
    assert p.locator(".lc-celebration[data-rarity='5']").count()==1
    assert "미스틱 숲의 냄비뚜껑" in p.locator("#worldChatMount").text_content()
    p.locator("#lootBanner .btn-amber").click()
    # Large hits are actually rendered with a Korean-unit label.
    p.evaluate("""() => {
      window.hitLabels=[];const maps=Object.values(window.MAPLE_DAMAGE_CLASSIC_UNITS);
      const unitSources=new Set(maps.flatMap(m=>Object.values(m).map(i=>i.src)));
      const digitSources=new Set(Object.values(__MAPLE_ASSETS__.damage).flatMap(m=>Object.entries(m).filter(([k])=>/^[0-9]$/.test(k)).map(([,i])=>i.src)));
      const original=CanvasRenderingContext2D.prototype.drawImage;
      CanvasRenderingContext2D.prototype.drawImage=function(im,...a){if(unitSources.has(im?.src))hitLabels.push('unit');if(digitSources.has(im?.src))hitLabels.push('digit');return original.call(this,im,...a)};
      }""")
    p.wait_for_timeout(500)
    smoke.tick(p,3)
    assert p.evaluate("hitLabels.includes('unit') && hitLabels.includes('digit')")
    smoke.tab(p,"book")
    assert "미스틱" in p.inner_text("#recentLootMount")
    p.click("[data-title-id=mystic]");assert smoke.read(p)["titleId"]=="mystic"
    # First 5th-floor gate grants special rewards only once.
    prior=smoke.read(p)
    p.click("#dojo")
    assert "관문" in p.inner_text("#bossName")
    smoke.tick(p,5)
    s=smoke.read(p);assert s["bestFloor"]==5 and s["scrollStock"]["10"]==prior["scrollStock"]["10"]+1
    assert s["rebirthCrystals"]==prior["rebirthCrystals"]+8
    p.click("#dojoReplay");smoke.tick(p,5)
    after=smoke.read(p);assert after["rebirthCrystals"]==s["rebirthCrystals"] and after["scrollStock"]["10"]==s["scrollStock"]["10"]
    p.set_viewport_size({"width":320,"height":640});smoke.tab(p,"equip");p.click("[data-loot-view=market]")
    assert p.evaluate("document.documentElement.scrollWidth<=innerWidth && tabBody.scrollWidth<=tabBody.clientWidth+1")
    # Refresh local save retains locks, title, preset, market and loot history.
    p.reload();p.keyboard.press("Escape");p.click("#startGame");p.wait_for_selector("#titleScreen",state="detached");p.wait_for_selector("#tabBody .loot-detail")
    s=smoke.read(p);assert s["lockedLoot"]["i4"] and s["titleId"]=="mystic" and len(s["market"]["history"])==2 and s["recentLoot"]
    assert s["gearPresets"]["crit"]["star"]=="i1"
    p.close();print("v0.7 market, inventory lock, batch salvage, build preset, actual drop history, celebration, Korean damage, title, dojo reward and save OK",flush=True)

def hd_density(browser):
    p=smoke.launch(browser,save_fixture(),stepped=True,device_scale_factor=3)
    p.set_viewport_size({"width":430,"height":932})
    p.wait_for_timeout(500)
    assert p.evaluate("damageCanvas.width===gameCanvas.width && gameCanvas.width===Math.floor(canvasWrap.clientWidth*1.5)")
    p.click("#btnToggleDmgWin");assert p.inner_text("#btnDmgQuality")=="클래식"
    assert p.inner_text("#btnDmgFormat")=="간략"
    p.click("#btnDmgFormat");assert p.inner_text("#btnDmgFormat")=="최소" and smoke.read(p)["dmgFormat"]=="minimal"
    p.click("#btnDmgFormat");assert p.inner_text("#btnDmgFormat")=="상세" and smoke.read(p)["dmgFormat"]=="full"
    p.click("#btnDmgFormat");assert p.inner_text("#btnDmgFormat")=="간략" and smoke.read(p)["dmgFormat"]=="brief"
    p.set_viewport_size({"width":320,"height":700})
    assert p.evaluate("damageWindow.scrollWidth<=damageWindow.clientWidth+1")
    p.set_viewport_size({"width":430,"height":932})
    p.click("#btnDmgQuality")
    assert p.evaluate("damageCanvas.width===canvasWrap.clientWidth*3 && gameCanvas.width===Math.floor(canvasWrap.clientWidth*1.5)")
    p.click("#btnDmgScale");assert smoke.read(p)["dmgScale"]==1 and smoke.read(p)["dmgQuality"]=="hd"
    p.click("#btnDmgQuality");assert p.evaluate("damageCanvas.width===gameCanvas.width")
    p.click("#btnCloseDmgWin")
    assert p.evaluate("getComputedStyle(damageCanvas).pointerEvents==='none'")
    smoke.tick(p,2)
    p.close()
    print("High-DPI damage canvas at 3× density; game background remains 1.5×",flush=True)

if __name__=="__main__":
    with sync_playwright() as pw:
        b=pw.chromium.launch(executable_path=os.environ.get("CHROMIUM_PATH")); exercise(b); hd_density(b); b.close()
    assert not smoke.ERRORS,smoke.ERRORS[:3]
