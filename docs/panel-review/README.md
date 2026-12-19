# Chrome panel review · 2026-12-19

Reviewed version 0.2.0 at `f88b5fe` in a temporary Chrome for Testing 161.0.8219.4 profile on Windows. The bundle matches the [Phase 2 QA digest](../qa-report.md). This review leaves the application unchanged.

## Findings in priority order

1. **An export can silently omit a later edit.** Create a draft, go back twice, edit the personal note, choose **Resume draft**, then inspect the text. The earlier draft remains intact but lacks the edit. Export remains enabled with no warning. Preserve manual draft edits, mark changed inputs and offer a choice between keeping the current draft and reviewing changes before rebuilding. Test removing a previously included file too.
2. **Preview is off screen during capture.** At 360 × 676 even one note pushes **Preview inputs** below the fold. With several notes or attachments, use a persistent primary action with enough bottom padding to keep the last input visible.
3. **Code and images are hard to inspect at panel width.** The separate attachment preview wraps Python identifiers and shrinks the port diagram. Offer horizontal code scrolling and an enlarge control for images. Keep the clear local-only indicator and four-step progress display.

## Evidence

The Windows helper could not bind to the Chrome for Testing window after reselecting it. The toolbar click remains unverified. In a separate isolated headless run, the browser opened the native panel via the side panel API. The test targeted the new extension document, entered the synthetic lesson and a 01:08 note, switched tabs, closed and reopened the panel via the API, checked the text again and created a draft. The same note survived both transitions.

| Setup | Capture |
| --- | --- |
| ![Setup](native-start.png) | ![Capture](native-notes.png) |
| ![Review](native-review.png) | ![Draft](native-draft.png) |

The native screenshots came from a one-off browser probe. Separately, `node extension/test.mjs` passed at 16:54 UTC, including attachment preview, draft restoration, Markdown download content and narrow layout. That suite exercises editing in an extension tab. Installed Chrome 158, physical toolbar clicks and a full browser restart were outside the verified results. No personal profile, live provider or Notion data was used.
