"""Actual shipped-page regression for touch UI, one-shot click audio, grid/list."""
import os
import smoke, v07
from playwright.sync_api import sync_playwright

class TouchBrowser:
    def __init__(self,b):self.browser=b
    def new_page(self,**kwargs):
        return self.browser.new_page(**kwargs,has_touch=True,is_mobile=True)

def sound_check(browser):
    s=v07.save_fixture();s.update(sound=True,bgm=False,sp=15)
    p=smoke.launch(TouchBrowser(browser),s,stepped=True,device_scale_factor=3)
    p.set_viewport_size({"width":320,"height":700});p.wait_for_timeout(400)
    p.evaluate("""async()=>{
      const c=new AudioContext();window.clickDuration=(await c.decodeAudioData(Uint8Array.from(atob(__MAPLE_ASSETS__.sfx.click),x=>x.charCodeAt(0)).buffer)).duration;await c.close();
      window.clicks=0;const start=AudioBufferSourceNode.prototype.start;
      AudioBufferSourceNode.prototype.start=function(...a){if(Math.abs((this.buffer?.duration||0)-clickDuration)<.0001)clicks++;return start.apply(this,a)};
    }""")
    def count(fn,n):
        p.evaluate("clicks=0");fn();p.wait_for_timeout(120);assert p.evaluate("clicks")==n,(n,p.evaluate("clicks"))
    def tap(sel):
        p.locator(sel).scroll_into_view_if_needed()
        r=p.locator(sel).bounding_box();p.touchscreen.tap(r["x"]+r["width"]/2,r["y"]+r["height"]/2)
    count(lambda:tap('[data-tab=skills]'),1)
    count(lambda:tap('#stageSelectBtn'),1)
    count(lambda:tap('#btnCloseStageModal'),1)
    count(lambda:tap('#btnToggleDmgWin'),1)
    count(lambda:tap('#btnDmgFormat'),1)
    count(lambda:p.keyboard.press("Escape"),1)
    count(lambda:p.keyboard.press("Escape"),0)
    count(lambda:tap('#btnSaveModal'),1)
    count(lambda:p.locator("#btnCloseSaveModal").press("Enter"),1)
    # nextGoal/planLabel programmatically forwards to a tab; the forwarded
    # click must not double the actual finger's sound.
    count(lambda:tap('#planLabel'),1)
    count(lambda:tap('#btnSound'),0)
    assert not smoke.read(p)["sound"]
    count(lambda:tap('[data-tab=equip]'),0)
    count(lambda:tap('#btnSound'),1)
    assert smoke.read(p)["sound"]
    count(lambda:tap('#btnSaveModal'),1)
    count(lambda:tap('#sfxOption'),0);assert not smoke.read(p)["sound"]
    count(lambda:tap('#sfxOption'),1);assert smoke.read(p)["sound"]
    count(lambda:tap('#btnCloseSaveModal'),1)
    count(lambda:tap('[data-pick-loot=i4]'),1)
    p.click('[data-pick-loot=i3]')
    assert p.locator('[data-loot-equip=i3]').is_disabled()
    p.locator('[data-loot-equip=i3]').scroll_into_view_if_needed()
    count(lambda:tap('[data-loot-equip=i3]'),0)
    p.close()
    print("Mobile touch, native click sound exactly once, keyboard/ESC, forwarding, mute, disabled OK",flush=True)

def bag_check(browser):
    s=v07.save_fixture()
    for i in range(20,38):
        s["lootBag"][f"i{i}"]={**s["lootBag"]["i4"],"uid":f"i{i}","rarity":1}
    s["lootSeq"]=40
    p=smoke.launch(browser,s,stepped=True,device_scale_factor=3)
    smoke.tab(p,"equip")
    assert p.locator(".loot-grid .loot-slot").count()==12
    initial=p.locator(".loot-grid [data-pick-loot]").evaluate_all("(els)=>els.map(e=>e.dataset.pickLoot)")
    p.click(f"[data-pick-loot='{initial[-1]}']")
    assert p.locator(f"[data-pick-loot='{initial[-1]}']").get_attribute("aria-pressed")=="true"
    assert p.locator(".loot-grid [data-pick-loot]").evaluate_all("(els)=>els.map(e=>e.dataset.pickLoot)")==initial
    p.click("[data-loot-page='1']");later=p.locator(".loot-grid [data-pick-loot]").evaluate_all("(els)=>els.map(e=>e.dataset.pickLoot)")
    assert later and not set(later)&set(initial)
    p.click("[data-loot-page='-1']")
    p.click('[data-loot-layout=list]');assert p.locator(".loot-list [data-pick-loot]").count()==8 and smoke.read(p)["bagLayout"]=="list"
    p.click('[data-loot-layout=grid]');assert p.locator(".loot-grid [data-pick-loot]").count()==12 and smoke.read(p)["bagLayout"]=="grid"
    for w in [320,430,768,1360]:
        p.set_viewport_size({"width":w,"height":700 if w==320 else 850})
        for tab in ["stats","skills","stars","equip","book","rebirth","job"]:
            smoke.tab(p,tab)
            assert p.evaluate("document.documentElement.scrollWidth<=innerWidth+1 && tabBody.scrollWidth<=tabBody.clientWidth+1"),(w,tab)
        smoke.tab(p,"equip")
        sz=p.locator(".loot-grid [data-pick-loot]").first.bounding_box()
        assert sz["width"]>=44 and sz["height"]>=44,(w,sz)
    p.click('[data-loot-layout=list]');p.reload();p.keyboard.press("Escape");p.click("#startGame");p.wait_for_selector("#titleScreen",state="detached");smoke.tab(p,"equip")
    assert p.locator('[data-loot-layout=list]').get_attribute("aria-pressed")=="true"
    p.close()
    print("Stable grid sorting, pagination, layout persistence, all 7 tabs at 320/430/768/1360 OK",flush=True)

if __name__=="__main__":
    with sync_playwright() as pw:
        b=pw.chromium.launch(executable_path=os.environ.get("CHROMIUM_PATH"))
        sound_check(b);bag_check(b);b.close()
    assert not smoke.ERRORS,smoke.ERRORS[:5]
