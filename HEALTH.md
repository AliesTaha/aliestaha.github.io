# Health updater

Body reads `assets/data/health.json`. The public snapshot contains approved daily measurements, never credentials, account identifiers, raw records, or exact sleep/workout timestamps. Missing values remain null. Previous snapshots remain in Git history.

Body opens with the Hevy training log from `assets/data/lifting.json`. **Past year** shows the twelve months ending on the last published date. Each calendar year becomes available with its first update. **All** fits the full history into one view, with a divider at each January 1. On phones the calendar wraps into two rows of weeks near the middle of the selected period. Tap a day or slide across a row to read the date and any gap note. The filters apply only to the calendar and its totals.

Each square represents a day. Brown marks training days, gray marks short breaks and diagonal hatching marks gaps. Faint dots mark dates outside the log in a partial calendar year. The count includes each recorded training date once. The weekly average appears after seven known days in the selected period. It is seven times the number of distinct gym days divided by the number of known calendar days. It includes days off and ignores missing records.

The calendar extends back to the earliest post. Dates before the first Hevy entry follow an estimated pattern of two training days followed by one day off, counting backward from the first recorded pair of training days. Hover, tap or use the arrow keys to see a date’s status, including whether it is estimated. The count, weekly average, gaps, strength and Vitals use recorded data only. Gap lengths and notes use the full history even when the selected period shows only part of the break.

Seven or more consecutive days with zero sessions form a gap. A workout, missing date or unknown session count interrupts the run. Hover, tap or use the arrow keys on a hatched day to see the date range, duration and any personal note. The strength charts hatch the same dates. The notes in `GAP_NOTES` in `assets/js/hevy.js` apply only to gaps that overlap those dates. They stay separate from the automatically refreshed Hevy snapshot.

Circles link to the same Mind and Soul entries as the writing timelines. Hover or focus a circle to preview the title, date and proximity to a gap within seven days. Click the circle to open the post. On touchscreens, tap once to preview and then tap the title or the circle to open it. If several posts share a date, choose one from the preview.

Strength tracks incline dumbbell bench, barbell squat, pull-ups, hammer curls, single-arm cable rows, dumbbell lateral raises, flat barbell bench, triceps pushdowns, cable lat pulldowns and barbell overhead presses. Each chart uses a fixed Hevy exercise ID stored in the private cache. Flat and incline bench have separate histories, as do standard and rope pushdowns. The site charts only standard pushdowns.

