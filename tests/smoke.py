"""Exercise the shipped page with synthetic saves in isolated Chromium profiles."""
import os
from pathlib import Path

from playwright.sync_api import sync_playwright

GAME = (Path(__file__).resolve().parents[1] / "index.html").read_bytes()
KEY = "maple_classic_idle_nl_v2"
ORIGIN = "https://idle.test/"
ERRORS = []


def enter_game(page):
    if page.is_visible("#prologue"):
        page.keyboard.press("Escape")
    if page.is_visible("#nicknameInput") and not page.locator("#nicknameInput").input_value():
        page.fill("#nicknameInput","테스트캐릭터")
    page.click("#startGame")
    page.wait_for_selector("#titleScreen", state="detached")
    page.wait_for_selector("#tabBody .item-card")


def launch(browser, save, stepped=False, title=False, device_scale_factor=1, **page_options):
    page = browser.new_page(viewport={"width": 390, "height": 844}, color_scheme="dark", device_scale_factor=device_scale_factor, **page_options)
    page.set_default_timeout(5000)
    page.on("pageerror", lambda e: ERRORS.append(str(e)))
    page.on("console", lambda m: ERRORS.append(m.text) if m.type == "error" else None)
    # Serve only in-memory responses. Never touch a real game or local storage.
    page.route("**/*", lambda r: r.fulfill(content_type="text/html; charset=utf-8",
                                           body=GAME if r.request.url == ORIGIN else b""))
    page.goto(ORIGIN + "setup")
    if save is not None:
        page.evaluate("([key,data]) => localStorage.setItem(key,JSON.stringify(data))", [KEY, save])
    page.add_init_script("""{
      const original = AudioBufferSourceNode.prototype.start;
      window.ticks = [];
      AudioBufferSourceNode.prototype.start = function(...args) {
        if (this.buffer && Math.abs(this.buffer.duration - .061) < .0001)
          window.ticks.push(performance.now());
        return original.apply(this,args);
      };
    }""")
    if stepped:
        # Advance only the game's animation loop so individual casts are testable.
        page.add_init_script("""{
          const raf = window.requestAnimationFrame.bind(window);
          let frame, now;
          window.requestAnimationFrame = cb => {
            if (cb.name !== 'step') return raf(cb);
            frame = cb;
            if (now === undefined) now = performance.now();
          };
          window.advanceCombat = (seconds, frameMs=20) => {
            for (let i=0; i<Math.round(seconds*1000/frameMs); i++) frame(now += frameMs);
          };
        }""")
    page.goto(ORIGIN)
    if not title:
        enter_game(page)
    return page


def read(page, suffix=""):
    return page.evaluate("k => JSON.parse(localStorage.getItem(k))", KEY + suffix)


def tab(page, name):
    page.click(f'[role="tab"][data-tab="{name}"]')


def assert_same_paint(normal, dark):
    if normal != dark:
        # Chromium may quantize a few antialiased composite pixels by one
        # or two RGB levels when Auto Dark is toggled. Still reject *any*
        # substantive recoloring and keep the computed-style checks above.
        from io import BytesIO
        from PIL import Image, ImageChops
        before = Image.open(BytesIO(normal)).convert("RGB")
        after = Image.open(BytesIO(dark)).convert("RGB")
        assert before.size == after.size
        delta = ImageChops.difference(before, after)
        assert max(hi for _, hi in delta.getextrema()) <= 2
        changed = sum(any(pixel) for pixel in delta.getdata())
        assert changed <= before.width * before.height * .001, changed


