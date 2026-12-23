"""Smoke-test a Jekyll build with an isolated Playwright browser.

The site is always drawn by day. Every check runs with an old night preference,
a dark system theme and a clock set to 11 pm in San Francisco.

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


class Server(ThreadingHTTPServer):
    # A page opens dozens of files at once. The default queue of five drops some.
    request_queue_size = 256
    daemon_threads = True


def check(browser, base, width, height, still):
    page = browser.new_page(
        viewport={"width": width, "height": height},
        reduced_motion="reduce" if still else "no-preference",
        timezone_id="America/Los_Angeles",
        color_scheme="dark",
    )
    page.clock.set_system_time("2026-12-21T23:00:00-08:00")
    page.set_default_timeout(10000)
    page.route("**/*", lambda r: r.continue_() if r.request.url.startswith(base) else r.abort())
    errors = []
    page.on("pageerror", lambda error: errors.append(str(error)))
    page.on("response", lambda r: errors.append((r.status, r.url)) if r.status >= 400 else None)
    page.add_init_script("""
        if (!sessionStorage.seeded) {
          sessionStorage.seeded = 1;
          localStorage.setItem('alibytes.lighting', 'night');
        }
    """)

    def settled():
        assert page.evaluate("""() => {
          const root = document.documentElement, style = getComputedStyle(root);
          return root.dataset.tone === 'day' && style.colorScheme === 'light' &&
            style.backgroundColor === 'rgb(243, 238, 228)' &&
            localStorage.getItem('alibytes.lighting') === null;
        }""")
        page.evaluate("document.fonts.ready")
        assert page.evaluate("document.documentElement.scrollWidth <= innerWidth + 1")
        assert not errors, errors

    try:
        page.goto(base, wait_until="networkidle")
        settled()
        page.locator("[data-mind-post] .mind-sketch").first.wait_for()
        page.locator(".pier-dial .hour[transform]").first.wait_for(state="attached")
        page.locator(".engraving[data-ink=ready]").first.wait_for()
        if still:
            assert not page.evaluate("document.getAnimations().some(a => a.playState === 'running')")

        # The drawn city is always there. The fog and the model come after it.
        page.evaluate("scrollTo({top: document.body.scrollHeight, behavior: 'instant'})")
        page.wait_for_function("document.querySelector('.city-still').naturalWidth > 0")
        page.wait_for_function("document.querySelectorAll('.hill img').length === 5 && [...document.querySelectorAll('.hill img')].every(i => i.naturalWidth)")
        if page.evaluate("!!document.createElement('canvas').getContext('webgl2')"):
            page.locator(".fog").wait_for(state="attached")
        page.evaluate("scrollTo({top: 0, behavior: 'instant'})")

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
            return getComputedStyle(button).outlineStyle === "none" && img.naturalWidth > 0 &&
              ground.clipPath.includes("ground-pullups");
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
        settled()

        # Search every post, mend a slip, and land on the paragraph itself.
        page.goto(base + "/?q=quantizaton#mind")
        page.locator(".finds .passage").first.wait_for()
        assert "quantization" in page.locator(".search output").inner_text()
        page.locator(".search input").fill("norm concentrates")
        page.wait_for_function("document.querySelector('.search output').textContent.includes('in 1 post')")
        assert page.locator(".finds .passage mark").first.inner_text() == "norm"
        assert not page.evaluate("document.querySelector('.finds').textContent.includes('&lt;')")
        page.locator(".finds .passage").first.click()
        page.wait_for_function("document.activeElement.matches('#mind-reader .prose p') && document.activeElement.textContent.includes('norm concentrates')")
        page.wait_for_function("(y => y > 40 && y < innerHeight * .7)(document.activeElement.getBoundingClientRect().top)")
        page.go_back()
        page.locator(".finds .passage").first.wait_for()
        page.locator(".search input").press("Escape")
        page.locator(".search input").press("Escape")
        page.locator(".topics .search-open").wait_for()
        assert page.locator("#mind-posts .post-row:visible").count() == 13
        # A real edition rather than a mock reader. Check both access paths.
        page.locator("[data-filter=mind]").click()
        link = page.locator("#mind-posts .post-row [data-mind-post]").first
        path = link.get_attribute("href")
        link.click()
        for inline in (True, False):
            if not inline:
                page.goto(base + path.lstrip("/"), wait_until="networkidle")
            page.locator(".reader h1").wait_for()
            settled()
            if inline:
                page.keyboard.press("Escape")
                page.locator("#mind-posts .post-list").wait_for()
        page.goto(base + "writing/nibbling-report/", wait_until="networkidle")
        steps = page.locator(".compact-steps")
        steps.locator("button").last.press("End")
        assert steps.locator("output").text_content().startswith("6/6")
        assert page.locator(".compact-messages .current").count() == 8

        # The angles gather at 45 degrees as the level rises.
        page.goto(base + "#mind/turboquant")
        angles = page.locator("figure.angles")
        level = angles.locator("input")
        level.scroll_into_view_if_needed()
        assert "0° to 360°" in angles.locator(".slide-read").inner_text()
        level.press("ArrowRight")
        level.press("End")
        page.wait_for_function("document.querySelector('.angles input').value === '7'")
        assert "3.6° from 45°" in angles.locator(".slide-read").inner_text()
        assert level.get_attribute("aria-valuetext") == "Level 7. Each radius summarizes 64, typically 3.6° from 45°"
        page.wait_for_function('''() => {
          // Most of the ink under the rim now stands near the middle.
          const c = document.querySelector('.angles canvas'), d = c.getContext('2d').getImageData(0, c.height * .6, c.width, c.height * .1).data;
          let near = 0, far = 0;
          for (let i = 3, x = 0; i < d.length; i += 4, x = (x + 1) % c.width) if (Math.abs(x / c.width - .5) < .1) near += d[i]; else far += d[i];
          return near > far * 20;
        }''')

        # Winding the loop: the article's own numbers at two passes, then ten.
        page.goto(base + "#mind/inside-glm-5-4-largest-looping-model")
        passes = page.locator("figure.loops input")
        passes.scroll_into_view_if_needed()
        assert passes.get_attribute("aria-valuetext") == "2 passes, 106 layers per token. GLM5.4: ~22 requests. Full-pass loop: ~16 requests. Non-looping: ~3 requests"
        passes.press("End")
        page.wait_for_function("document.querySelector('.loops input').value === '10'")
        assert passes.get_attribute("aria-valuetext") == "10 passes, 330 layers per token. GLM5.4: ~22 requests. Full-pass loop: ~5 requests. Non-looping: weights alone do not fit"
        assert "extended to 10 passes" in page.locator(".loops-note").inner_text()

        # The ten kernels, at the latencies of the article's own table.
        page.goto(base + "#mind/fastest-video-kernel-in-the-world")
        kernel = page.locator("figure.kernels input")
        kernel.scroll_into_view_if_needed()
        rows = page.locator("table.iterations tbody tr")
        for step, key in ((1, "Home"), (2, "ArrowRight"), (10, "End")):
            kernel.press(key)
            page.wait_for_function(f"document.querySelector('.kernels input').value === '{step}'")
            latency, times = rows.nth(step + 1).locator("td").nth(2).inner_text().strip(), rows.nth(step + 1).locator("td").nth(3).inner_text().strip()
            words = kernel.get_attribute("aria-valuetext")
            assert f"{latency} microseconds, {times} Triton" in words, (words, latency, times)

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
        assert "ink-press" in diagram.evaluate("el => getComputedStyle(el).filter")
        diagram.click()
        page.locator("dialog[open] [data-native]").click()
        zoom = page.locator("dialog[open] .enlargement")
        assert "ink-press" in zoom.evaluate("el => getComputedStyle(el).filter")
        page.keyboard.press("Escape")
        if width == 390:
            # A wrapped equation gets one scrollable frame and one keyboard stop.
            page.goto(base + "writing/four-bits/", wait_until="networkidle")
            settled()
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
        settled()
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
    with Server(("127.0.0.1", 0), handler) as server, sync_playwright() as pw:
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
