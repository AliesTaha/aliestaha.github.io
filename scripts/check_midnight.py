"""Smoke-test a Jekyll build with an isolated Playwright browser.

    uv run --with playwright python scripts/check_midnight.py _site --browser chrome

WebKit and Firefox use Playwright's installed browsers.
"""
import argparse
import threading
from functools import partial
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path

from playwright.sync_api import sync_playwright


class QuietHandler(SimpleHTTPRequestHandler):
    def log_message(self, *args):
        pass


def check(browser, base, width, height, still):
    page = browser.new_page(
        viewport={"width": width, "height": height},
        reduced_motion="reduce" if still else "no-preference",
        timezone_id="America/Los_Angeles",
    )
    page.set_default_timeout(10000)
    page.route("**/*", lambda r: r.continue_() if r.request.url.startswith(base) else r.abort())
    errors = []
    page.on("pageerror", lambda error: errors.append(str(error)))
    page.on("response", lambda r: errors.append((r.status, r.url)) if r.status >= 400 else None)
    page.add_init_script("""
        if (!localStorage.getItem('alibytes.lighting')) {
          localStorage.setItem('alibytes.lighting', 'day');
        }
    """)

    def settled(tone):
        page.wait_for_function("""tone => {
          const root = document.documentElement;
          return root.dataset.tone === tone && !root.dataset.twilight;
        }""", arg=tone)
        page.evaluate("document.fonts.ready")
        assert page.locator(".light-trigger").count() == 1
        assert page.evaluate("document.documentElement.scrollWidth <= innerWidth + 1")
        assert not errors, errors

    try:
        page.goto(base, wait_until="networkidle")
        settled("day")
        page.locator("[data-mind-post] .mind-sketch").first.wait_for()
        if width >= 940:
            page.locator(".city-leaf:not([hidden]) .clock-face .hour[transform]").first.wait_for()
        page.locator(".light-trigger").click()
        settled("night")
        page.locator(".engraving[data-ink=ready]").first.wait_for()
        page.locator(".city-leaf:not([hidden]) .clock-face .hour" if width >= 940 else ".shore svg").first.wait_for()
        if still:
            assert not page.evaluate("document.getAnimations().some(a => a.playState === 'running')")

        page.locator("[data-filter=soul]").click()
        page.locator(".post-row [data-soul-post]").first.click()
        page.locator(".soul-reader .post-journal:visible").wait_for()
        page.keyboard.press("Escape")
        page.locator("[data-filter=body]").click()
        page.locator(".strength-content").wait_for()
        page.locator('[data-log-period="all"]').click()
        date = page.locator(".calendar .published[data-soul-post]").last
        if date.count():
            date.focus()
            link = page.locator(".post-preview a").first
            link.wait_for()
            assert date.get_attribute("href") == link.get_attribute("href")
            assert not link.locator("svg").count()
            page.keyboard.press("Escape")
        pullups = page.locator('[data-strength-tab="pullups"]')
        pullups.click()
        assert pullups.evaluate("""button => {
            const img = button.querySelector("picture img");
            const ground = getComputedStyle(img.parentElement, "::before");
            return getComputedStyle(button).outlineStyle === "none" &&
              ground.clipPath.includes("ground-pullups") &&
              getComputedStyle(img).filter.includes("lift-ink") &&
              getComputedStyle(img).mixBlendMode === "normal";
        }""")
        page.locator("#strength-panel").wait_for()
        # Selecting a lift scrolls the graph into view. Let the toolbar come
        # to rest before sending the next pointer event, especially in WebKit.
        page.evaluate("""() => new Promise(done => {
            let last = scrollY, quiet = performance.now();
            function check(now) {
                if (scrollY !== last) { last = scrollY; quiet = now; }
                if (now - quiet > 160) done();
                else requestAnimationFrame(check);
            }
            requestAnimationFrame(check);
        })""")
        if still:
            assert not pullups.locator("canvas").count()
        else:
            pullups.locator(".rep-ink").wait_for()
            assert pullups.locator(".rep-ground").count() == 1
        page.keyboard.press("Escape")
        page.locator("#strength-panel").wait_for(state="hidden")
        assert not page.locator(".gym canvas").count()
        page.locator("#vitals-title").click()
        page.locator("#health-dashboard").wait_for()
        settled("night")

        # A real edition rather than a mock reader. Check both access paths.
        page.locator("[data-filter=mind]").click()
        link = page.locator("#mind-posts .post-row [data-mind-post]").first
        path = link.get_attribute("href")
        link.click()
        for inline in (True, False):
            if not inline:
                page.goto(base + path.lstrip("/"), wait_until="networkidle")
            page.locator(".reader h1").wait_for()
            settled("night")
            page.evaluate("scrollTo({top:innerHeight * 2,behavior:'instant'})")
            switch = page.locator(".reader .light-trigger")
            switch.wait_for()
            y = page.evaluate("scrollY")
            switch.click()
            settled("day")
            assert abs(page.evaluate("scrollY") - y) <= 1
            switch.click()
            settled("night")
            if inline:
                page.keyboard.press("Escape")
                page.locator(".site-header .light-trigger").wait_for()
        page.goto(base + "writing/nibbling-report/", wait_until="networkidle")
        steps = page.locator(".compact-steps")
        steps.locator("button").last.press("End")
        assert steps.locator("output").text_content().startswith("6/6")
        assert page.locator(".compact-messages .current").count() == 8

        # The VSA stills are cropped from one sheet. Opening the query
        # should preserve its position and ink through a frame change.
        path = "fastest-video-kernel-in-the-world"
        page.goto(base + (f"#mind/{path}/section-5" if still else f"writing/{path}/#section-5"))
        page.locator(".vsa-clip video").click()
        dialog = page.locator(".reader dialog[open]")
        dialog.locator("video").wait_for()
        dialog.locator("[data-zoom]").click()
        assert dialog.locator("[data-zoom]").inner_text() == "Fit"
        page.keyboard.press("Escape")
        page.locator(".vsa-clip video").wait_for()
        page.locator(".prose .vsa-full .vsa-shot").nth(1).click()
        dialog.locator(".vsa-tiles .query").wait_for()
        assert dialog.locator(".vsa-tiles i").count() == 65
        dialog.locator("[data-native]").click()
        stages = dialog.locator(".film-stages button")
        stages.last.click()
        dialog.locator(".vsa-local .vsa-tiles .query").wait_for()
        assert stages.last.get_attribute("aria-pressed") == "true"
        assert dialog.evaluate("el => el.classList.contains('actual-size')")
        dialog.locator("[data-zoom]").click()
        page.keyboard.press("ArrowRight")
        assert dialog.locator(".film-controls span").inner_text().startswith("Frame 03")
        page.keyboard.press("Escape")
        dialog.wait_for(state="detached")
        assert not errors, errors

        # Keep source-specific contrast in both the preview and native zoom.
        page.goto(base + "writing/22580-from-gpt2-to-kimi3-explained/", wait_until="networkidle")
        diagram = page.locator("a.enlarge[data-ink=plot]").first
        assert "ink-copper" in diagram.evaluate("el => getComputedStyle(el).filter")
        diagram.click()
        page.locator("dialog[open] [data-native]").click()
        zoom = page.locator("dialog[open] .enlargement")
        assert "ink-copper" in zoom.evaluate("el => getComputedStyle(el).filter")
        page.keyboard.press("Escape")
        if width == 390:
            # A wrapped equation gets one scrollable frame and one keyboard stop.
            page.goto(base + "writing/four-bits/", wait_until="networkidle")
            settled("night")
            equation = page.locator('.katex-display[tabindex="0"]:has(math)').first
            equation.wait_for()
            assert not equation.locator("math[tabindex]").count()
            equation.focus()
            page.keyboard.press("ArrowRight")
            page.wait_for_function("el => el.scrollLeft > 0", arg=equation.element_handle())
            page.keyboard.press("ArrowLeft")
            page.wait_for_function("el => el.scrollLeft <= 1", arg=equation.element_handle())
        # Check all four active links across the four width/motion cases.
        # A misplaced pseudo-element rule once put a caption over Contents.
        part = 1 + 2 * (width > 640) + int(still)
        page.goto(base + f"writing/matrix-multiplication-on-blackwell-part-{part}/", wait_until="networkidle")
        settled("night")
        if part == 2:
            weave = page.locator("#swizzle")
            weave.locator("input").last.click()
            assert weave.locator("[data-lit]").all_text_contents() == ["Bank 15"]
            weave.locator("[data-layout='1']").click()
            assert weave.locator("[data-lit]").all_text_contents() == [f"Bank {i}" for i in range(12, 16)]
        series = page.locator(".series.loom")
        series.evaluate("el => el.scrollIntoView({block:'center', behavior:'instant'})")
        assert series.locator("a[aria-current=page]").get_attribute("href").endswith(f"-{part}/")
        assert series.locator("a").count() == 4
        for link in series.locator("a").all():
            link.hover()
            assert link.evaluate("""a => {
              const r = a.getBoundingClientRect();
              return r.height > 46 && [.22, .8].every(f =>
                document.elementFromPoint(r.x + r.width / 2, r.y + f * r.height)?.closest('a') === a);
            }"""), link.get_attribute("href")
        page.locator(".reader .chapters summary").click()
        assert page.locator(".reader .chapters[open]").count() == 1
        assert not errors, errors
        page.goto(base + "mind/map/", wait_until="networkidle")
        for name in ("blackwell", "quantization", "systems", "models"):
            page.locator(f'.chart-plate a[href="#{name}"] svg').evaluate(
                "svg => svg.scrollIntoView({block:'center'})")
            page.locator(f'.chart-plate a[href="#{name}"]').click()
            page.locator(f"#{name} .island-print").wait_for()
            assert page.locator(".chart-list section:visible").count() == 1
            assert page.locator(".island-crossing a:visible").count() == 3
            assert page.evaluate("document.documentElement.scrollWidth <= innerWidth + 1")
            page.locator("section:target .island-route a").first.click()
            page.locator(".chart-plate").wait_for()
        assert not errors, errors
        print(width, height, "still" if still else "motion", "passed")
    finally:
        page.close()


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("site", type=Path, default=Path("_site"), nargs="?")
    parser.add_argument("--browser", choices=["chrome", "chromium", "webkit", "firefox"], default="chrome")
    args = parser.parse_args()
    if not (args.site / "index.html").is_file():
        parser.error("Build the site first or supply the compiled directory.")
    handler = partial(QuietHandler, directory=str(args.site.resolve()))
    with ThreadingHTTPServer(("127.0.0.1", 0), handler) as server, sync_playwright() as pw:
        threading.Thread(target=server.serve_forever, daemon=True).start()
        browser = (pw.chromium.launch(channel="chrome") if args.browser == "chrome"
                   else getattr(pw, args.browser).launch())
        try:
            for w, h in [(390, 844), (1440, 960)]:
                for still in (True, False):
                    check(browser, "http://127.0.0.1:%d/" % server.server_port, w, h, still)
        finally:
            browser.close()
            server.shutdown()


if __name__ == "__main__":
    main()
