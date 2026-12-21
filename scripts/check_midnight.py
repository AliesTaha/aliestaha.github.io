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
            page.locator(".day-dial .hour[transform]").first.wait_for()
        page.locator(".light-trigger").click()
        settled("night")
        page.locator(".engraving[data-ink=ready]").first.wait_for()
        page.locator(".harbour .hour" if width >= 940 else ".shore svg").first.wait_for()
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