def title_screen(browser):
    page = launch(browser, None, title=True, stepped=True)
    assert page.is_visible("#playIntro")
    page.evaluate("""() => {
        window.introCues = []; window.titleLoops = [];
        const original = AudioBufferSourceNode.prototype.start;
        AudioBufferSourceNode.prototype.start = function(...args) {
          if (this.loop === true) titleLoops.push([this.buffer.duration, this.context.state]);
          else if (this.buffer && Math.abs(this.buffer.duration - .061) >= .0001)
            introCues.push([this.buffer.duration, this.context.state, document.getElementById("titleScreen")?.dataset.scene]);
          return original.apply(this, args);
        };
    }""")
    page.click("#playIntro")
    page.wait_for_selector("#titleScreen[data-scene=wz]", timeout=8000)
    page.wait_for_function("""() => {
      const c = document.getElementById("wzCanvas");
      if (!c || c.width === 0 || c.height === 0) return false;
      const d = c.getContext("2d").getImageData(0, 0, c.width, c.height).data;
      for (let i = 0; i < d.length; i += 16) {
        if (d[i] < 250 || d[i + 1] < 250 || d[i + 2] < 250) return true;
      }
      return false;
    }""", timeout=8000)
    assert page.is_visible("#wzCanvas")
    page.wait_for_selector("#titleScreen[data-scene=nexon]", timeout=8000)
    assert page.is_visible("#nexonLogoImg")
    assert page.evaluate("""() => {
      const img = document.getElementById("nexonLogoImg");
      const r = img.getBoundingClientRect();
      return img.complete && img.naturalWidth === 328 && img.naturalHeight === 260 &&
        r.left >= 0 && r.top >= 0 && r.right <= innerWidth && r.bottom <= innerHeight &&
        Math.abs((r.left + r.right) / 2 - innerWidth / 2) <= 2 &&
        Math.abs((r.top + r.bottom) / 2 - innerHeight / 2) <= 2;
    }""")
    page.wait_for_selector("#titleScreen[data-scene=book]", timeout=8000)
    page.wait_for_selector('#titleBgm[data-status="playing"]', timeout=8000)
    assert page.evaluate("titleLoops.length===1 && titleLoops[0][0]>60 && titleLoops[0][1]==='running'")
    cues = page.evaluate("introCues")
    assert len(cues) == 2, cues
    assert 5.2 < cues[0][0] < 5.7 and cues[0][1] == "running" and cues[0][2] == "wz", cues
    assert 1.7 < cues[1][0] < 2.2 and cues[1][1] == "running" and cues[1][2] == "nexon", cues
    assert page.inner_text("#titleMusicStatus") == "메이플스토리 오리지널 타이틀 BGM"
    assert page.inner_text("#startGame") == "게임 시작"
    assert page.inner_text("#mapPreview") == "헤네시스 사냥터 I"
    page.click("#titleBgm");assert page.inner_text("#titleBgm")=="타이틀 음악 끔"
    page.click("#introSound")
    page.click("#replayIntro")
    page.wait_for_selector("#titleScreen[data-scene=wz]", timeout=8000)
    assert page.is_visible("#wzCanvas")
    page.keyboard.press("Escape")
    assert page.is_visible("#startGame") and page.evaluate("introCues.length") == len(cues)
    assert page.evaluate("appShell.inert && !document.querySelector('#tabBody .item-card')")
    assert read(page) is None
    colors = []
    for mode in ("light", "dark"):
        page.emulate_media(color_scheme=mode)
        colors.append(page.evaluate("""() => [titleScreen, startGame, savePreview,
            document.querySelector('.bookCover'),document.querySelector('.plank')].map(el => {
              const s = getComputedStyle(el);
              return [s.color,s.backgroundColor,s.backgroundImage,s.colorScheme]
            })"""))
    assert colors[0] == colors[1]
    page.emulate_media(color_scheme="light",reduced_motion="reduce")
    title=page.locator("#titleScreen");normal=title.screenshot(animations="disabled")
    page.emulate_media(color_scheme="dark",reduced_motion="reduce")
    cdp=page.context.new_cdp_session(page);cdp.send("Emulation.setAutoDarkModeOverride",{"enabled":True})
    assert_same_paint(normal,title.screenshot(animations="disabled"))
    cdp.send("Emulation.setAutoDarkModeOverride",{"enabled":False})
    page.emulate_media(color_scheme="dark",reduced_motion="no-preference")
    for w, h in ((320, 480), (320, 568), (390, 844), (740, 320), (768, 1024), (1360, 800)):
        page.set_viewport_size({"width": w, "height": h})
        assert page.evaluate("""() => [startGame,savePreview,titleBgm,document.querySelector('.tome')].every(el=>{
          const r=el.getBoundingClientRect();
          return r.left >= 0 && r.top >= 0 && r.right <= innerWidth && r.bottom <= innerHeight
        })"""), (w, h)
        assert page.evaluate("""() => document.querySelector('.forestTitle').getBoundingClientRect().bottom <
          document.querySelector('.sign').getBoundingClientRect().top"""), (w,h)
    page.evaluate("Date.now = () => performance.timeOrigin + 300000")
    page.fill("#nicknameInput","테스트캐릭터")
    page.keyboard.press("Enter")
    page.wait_for_selector("#titleScreen", state="detached")
    assert not page.is_visible("#awayModal")
    assert page.evaluate("!appShell.inert")
    page.close()

    save = {"nickname":"테스트캐릭터","schema":6,"level": 72, "jobTier": 3, "savedAt": 1, "sound": False, "bgm": False}
    page = launch(browser, save, title=True, stepped=True)
    assert not page.is_visible("#playIntro")
    page.click("#skipIntro")
    assert page.inner_text("#startGame") == "이어하기"
    assert "Lv.72" in page.inner_text("#savePreview") and "허밋" in page.inner_text("#savePreview")
    page.evaluate("window.dispatchEvent(new Event('pagehide'))")
    assert read(page) == save and not page.is_visible("#awayModal")
    page.emulate_media(reduced_motion="reduce")
    page.reload()
    assert page.is_visible("#startGame") and not page.is_visible("#prologue")
    assert read(page) == save
    # A newer save arriving between preview and entry must take precedence.
    page.evaluate("k => localStorage.setItem(k, JSON.stringify({...JSON.parse(localStorage.getItem(k)),level:73}))", KEY)
    page.keyboard.press("Space")
    assert "Lv.73 →" in page.inner_text("#awayText")
    assert not page.is_visible("#titleScreen")
    page.close()
    print("Intro, skip, keyboard, motion, title layouts, save and offline timing OK", flush=True)