For each loaded exercise, the chart uses the best eligible set on each local training date and [Hevy's estimated 1RM calculation](https://help.hevyapp.com/hc/en-us/articles/36954464726167-Understanding-Your-Estimated-One-Rep-Max-1RM-in-Hevy). Inspecting a point shows the logged pounds and reps. The browser converts kilograms once using 1 lb = 0.45359237 kg and keeps dumbbell weights per hand. An exercise logged without a positive working weight stays linked to the calendar and has no estimate. The October 5, 2025 correction applies only to the erroneous incline dumbbell press measurement. The workout totals and the other lifts stay intact.

Pull-ups sum unweighted working-set reps within each workout. When several workouts share a date, the chart shows the greatest complete workout total. Missing eligible set data makes a workout total unknown. Lifting schema v2 publishes these daily summaries. The publisher can still read older five- and eight-lift snapshots for comparison and requires all ten exercises in new ones.

The training log stays above the switch for Strength and Vitals. The first visit to Body opens Strength. Returning from Mind or Soul restores the last view. Select a tab or use the left and right arrow keys to change views. The links `/#strength` and `/#vitals` open the respective tabs directly. Both panels share one grid cell so switching preserves the page height, selected lift, chart ranges and pinned date.

Strength opens with ten illustrations in two rows on desktop or three on phones. Select a drawing or its label to center it above the progress chart. The chart opens on All and also offers Week and Month. Use the neighboring lift names, arrow keys or a horizontal swipe on the drawing to change lifts. Select All lifts, select the same illustration again or press Escape to return to the gallery. The `strength_lifts` list in `index.html` sets the order of the windows, illustrations, labels and calendar links.

Select a lift to highlight its recorded dates, or inspect a day to highlight the corresponding lifts. On larger screens fine lines also connect the illustrations to the dates. Estimated days have no lift details.

Strength plots a dot for each measured day. The five-session EMA weights the latest observation by one third and the previous average by two thirds. It uses the full history of that lift before applying the date filter. Rest days leave the average unchanged. A marked training gap, unknown date or missing measurement starts a new segment. Segments with two or more visible readings use monotone cubic interpolation between EMA values. The ring marks the most recent best value in the selected range. Reduced motion removes transitions.

Vitals shows WHOOP sleep score, recovery, strain, resting heart rate, workout time, and steps. Week/Month/All uses 7/30/all calendar days. Numbers show daily averages except resting heart rate, which shows the latest reading. Hover or select a date to inspect all six charts together. The dashed EMA spans are 3/7/14 days. Arrows indicate the direction of change. Use the date arrows to move one day at a time. Select the date or press Escape to return to the overview. The figure stays the same size across dates. The heart uses the selected day's resting rate, or the latest reading in the overview. It pauses on missing readings and respects reduced motion.

The browser treats negative workout durations and daily WHOOP workout totals of 12 hours or more as missing before computing the chart, average and EMA. This excludes the 1,440-minute entry from November 6, 2026. Other metrics, including steps, and the source export stay intact.

## Automatic refresh

The macOS LaunchAgent `com.aliestaha.health-sync` checks each minute and refreshes hourly, after waking, or five minutes after a transient failure. It allows 30 seconds after waking for the network to settle. The Mac must be awake, online, and logged in. Closing Codex has no effect. The dashboard keeps the last good data and marks it stale after three hours. Rejected authorizations back off to hourly checks; replacing the saved credentials triggers a refresh on the next minute check. Credentials are detected by file modification time, without reading their contents into scheduler status.

The installed runtime is `~/.local/share/whoop-codex/health-sync/`. WHOOP credentials stay under `~/.whoop-mcp/`; the Hevy API key is in the private file `~/.config/hevy/api-key`. The read-only Hevy client is installed at `~/.local/share/hevy-codex/hevy_connector.py` and is registered as the `hevy` Codex MCP server. The checkout can move without stopping the service.

Install or update the service after changing its scripts:

```sh
~/.local/share/whoop-codex/.venv/bin/python scripts/install_health_agent.py --install
```

Manual refresh and publication:

```sh
~/.local/share/whoop-codex/.venv/bin/python scripts/refresh_health.py --publish
```

Omit `--publish` to validate without publishing. Use `--dataset health` or `--dataset lifting` for one source; the default refreshes both. The runner locks against overlap; the publisher validates each dataset against its own allowed fields and can update only `assets/data/health.json` or `assets/data/lifting.json`. Each source refreshes independently. Failed fetches or validation preserve that source's last public snapshot. A scheduled run records success only after Pages deployment and both live publication timestamps are verified.

## Troubleshooting

```sh
launchctl print gui/$(id -u)/com.aliestaha.health-sync
cat ~/.local/share/whoop-codex/health-cache/scheduled-status.json
```

Sanitized logs are in the same private cache directory. If status reports `whoop_auth_failed`, reconnect:

```sh
~/.local/share/whoop-codex/.venv/bin/python ~/.local/share/whoop-codex/health-sync/scripts/reconnect_whoop.py
```

Complete sign-in on WHOOP's browser page. This helper then refreshes and publishes the data and verifies the live site. If an updater is already running, the next minute check detects the new credentials. The first authorization failure also writes a reconnect instruction to the private `launchd-error.log`. No browser is opened automatically by background checks.

The connector already serializes rotating-token refreshes across processes and saves tokens atomically. Normal access-token expiration is handled automatically. A revoked or rejected refresh token still requires WHOOP sign-in; an awake laptop cannot override the provider's authorization decision. The October 27 repair confirmed an HTTP 400 on the previous refresh token and restored access with fresh authorization; the original reason WHOOP rejected that token was not established.

Scheduler regression checks: `python -m unittest discover -s scripts -p 'test_*.py'`.

For `hevy_auth_failed`, generate a replacement key at `https://hevy.com/settings?developer` and save it through the local form:

```sh
~/.local/share/whoop-codex/.venv/bin/python ~/.local/share/hevy-codex/connect.py
```

The helper prints a temporary localhost URL and verifies the key before saving it. Check the private connection without printing workouts or credentials:

```sh
~/.local/share/whoop-codex/.venv/bin/python ~/.local/share/hevy-codex/hevy_connector.py status
```

To stop the service:

```sh
launchctl disable gui/$(id -u)/com.aliestaha.health-sync
launchctl bootout gui/$(id -u)/com.aliestaha.health-sync
```

Run the installer to re-enable it. Revoke the integration in WHOOP to stop API access.
