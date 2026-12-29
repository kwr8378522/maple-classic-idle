"""Exercise the shipped page with synthetic saves in isolated Chromium profiles."""
import os
from pathlib import Path

from playwright.sync_api import sync_playwright

GAME = (Path(__file__).resolve().parents[1] / "index.html").read_bytes()
KEY = "maple_classic_idle_nl_v1"
ORIGIN = "https://idle.test/"
ERRORS = []


def launch(browser, save):
    page = browser.new_page(viewport={"width": 390, "height": 844}, color_scheme="dark")
    page.set_default_timeout(5000)
    page.on("pageerror", lambda e: ERRORS.append(str(e)))
    page.on("console", lambda m: ERRORS.append(m.text) if m.type == "error" else None)
    # Serve only in-memory responses. Never touch a real game or local storage.
    page.route("**/*", lambda r: r.fulfill(content_type="text/html; charset=utf-8",
                                           body=GAME if r.request.url == ORIGIN else b""))
    page.goto(ORIGIN + "setup")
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
    page.goto(ORIGIN)
    page.wait_for_selector("#tabBody .item-card")
    return page


def read(page, suffix=""):
    return page.evaluate("k => JSON.parse(localStorage.getItem(k))", KEY + suffix)


def tab(page, name):
    page.click(f'[role="tab"][data-tab="{name}"]')


def display(browser):
    page = launch(browser, {"level": 1, "sound": False, "bgm": False})
    for width in (320, 360, 390, 768, 1360):
        page.set_viewport_size({"width": width, "height": 740})
        for name in ("skills", "stars", "equip", "job", "rebirth", "book", "stats"):
            tab(page, name)
            assert page.evaluate("""() => [document.documentElement,tabBody].every(
                e => e.scrollWidth <= e.clientWidth + 1)"""), (width, name)
            assert "해금됨" not in page.locator("#tabBody").inner_text()
    page.click("#btnSaveModal")
    colors = []
    for mode in ("light", "dark"):
        page.emulate_media(color_scheme=mode)
        colors.append(page.evaluate("""() => [document.body, btnSaveModal, saveCodeBox,
            resetGate, tabBody, document.querySelector('.modal-body')].map(el=>{
              const s=getComputedStyle(el);
              return [s.color,s.backgroundColor,s.backgroundImage,s.colorScheme]
            })"""))
    assert colors[0] == colors[1]
    assert "only" in colors[0][0][-1] and "light" in colors[0][0][-1]
    page.close()
    print("7 tabs × 5 widths, light/dark colors OK", flush=True)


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
    page.wait_for_selector("#saveModal", state="hidden")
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
    print("Legacy star, save code, v0.1 JSON import and failed backup protection OK", flush=True)


def away(browser):
    page = launch(browser, {"level": 125, "jobTier": 4, "rebirthCount": 10, "bgm": False,
                            "sound": False, "skills": {"4121007": 20, "4111002": 5},
                            "autoBoss": True, "autoRepeat": True, "clears": {"n0": True},
                            "autoClears": {"n0": 8}, "savedAt": 1})
    assert "12시간 0분" in page.inner_text("#awayText")
    data = read(page)
    assert data["bossKills"] == 5400 and data["ownedStars"]["2070001"] == 20
    page.click("#awayOK")
    page.reload()
    assert not page.is_visible("#awayModal")
    assert read(page)["bossKills"] < 5410
    tab(page, "rebirth")
    page.click("#btnOpenRebirth")
    page.click("#btnRbConfirm")
    result = read(page)
    assert result["rebirthCount"] == 11 and result["ownedStars"]["2070001"] == 20
    assert result["petExp"] >= 5400 and not result["autoClears"]
    tab(page, "book")
    page.click("#dojo")
    page.wait_for_selector("#btnRetreatBoss:visible")
    page.close()
    print("12-hour settlement, no double credit, rebirth and dojo OK", flush=True)


if __name__ == "__main__":
    with sync_playwright() as pw:
        chromium = pw.chromium.launch(executable_path=os.environ.get("CHROMIUM_PATH"))
        try:
            display(chromium)
            progress(chromium)
            saves(chromium)
            away(chromium)
        finally:
            chromium.close()
            if ERRORS:
                raise AssertionError(ERRORS[:3])