def title_touch(browser):
    # Physical tap events in a mobile-sized, touch-capable Chromium profile
    # with a gesture-required autoplay policy. No real player save is read.
    for width, height in ((320,700),(430,932)):
        page = launch(browser,None,title=True,stepped=True,is_mobile=True,has_touch=True)
        page.set_viewport_size({"width":width,"height":height})
        page.evaluate("""() => {
          window.musicEvents=[];
          const start=AudioBufferSourceNode.prototype.start,stop=AudioBufferSourceNode.prototype.stop;
          AudioBufferSourceNode.prototype.start=function(...a){if(this.loop)musicEvents.push(['start',this.context.state]);return start.apply(this,a)};
          AudioBufferSourceNode.prototype.stop=function(...a){if(this.loop)musicEvents.push(['stop']);return stop.apply(this,a)};
        }""")
        page.tap("#playIntro")
        page.wait_for_selector("#titleScreen[data-scene=wz]", timeout=8000)
        page.touchscreen.tap(10,10)
        assert page.locator("#titleScreen").get_attribute("data-scene")=="wz"
        assert page.evaluate("""() => {
          const r = document.getElementById("wzCanvas").getBoundingClientRect();
          return r.left >= 0 && r.top >= 0 && r.right <= innerWidth + 1 && r.bottom <= innerHeight + 1 &&
            document.documentElement.scrollWidth <= innerWidth + 1;
        }"""), width
        page.wait_for_selector("#titleScreen[data-scene=nexon]", timeout=8000)
        assert page.evaluate("""() => {
          const r = document.getElementById("nexonLogoImg").getBoundingClientRect();
          return r.left >= 0 && r.top >= 0 && r.right <= innerWidth + 1 && r.bottom <= innerHeight + 1 &&
            document.documentElement.scrollWidth <= innerWidth + 1;
        }"""), width
        page.wait_for_selector("#titleBgm[data-status=playing]", timeout=8000)
        assert page.evaluate("musicEvents") == [["start","running"]]
        page.wait_for_timeout(500)
        assert page.evaluate("""() => {
          const title=document.querySelector('.forestTitle').getBoundingClientRect(),
            sign=document.querySelector('.sign').getBoundingClientRect(),
            forest=document.querySelector('.forest').getBoundingClientRect();
          return title.bottom<sign.top && sign.bottom<=forest.bottom && sign.left>=forest.left && sign.right<=forest.right;
        }"""),width
        page.tap("#titleBgm")
        assert page.locator("#titleBgm").get_attribute("data-status")=="off"
        page.tap("#titleBgm")
        page.wait_for_selector("#titleBgm[data-status=playing]", timeout=8000)
        assert page.evaluate("musicEvents") == [["start","running"],["stop"],["start","running"]]
        page.fill("#nicknameInput","테스트캐릭터")
        page.tap("#startGame")
        page.wait_for_selector("#titleScreen",state="detached")
        assert page.evaluate("musicEvents.slice(0,4)") == [["start","running"],["stop"],["start","running"],["stop"]]
        page.close()
    print("320/430px touch, studio states, title music start/stop, and non-overlapping title layout OK",flush=True)


