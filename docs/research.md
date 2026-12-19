# One-lecture feasibility check · 2026-12-19

**Proceed with a manual-input prototype.** The local workflow works with a prepared explanation and a simulated destination. Automatic lesson understanding, live publishing and a repeatable ₹0 hosted workflow remain unverified.

## Reproduce the experiment

Open the [editable draft](../tests/fixtures/docker/draft.md) alongside the [original diagram](../tests/fixtures/docker/ports.svg). The URL in [lesson.json](../tests/fixtures/docker/lesson.json) is intentionally fictional. The template assembles selected notes, [server.py](../tests/fixtures/docker/server.py) and a [Dockerfile](../tests/fixtures/docker/Dockerfile). It embeds the diagram by reference. The explanation and two Docker citations were prepared for this example. No image recognition or automated search occurred.

From the repository root on Windows, run `py -B tests/test_docker_feasibility.py -v` with Python 3.12. Edit a copy of the Markdown because the test compares the original against the template.

| Check | Observed on Windows with Python 3.12.2 |
| --- | --- |
| Draft | Render matched the checked-in Markdown. SVG parsed and the draft linked it and two Docker sources. |
| Example server | GET on an ephemeral loopback port returned HTTP 200 and the expected greeting. Docker CLI unavailable, so the image build and published ports remain untested. |
| Timeout before create | Reopening SQLite recovered the exact edit. Two more attempts left one simulated page and its ID. |
| Timeout after create | The page existed without a local ID. Retry matched the key and content, recovered the ID and created no duplicate. |
| Different existing content | Stopped for review and preserved existing notes. |

The harness uses temporary SQLite files and a single writer with immediately visible in-memory pages. It tests an edited string, not an editor UI. For [Notion data source queries](https://developers.notion.com/reference/query-a-data-source), agree on a destination and a Lecture Key property first. Scope identity by destination and stable course/lecture IDs. Persist the approved draft before sending. Serialize attempts per key. After an uncertain create, reconcile by key and content. If visibility is uncertain, pause for review instead of blindly creating again. Confirm replacements. Respect [Retry-After](https://developers.notion.com/reference/request-limits). Concurrent writes, partial block uploads, delayed visibility and image transfer need live tests. A local SVG link will not travel to Notion by itself.

## Daily session and minimum Chrome access

| Step | Charlie selects or confirms | Possible automation |
| --- | --- | --- |
| Start | Course, section, lecture, URL and timestamp | Validate fields and reuse confirmed course context. |
| Collect | Type notes, paste permitted excerpts and pick permitted files, slides, diagrams, PDFs or code | Preview filenames, text and thumbnails locally. Exclude unselected inputs. |
| Analyze | Approve exactly what leaves the device and the provider | Assemble draft and label sources. Mark research pending when unavailable. |
| Save | Edit, choose destination and approve publishing or replacement | Save locally, reconcile retries and report status. |

For a persistent study view use [Chrome sidePanel](https://developer.chrome.com/docs/extensions/reference/api/sidePanel) on MV3 Chrome 114+ with `permissions: ["sidePanel"]` and `side_panel.default_path` pointing to packaged HTML. Chrome 116+ supports opening programmatically after a user gesture. A popup loses the working view when dismissed. A separate tab needs no panel permission but takes the learner away from the lesson.

For direct panel fetches to a loopback backend add only [host_permissions](https://developer.chrome.com/docs/extensions/develop/concepts/network-requests) for `http://127.0.0.1/*`. Restrict the client to the chosen port and validate callers in the backend. No host access for an offline panel. No tabs, scripting, storage, capture, clipboard-read or Udemy access needed for this path. Leave the scaffold manifest unchanged until a panel exists.

Optional later [activeTab](https://developer.chrome.com/docs/extensions/develop/concepts/activeTab) can suggest URL/title after an explicit extension invocation. Confirm and strip sensitive URL parameters. No permitted automatic Udemy metadata, timestamps or transcript integration established. Avoid content scripts, background monitoring and playback access.

## Hosted options and cost evidence

Public documentation checked 2026-12-19. No account quotas, credentials or provider calls tested. Budget one approved request per lecture for text, code and one diagram. Actual capacity depends on token sizes and account limits.

- **Gemini 3.1 Flash-Lite** is the first synthetic visual candidate. [Pricing](https://ai.google.dev/gemini-api/docs/pricing#gemini-3.1-flash-lite) lists free input and output. [Active limits](https://ai.google.dev/gemini-api/docs/rate-limits) depend on project and model, so check AI Studio before relying on daily capacity. Export the diagram to a [supported PNG](https://ai.google.dev/gemini-api/docs/image-understanding) before testing. [Unpaid terms](https://ai.google.dev/gemini-api/terms) allow product improvement and human review where applicable. Keep private material out.
- **Groq** is a text fallback. The [limits table](https://console.groq.com/docs/rate-limits) shows GPT-OSS-20B at 10 requests/minute, 100/day, 8,000 tokens/minute and 200,000/day. Plan labels are ambiguous in the retrieved page. Verify the free organization limits first. [Data handling](https://console.groq.com/docs/your-data) describes US storage and exceptions including monitoring logs up to 30 days.
- **OpenRouter** [free model limits](https://openrouter.ai/docs/api/reference/limits) show 20 requests/minute and 50/day below $10 purchased credits. No credit purchase proposed. Availability, image support and [retention/training](https://openrouter.ai/docs/features/privacy-and-logging) depend on the route. Pin an approved free route or skip it.
- **Research** uses manually verified official links first. Gemini's [pricing table](https://ai.google.dev/gemini-api/docs/pricing#gemini-3.1-flash-lite) marks Search grounding unavailable in the standard free column. Its paid column lists 5,000 shared monthly requests then $14 per 1,000. Leave hosted search disabled. Do not assume free inference includes search.

Keep credentials outside the extension and repository. Verify regional eligibility, retention, residency and free-only enforcement before enabling any provider. If limits run out, retain work locally, show queued status and offer manual drafting. Never silently switch providers or enable billing. Queue behavior remains untested.

**Next evidence needed** — try the manual flow in Chrome with synthetic files. Then test whether an approved free model reads both port numbers from the diagram alone. With a chosen test destination, repeat both failure cases and count matching Notion pages before expanding scope.
