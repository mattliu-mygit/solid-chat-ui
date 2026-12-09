// Serves the gallery, opens it in Chromium and WebKit, runs axe on the whole page (color contrast
// included, which jsdom can't check), drives the keyboard paths, and saves a screenshot.
// Usage: node scripts/check-gallery.mjs [screenshot-dir]
import { readFileSync } from "node:fs";
import { createRequire } from "node:module";
import { chromium, webkit } from "playwright";
import { createServer } from "vite";

const out = process.argv[2] ?? "/tmp";
const axeSource = readFileSync(createRequire(import.meta.url).resolve("axe-core/axe.min.js"), "utf8");
const server = await createServer({ server: { port: 5191, strictPort: true }, logLevel: "error" });
await server.listen();
const url = "http://localhost:5191/gallery/index.html";
let failed = false;
const fail = (message) => {
  failed = true;
  console.log(`FAIL ${message}`);
};

for (const [name, engine] of [["chromium", chromium], ["webkit", webkit]]) {
  // Chromium through the installed Google Chrome, so the check needs no browser download.
  const browser = await engine.launch(name === "chromium" ? { channel: "chrome" } : {});
  const page = await browser.newPage({ viewport: { width: 1440, height: 900 } });
  const errors = [];
  page.on("pageerror", (error) => errors.push(error.message));
  page.on("console", (message) => message.type() === "error" && errors.push(message.text()));
  await page.goto(url);
  await page.getByRole("log").first().waitFor();
  await page.addScriptTag({ content: axeSource });
  // One theme at a time: the gallery draws the same components twice, which would read as duplicate landmarks.
  const violations = await page.evaluate(async () => {
    const found = [];
    for (const mode of ["light", "dark"]) {
      const result = await window.axe.run({ include: [[`[data-theme="${mode}"]`]] }, { rules: { region: { enabled: false } } });
      found.push(...result.violations.map((v) => `${mode} ${v.id} (${v.nodes.length}): ${v.nodes.slice(0, 3).map((n) => n.target.join(" ")).join(", ")}`));
    }
    return found;
  });
  if (violations.length) fail(`${name} axe: ${violations.join("; ")}`);
  else console.log(`ok ${name} axe: no violations, color contrast included`);

  // Keyboard: ⌘↵ queues from the light theme's composer, ↑ in the empty box edits the last queued
  // message, Esc cancels the edit without leaving the editor's text behind.
  const light = page.getByRole("group", { name: "light theme" });
  const box = light.getByRole("textbox", { name: "Question" });
  await box.fill("Is 18 documented anywhere?");
  await box.press(name === "webkit" ? "Meta+Enter" : "Control+Enter");
  const queued = light.getByRole("button", { name: "Is 18 documented anywhere?" });
  if (!(await queued.isVisible())) fail(`${name}: ⌘↵ didn't queue the question`);
  await box.press("ArrowUp");
  const editor = light.getByRole("textbox", { name: "Queued message" });
  await editor.waitFor();
  // The editor takes the focus in the frame after it is drawn.
  const focused = await page.waitForFunction(() => document.activeElement?.getAttribute("aria-label") === "Queued message", null, { timeout: 2000 }).then(() => true, () => false);
  if (!focused) fail(`${name}: the queue editor didn't take the focus`);
  await editor.press("Escape");
  if (await editor.count()) fail(`${name}: Esc didn't close the queue editor`);
  // The fold of completed operations closes on Enter and says so.
  const fold = light.getByRole("button", { name: /3 completed operations/ });
  await fold.focus();
  await page.keyboard.press("Enter");
  if ((await fold.getAttribute("aria-expanded")) !== "false") fail(`${name}: Enter didn't fold the steps`);
  await page.keyboard.press("Enter");
  // ChatView while Codex works: ⌘↵ queues the message and keeps the focus in the box; Tab leaves the
  // box for Stop; Enter steers the message into the conversation; Esc stops and keeps the draft.
  const mod = name === "webkit" ? "Meta" : "Control";
  // WebKit on macOS skips buttons on Tab unless Option is held, as Safari does by default.
  const tab = name === "webkit" ? "Alt+Tab" : "Tab";
  const focusedName = () => page.evaluate(() => document.activeElement?.getAttribute("aria-label") ?? document.activeElement?.textContent?.trim());
  const codex = light.getByRole("textbox", { name: "Message to Codex" });
  await codex.fill("Check the timeout too");
  await codex.press(`${mod}+Enter`);
  if (!(await light.getByRole("button", { name: "Check the timeout too" }).isVisible())) fail(`${name}: ⌘↵ didn't queue the message to Codex`);
  if ((await focusedName()) !== "Message to Codex") fail(`${name}: queueing moved the focus out of the box`);
  await codex.fill("Skip the flaky test");
  await codex.press(tab);
  if ((await focusedName()) !== "Stop") fail(`${name}: Tab from the box with text didn't reach Stop (focus on ${await focusedName()})`);
  await page.keyboard.press(`Shift+${tab}`);
  if ((await focusedName()) !== "Message to Codex") fail(`${name}: Shift+Tab from Stop didn't come back to the box`);
  await codex.press("Enter");
  if (!(await light.getByRole("article", { name: "Your message" }).filter({ hasText: "Skip the flaky test" }).isVisible())) fail(`${name}: Enter didn't steer the message into the conversation`);
  const working = light.getByText("Codex is waiting for you");
  if (!(await working.isVisible())) fail(`${name}: Codex wasn't working before Esc`);
  await codex.fill("Wait, one more thing");
  await codex.press("Escape");
  if (await working.count()) fail(`${name}: Esc in the box didn't stop Codex`);
  if ((await codex.inputValue()) !== "Wait, one more thing") fail(`${name}: Esc cleared the draft`);
  // Send again to start a turn, then stop it from the keyboard through the button: the focus comes back to the box.
  await codex.press("Enter");
  await working.waitFor();
  await codex.focus();
  await page.keyboard.press(tab);
  if ((await focusedName()) !== "Stop") fail(`${name}: Tab from the empty box didn't reach Stop`);
  await page.keyboard.press("Enter");
  if (await working.count()) fail(`${name}: Enter on Stop didn't stop Codex`);
  if ((await focusedName()) !== "Message to Codex") fail(`${name}: after Stop the focus didn't come back to the box (focus on ${await focusedName()})`);
  // Action labels keep their whole text.
  const action = light.getByRole("button", { name: "Add as draft comment on config.go:18" });
  const cut = await action.evaluate((el) => el.scrollWidth > el.clientWidth + 1);
  if (cut) fail(`${name}: the draft action's label is cut off`);
  if (errors.length) fail(`${name} page errors: ${errors.join("; ")}`);
  else console.log(`ok ${name}: keyboard paths, labels whole, no page errors`);
  await page.screenshot({ path: `${out}/solid-chat-gallery-${name}.png`, fullPage: true });
  await browser.close();
}
await server.close();
process.exit(failed ? 1 : 0);