def display(browser):
    page = launch(browser, {"level": 1, "sound": False, "bgm": False})
    for width in (320, 360, 390, 768, 1360):
        page.set_viewport_size({"width": width, "height": 740})
        for name in ("skills", "stars", "equip", "job", "rebirth", "book", "stats"):
            tab(page, name)
            assert page.evaluate("""() => [document.documentElement,tabBody].every(
                e => e.scrollWidth <= e.clientWidth + 1)"""), (width, name)
            assert "해금됨" not in page.locator("#tabBody").inner_text()
    assert page.evaluate("""() => [...document.querySelectorAll('.tab-btn img')]
        .every(img => img.complete && img.naturalWidth > 0)""")
    page.click("#btnSaveModal")
    colors = []
    for mode in ("light", "dark"):
        page.emulate_media(color_scheme=mode)
        colors.append(page.evaluate("""() => [document.body, btnSaveModal, saveCodeBox,
            resetGate, tabBody, stageSelectBtn, damageWindow, document.querySelector('#saveModal .ms-window')].map(el=>{
              const s=getComputedStyle(el);
              return [s.color,s.backgroundColor,s.backgroundImage,s.colorScheme]
            })"""))
    assert colors[0] == colors[1]
    assert "only" in colors[0][0][-1] and "light" in colors[0][0][-1]
    page.close()
    # Compare rendered pixels too. Auto Dark can change paint without changing computed CSS.
    page = launch(browser, {"level": 1, "sound": False, "bgm": False}, stepped=True)
    for opener, container, close in [
        ("#stageSelectBtn", "#stageListBody", "#btnCloseStageModal"),
        ("#btnBossMenu", "#bossListBody", "#btnCloseBossModal"),
    ]:
        page.click(opener)
        assert page.locator(container + " .item-card").evaluate_all(
            "cards => cards.length > 0 && cards.every(c => c.scrollHeight <= c.clientHeight + 1)")
        page.click(close)
    page.emulate_media(color_scheme="light")
    page.click("#btnSaveModal")
    panel = page.locator("#saveModal .ms-window")
    normal = panel.screenshot(animations="disabled")
    page.emulate_media(color_scheme="dark")
    page.context.new_cdp_session(page).send("Emulation.setAutoDarkModeOverride", {"enabled": True})
    dark = panel.screenshot(animations="disabled")
    assert_same_paint(normal, dark)
    page.close()
    print("7 tabs × 5 widths, light/dark colors and auto-dark settings pixels OK", flush=True)


def progression(browser):
    page = launch(browser, None, stepped=True)
    assert "3~6" in page.inner_text("#tabBody")
    page.click("#stageSelectBtn")
    page.click('[data-tier="2"]')
    assert page.is_disabled('[data-stage="0"]')
    page.click("#btnCloseStageModal")
    tick(page, 50)
    tab(page,"skills")
    page.click('[data-sk="0001000"]')
    assert read(page)["skills"]["0001000"] == 1
    page.close()

    save = {"level":125,"jobTier":4,"rebirthCount":5,"sound":False,"bgm":False,
            "upgrades":{"att":200,"luk":200,"haste":40},"chaosMode":True,
            "skills":{"4121007":20},"clears":{"n0":True},"maxStageUnlocked":8}
    page = launch(browser,save,stepped=True)
    page.set_viewport_size({"width":320,"height":640})
    assert "NORMAL" in page.inner_text("#btnDifficulty")
    for tier, hp in [(1,"1,092"), (2,"3,640"), (2,"3,640")]:
        page.click("#stageSelectBtn")
        page.click(f'[data-tier="{tier}"]')
        assert page.evaluate("stageListBody.scrollWidth <= stageListBody.clientWidth + 1")
        page.click('[data-stage="0"]')
        page.click("#btnChallengeBoss")
        assert hp in page.inner_text("#bossHpText")
        tick(page,2)
    s = read(page)
    assert s["records"] == {"n0":True,"c0":True,"h0":True}, s["records"]
    assert "c0" in s["autoClears"] and "h0" in s["autoClears"]
    page.click("#stageSelectBtn")
    page.click('[data-tier="0"]')
    assert "공격력 +4" in page.inner_text("#mapInfo")
    page.click('[data-stage="0"]')
    tab(page,"rebirth")
    assert "HARD" in page.inner_text("#tabBody")
    page.click("#btnOpenRebirth")
    page.click("#btnRbConfirm")
    after = read(page)
    assert after["records"] == s["records"] and not after["clears"] and not after["autoClears"]
    page.reload()
    enter_game(page)
    page.click("#stageSelectBtn")
    assert "3 / 27" in page.inner_text("#mapInfo")
    page.close()
    print("First hits, learned skill, locks, legacy chaos, tier HP, permanent rewards and rebirth OK",flush=True)

    page = launch(browser,{**save,"rebirthCount":30,"upgrades":{"att":500,"luk":500,"haste":40},
                           "rebirthBonus":{"dmgPct":100000,"attPct":100000}},stepped=True)
    tab(page,"book")
    for i in [0,1,2,2]:
        page.click(f'[data-challenge="{i}"]')
        tick(page,12)
        assert not page.is_visible("#btnRetreatBoss"),page.inner_text("#bossHpText")
        assert str(i) in read(page)["challenges"]
    assert read(page)["rebirthCrystals"] == 95
    page.close()
    print("Boss rush, two raids and no repeat crystal payout OK",flush=True)


def progress(browser):
    page = launch(browser, {"level": 10, "sp": 11, "bgm": False, "sound": True,
                            "ownedStars": {"2070001": 11}, "meso": 120})
    page.click("#btnSaveModal")
    page.click("#tickTest")
    page.wait_for_function("ticks.length >= 2")
    delay = page.evaluate("ticks[1] - ticks[0]")
    assert 55 < delay < 220, delay
    page.click("#btnCloseSaveModal")
    tab(page, "job")
    page.click('[data-job="1"]')
    page.click("#btnJobAction")
    assert read(page)["equippedStar"] == "2070001"
    assert page.inner_text("#jobModalTitle") == "전직 완료"
    page.click("#btnJobCancel")
    page.evaluate("ticks.length = 0")
    page.wait_for_function("ticks.length >= 2")
    results = page.evaluate("ticks")
    print("Preview / first in-game tick timestamps (ms)", round(delay), results[:4], flush=True)
    tab(page, "skills")
    page.click('[data-mode="boss"]')
    page.click('[data-auto="4001344"]')
    assert read(page)["disabled"]["boss"] == ["4001344"]
    page.click('[data-auto="4001344"]')
    page.click("#btnBossMenu")
    page.click("#repeatBoss")
    page.click("#lockStage")
    assert read(page)["autoRepeat"] and read(page)["autoBoss"] and read(page)["lockMap"]
    page.click("#btnDirectBossNow")
    page.wait_for_function("k=>JSON.parse(localStorage.getItem(k)).autoClears?.n0", arg=KEY, timeout=15000)
    page.wait_for_selector("#btnRetreatBoss:visible")
    page.click("#btnRetreatBoss")
    assert not read(page)["autoBoss"]
    page.click("#btnSaveModal")
    page.uncheck("#sfxOption")
    page.click("#btnResetGame")
    assert page.is_disabled("#resetOK")
    page.click("#resetCancel")
    assert read(page)["jobTier"] == 1
    page.click("#btnResetGame")
    page.check("#resetGate")
    page.click("#resetOK")
    assert read(page)["level"] == 1 and read(page)["ownedStars"] == {}
    assert not read(page)["bgm"] and not read(page)["sound"]
    assert read(page, "_before_reset")["jobTier"] == 1
    page.click("#btnSaveModal")
    page.once("dialog", lambda d: d.accept())
    page.click("#restoreOld")
    assert read(page)["jobTier"] == 1 and read(page)["ownedStars"]["2070001"] >= 11
    assert not page.is_visible("#saveModal")
    page.close()
    print("Legacy save, job change, skills, boss repeat, cancel / reset / restore OK", flush=True)


def saves(browser):
    page = launch(browser, {"level": 51, "jobTier": 2, "ownedStars": {"2070001": 6, "2070004": 9},
                            "equippedStar": "2070001", "sound": False, "bgm": False})
    page.click("#btnSaveModal")
    page.click("#btnManualSave")
    assert read(page)["equippedStar"] == "2070001" and read(page)["pinStar"]
    page.click("#btnExportSave")
    assert page.locator("#saveCodeBox").input_value()
    page.click("#btnImportSave")
    assert read(page)["ownedStars"]["2070001"] == 6
    page.click("#btnSaveModal")
    page.set_input_files("#saveFileInput", {"name": "older.json", "mimeType": "application/json",
                                            "buffer": b'{"version":"0.1","data":{"level":41,"jobTier":2,"bgm":false,"sound":false}}'})
    assert page.is_visible("#saveModal") and read(page)["level"] == 51
    page.set_input_files("#saveFileInput", {"name":"current.json","mimeType":"application/json","buffer":b'{"version":"0.6","data":{"schema":6,"nickname":"Tester","level":41,"jobTier":2,"bgm":false,"sound":false}}'})
    page.wait_for_selector("#saveModal",state="hidden")
    assert read(page)["level"] == 41
    page.evaluate("""() => {
        const original = Storage.prototype.setItem;
        Storage.prototype.setItem = function (key,value) {
            if (key.endsWith('_before_reset')) throw new DOMException('full', 'QuotaExceededError');
            return original.call(this,key,value);
        };
    }""")
    page.click("#btnSaveModal")
    page.click("#btnResetGame")
    page.check("#resetGate")
    page.click("#resetOK")
    assert page.is_visible("#resetModal") and read(page)["level"] == 41
    page.click("#resetCancel")
    page.click("#btnManualSave")
    assert read(page)["level"] == 41
    page.close()
    print("Legacy star, save code, v0.6 JSON import and v0.1 rejection and failed backup protection OK", flush=True)


def tick(page, seconds):
    page.evaluate("time => window.advanceCombat(time)", seconds)


def quest_and_relay(browser):
    page = launch(browser, {"level": 35, "jobTier": 1, "meso": 500, "bgm": False, "sound": False,
                            "totalKills": 10}, stepped=True)
    page.click("#questButton")
    assert page.is_visible('[data-claim-story="0"]:enabled')
    page.click('[data-claim-story="0"]')
    assert read(page)["meso"] == 620 and read(page)["quests"]["chapter"] == 1
    page.click("#questRepeat")
    page.click('[data-accept="relay"]')
    tick(page, 1)
    assert page.locator("#questBody progress").get_attribute("value") == "1"
    page.click("#closeQuests")
    page.click("#btnSaveModal")
    page.click("#btnManualSave")
    assert read(page)["totalKills"] == 12  # One cast, two unique enemies.
    page.reload()
    enter_game(page)
    assert read(page)["quests"]["progress"] == 1
    tick(page, 8)
    page.click("#questButton")
    page.click("#questRepeat")
    assert page.locator("#questBody progress").get_attribute("value") == "8"
    page.click('[data-claim-job="relay"]')
    reward = read(page)
    assert reward["quests"]["completed"] == 1 and not reward["quests"]["active"]
    assert reward["exp"] > 18 * 24
    page.click('[data-accept="boss"]')
    page.once("dialog", lambda dialog: dialog.accept())
    page.click('[data-give-up="boss"]')
    assert not read(page)["quests"]["active"]
    page.click("#questHistory")
    assert "첫 번째 심부름" in page.inner_text("#questBody")
    page.click("#closeQuests")
    page.click('[data-qty="10"]')
    assert "+10" in page.inner_text('[data-up="luk"]')
    page.click('[data-qty="1"]')
    before = reward["meso"]
    page.click('[data-up="luk"]')
    assert read(page)["upgrades"]["luk"] == 1 and read(page)["meso"] == before - 35
    page.close()
    print("Two enemies per Lucky Seven, quest progress, save, claiming and stat buttons OK", flush=True)


def attack_edges(browser):
    default = {"level": 35, "jobTier": 1, "sound": False, "bgm": False,
               "quests": {"active": "relay"}}
    page = launch(browser, {**default, "stageIndex": 2, "maxStageUnlocked": 2}, stepped=True)
    tick(page, 1)
    page.click("#btnToggleDmgWin")
    hits = page.locator("#dwHitLog .dw-row .truncate").all_inner_texts()
    assert len(hits) == 2 and hits[0] == hits[1] and page.inner_text("#dwKills") == "0"
    page.close()

    page = launch(browser, default, stepped=True)
    tick(page, .46)  # Enter the boss arena with both stars still in flight.
    page.click("#btnChallengeBoss")
    tick(page, .6)
    page.click("#btnToggleDmgWin")
    assert page.locator("#dwHitLog .dw-row").count() == 0
    assert page.inner_text("#bossHpText") == "364 / 364"
    page.close()

    page = launch(browser, {**default, "jobTier": 4, "level": 120,
                            "skills": {"4121007": 1}}, stepped=True)
    tick(page, 1)
    page.click("#btnSaveModal")
    page.click("#btnManualSave")
    assert read(page)["totalKills"] == 3 and read(page)["quests"]["progress"] == 2
    page.close()
    print("Focus fire, no shots across arena changes, triple throw OK", flush=True)



def trial(browser):
    for tier, level in ((2, 30), (3, 70), (4, 120)):
        page = launch(browser, {"level": level, "jobTier": tier-1, "bgm": False, "sound": False,
                                "upgrades": {"att": 450, "luk": 450, "haste": 30},
                                "blessings": {"shadowBook": 12, "starSeeker": 10} if tier == 4 else {},
                                "skills": {"4001344": 20},
                                "activeTab": "job"}, stepped=True)
        page.set_viewport_size({"width": 320, "height": 580})
        page.click(f'[data-job="{tier}"]')
        assert "45초" in page.inner_text("#jobModalReqBox")
        assert page.evaluate("jobModal.querySelector('.modal-body').scrollWidth <= jobModal.querySelector('.modal-body').clientWidth")
        page.click("#btnJobAction")
        assert page.is_visible("#btnRetreatBoss")
        tick(page, 6)
        assert read(page)["jobTier"] == tier, (tier, page.inner_text("#bossHpText"))
        assert page.inner_text("#jobModalTitle") == "전직 완료"
        page.click("#btnJobAction")
        assert page.locator('[data-tab="skills"][role="tab"]').get_attribute("aria-selected") == "true"
        page.close()
    page = launch(browser, {"level": 120, "jobTier": 3, "sound": False, "bgm": False,
                            "activeTab": "job", "quests": {"active": "boss"}}, stepped=True)
    page.click('[data-job="4"]')
    page.click("#btnJobAction")
    tick(page, 21)
    assert read(page)["jobTier"] == 3 and read(page)["quests"]["progress"] == 0
    assert "재도전" in page.inner_text("#jobModalTitle")
    page.click("#btnJobAction")
    assert page.is_visible("#btnRetreatBoss")
    page.close()
    print("Advancement trials, reward windows at 320px, loss and retry OK", flush=True)



def away(browser):
    page = launch(browser, {"level": 125, "jobTier": 4, "rebirthCount": 10, "bgm": False,
                            "sound": False, "skills": {"4121007": 20, "4111002": 5},
                            "autoBoss": True, "autoRepeat": True, "clears": {"n0": True},
                            "autoClears": {"n0": 8}, "quests": {"active": "boss", "chapter": 2}, "savedAt": 1})
    assert "12시간 0분" in page.inner_text("#awayText")
    data = read(page)
    assert data["bossKills"] == 5400 and data["ownedStars"]["2070001"] >= 20
    page.click("#awayOK")
    page.reload()
    enter_game(page)
    assert not page.is_visible("#awayModal")
    assert read(page)["bossKills"] < 5410
    tab(page, "rebirth")
    page.click("#btnOpenRebirth")
    page.click("#btnRbConfirm")
    result = read(page)
    assert result["rebirthCount"] == 11 and result["ownedStars"]["2070001"] >= 20
    assert result["quests"]["chapter"] == 2 and result["quests"]["progress"] == 5
    assert result["petExp"] >= 5400 and not result["autoClears"]
    tab(page, "book")
    page.click("#dojo")
    page.wait_for_selector("#btnRetreatBoss:visible")
    page.close()
    print("12-hour settlement, no double credit, rebirth and dojo OK", flush=True)


if __name__ == "__main__":
    with sync_playwright() as pw:
        chromium = pw.chromium.launch(executable_path=os.environ.get("CHROMIUM_PATH"),args=["--autoplay-policy=user-gesture-required"])
        try:
            title_screen(chromium)
            title_touch(chromium)
            display(chromium)
            progression(chromium)
            progress(chromium)
            saves(chromium)
            quest_and_relay(chromium)
            attack_edges(chromium)
            trial(chromium)
            away(chromium)
        finally:
            chromium.close()
            if ERRORS:
                raise AssertionError(ERRORS[:3])
