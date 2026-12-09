# solid-chat-ui

Plain Solid 2 components for an agent chat: the scrolling conversation, messages, the live steps an
agent takes, a working line, the composer, the queue of messages waiting to send, permission
prompts, and ChatView, which puts them together. Your app keeps the conversation state and talks to its own backend; the components draw
what you pass and call you back when the user acts.

- Solid 2 (`solid-js` and `@solidjs/web` 2.0.1 or later) as peer dependencies. No other dependencies.
- No shadow DOM and no Tailwind. Every input is a plain element, so your page's keyboard handling sees it.
- No markdown or code highlighting inside. You pass your own renderer as children.
- Themed with `--sc-*` CSS variables. Light and dark defaults keep text at 4.5:1 contrast or more.

Design notes and the reasoning behind each component: [docs/DESIGN.md](docs/DESIGN.md).

## Install

```sh
npm install solid-chat-ui
```

```ts
import "solid-chat-ui/styles.css";
// On a page that uses @prompting-time/ui, after its styles:
import "solid-chat-ui/themes/prompting-time.css";
```

## Components

Most components take `class` and pass `id`, `data-*`, and `aria-*` props to their root element. The
exceptions: Thread passes them to its scroller and `class` to the box around it; Composer and ChatView
take only `class` and `id` (ChatView's other props go to its parts); CopyButton takes only `class`;
Kbd takes neither. Labels are props with English defaults, except the Queue's own buttons (Send
now, Edit, Remove, Resume, Clear, Save, Cancel) and CopyButton's "Copied", which are fixed English.

### ChatView

A whole chat in one component: the conversation of your items, a working line with a button to what
waits for the user, the queue, and the composer. It keeps no messages. You pass the items and the
handlers, and the handlers you pass turn features on: `onSteer` and `onQueue` for the composer,
`onSendNow` for the queue.

```tsx
<ChatView
  items={chat().items}
  itemKey={(item) => item.seq}
  renderItem={(item, context) => <Entry item={item()} streaming={context.streaming} />}
  streaming={(item) => item.seq === lastSeq() && running()}
  empty={<EmptyState title="What do you want to change?" />}
  status={{ label: doing(), attention: waiting() ? { text: `${waiting()} requests waiting`, onJump: showWaiting } : null }}
  queue={{ items: queued(), onSendNow: steerQueued, onRemove: remove, editing: editing(), onEdit: setEditing, onSaveEdit: save, onCancelEdit: () => setEditing(null) }}
  value={draft()} onInput={setDraft} onSubmit={send}
  running={running()} onSteer={steer} onQueue={enqueue}
  onStop={running() ? stop : undefined}
/>
```

| Prop | Default | |
| --- | --- | --- |
| `items`, `itemKey(item)`, `renderItem(item, context)` | required | the conversation. Items are kept by key, so a refresh that hands new copies keeps each item's element, focus, and open folds. `item` is an accessor: read `item()` in JSX, and a new copy under the same key updates the element in place |
| `streaming(item)` | | whether an item is still being written; `renderItem` reads it as `context.streaming`, in JSX (destructuring it reads it once) |
| `empty` | | in the conversation while there are no items |
| `status` | | `{ label, since, slowAfter, slowText, elapsed, attention }`: the working line under the conversation while `label` isn't null. `attention: { text, onJump }` adds a button such as "2 requests waiting" |
| `queue` | | the Queue's props; it shows under the working line while `items` isn't empty |
| `thread` | | `{ label, autoFollow, initialFollowing, onFollowingChange, jumpLabel, live, onScroll, contentClass, ref }` for the Thread; `label` defaults to "Conversation" |
| the Composer's props | | each its own prop, passed through: `value`, `onInput`, `onSubmit`, `running`, `onSteer`, `onQueue`, `onStop`, `notice`, `toolbar`, … |

The composer's props sit flat on ChatView, not in one object, so a keystroke changes only `value`.
A `composer={{ … }}` object would be rebuilt with every keystroke, and every element inside it with
it, such as a notice that is an alert. The working line, queue, and composer sit under the
scroller, so they stay in view while the reader scrolls up. For history that loads older pages,
set `thread={{ autoFollow: false, ref }}` and place the reading position with the handle.

### Thread

The scrolling conversation. It follows the end while the reader is at the end. Scrolling up stops
following and shows "Jump to latest"; reaching the end follows again.

```tsx
<Thread label="Conversation">
  <For each={messages()}>{(m) => <Message role={m.role}>{m.text}</Message>}</For>
</Thread>
```

| Prop | Default | |
| --- | --- | --- |
| `label` | required | the scroller's accessible name |
| `autoFollow` | `true` | keep the end in view as the content grows while following; read once, when the thread mounts |
| `initialFollowing` | `true` | start following |
| `onFollowingChange(on)` | | |
| `jumpLabel` | `"Jump to latest"` | |
| `live` | `true` | `role="log"`; `false` makes it a labeled region |
| `contentClass` | | class of the column inside the scroller |
| `ref(handle)` | | `{ element, following(), follow(), scrollToEnd(), scrollTo(top) }` for apps that place the reading position themselves, such as when older pages load above |

### Message

```tsx
<Message role="assistant" author="Codex · Auth refactor" meta="AI: Claude Code" time={iso}
         headerActions={<CopyButton text={answer} label="Copy message" iconOnly />}
         actions={<button class="sc-button">Add as draft comment on config.go:18</button>}>
  <Markdown content={answer} />
</Message>
<Message role="user" context={<Quote source="Selected in config.go:18">{quote}</Quote>}>
  <p class="sc-plain">{question}</p>
</Message>
```

`role` is `user`, `assistant`, or `system`. The article is named by `label`, by default "Your message",
"Assistant message", or "Notice". The user's message sits at the end in a filled box. The `actions`
row wraps, and each control keeps its whole label.

### StreamingText

```tsx
<StreamingText streaming={asking()}><Markdown content={partial()} /></StreamingText>
<StreamingText text={partial()} />  {/* plain text, newlines kept */}
```

It is `aria-busy` while streaming, so screen readers wait for the text to settle. A still cursor
follows the last text, wherever your renderer put it. `cursor={false}` hides it.

### Steps and Step

```tsx
<Steps label="What the agent did so far">
  <For each={steps()}>{(s) => <Step title={s} />}</For>
</Steps>

<Steps label="Completed operations" summary="3 completed operations" note="Codex"
       open={open()} onToggle={setOpen}>
  <Step title="pnpm test" mono status="Failed" tone="failed" meta="Exit 1"
        open={details()} onToggle={() => setDetails(!details())}>
    <pre>{output}</pre>
  </Step>
</Steps>
```

`Steps` without a `summary` is always open. With one, it folds behind a button. `Step` takes
`tone` (`running`, `done`, `failed`, `neutral`): running steps get brighter text and, with
`startedAt`, count seconds; failed status words use the danger color. With `onToggle`, a step has a
Show details / Hide details button (`detailLabel` changes "details"). `noDetail` shows words such as
"Details weren't captured" in its place. `as="div"` or `as="article"` when the list item is your own.

### StatusLine

```tsx
<StatusLine label="Asking…" since={ask.started_at} slowAfter={10_000} elapsed>
  <button class="sc-button" onClick={stop}>Stop <Kbd>Esc</Kbd></button>
</StatusLine>
```

After `slowAfter` ms since `since` it reads "Asking… still working" (`slowText` changes the words).
`elapsed` adds ticking seconds, hidden from screen readers. Only the words are a status region.

### Composer

```tsx
<Composer value={draft()} onInput={setDraft} onSubmit={send}
          sendKey="mod-enter" submitLabel={running() ? "Queue" : "Ask"}
          onStop={running() ? stop : undefined} />
```

| Prop | Default | |
| --- | --- | --- |
| `value`, `onInput(text)`, `onSubmit()` | required | your app keeps the text |
| `sendKey` | `"enter"` | `enter`: Enter sends, ⌘/Ctrl+Enter also sends. `mod-enter`: only ⌘/Ctrl+Enter sends. Shift+Enter is always a newline. Never during IME composition or a key repeat |
| `keyHint` | on for `mod-enter` | show the key in the send button |
| `submitLabel`, `submitDisabled` | `"Send"`, empty box | `submitDisabled` also turns steering off, not queueing |
| `onStop`, `stopLabel`, `stopDisabled` | | Stop beside Send. Neither disables the other, so messages can queue while an answer runs. A click on Stop puts the focus in the box |
| `escapeStops` | `true` | Esc in the box presses Stop while Stop shows and is on; see below |
| `running`, `onSteer()`, `onQueue()` | | while the agent works, steer (send now, into the current turn) or queue (send after the turn); see below |
| `sendWhileRunning` | `"steer"` | with `onSteer` and `onQueue`, what the send key and send button do while running; the other key does the other |
| `steerLabel`, `queueLabel` | `"Steer"`, `"Queue"` | |
| `runningHint` | `"Enter steers · ⌘↵ queues · Esc stops"`, or the parts that apply | under the box while running with text; it describes the box. `""` hides it |
| `label`, `fieldLabel`, `placeholder`, `rows` | `"Message composer"`, `"Message"`, , `2` | |
| `disabled`, `busy`, `inert` | | |
| `disabledReason` | | why sending is off, under the box, which it describes |
| `top`, `notice`, `toolbar`, `footer` | | slots for quotes or previews, errors, selects, help |
| `fieldHidden` | | hide the box, as while `top` shows a preview |
| `onKeyDown(event)` | | runs first; `preventDefault()` takes the key |
| `textareaRef(el)` | | |

The box grows with its text up to `--sc-composer-max-height`, then scrolls.

While `running`, the handlers you pass decide what the send key (by `sendKey`) and the send button do:

| While running, you pass | Send key and send button | The other key and the second button |
| --- | --- | --- |
| `onSteer` and `onQueue` | steer (`sendWhileRunning="queue"`: queue) | queue (or steer): ⌘/Ctrl+Enter with `sendKey="enter"`, ⌘/Ctrl+Shift+Enter with `"mod-enter"` |
| `onQueue` | queue | none |
| `onSteer` | steer | none |
| neither | send, as when not running | none |

Tab and Shift+Tab always move the focus, so a keyboard user reaches Queue, Steer, and Stop. Nothing
steers or queues during IME composition or from a held key. Queueing needs only text, so Queue stays
on while `submitDisabled` turns steering off. A click on the second button puts the focus back in the
box, as Stop does, since both go away when the turn ends.

Esc in the box presses Stop while Stop shows and is on, and calls `preventDefault()`, so a panel's
own Esc handler that checks `defaultPrevented` skips it. The text stays in the box. Without Stop,
Esc does nothing and passes on. Your `onKeyDown` runs first: a menu on the box closes on Esc and
calls `preventDefault()`, and the Esc after that stops. The Queue's editor takes its own Esc. Set
`escapeStops={false}` if your app binds stopping to another key.

These keys follow what the agent harnesses agree on; `docs/keyboard-research.md` has the comparison
and its sources.

```tsx
<Composer value={draft()} onInput={setDraft} onSubmit={send}
          running={running()} onSteer={steer} onQueue={enqueue} steerLabel="Steer Codex"
          onStop={running() ? stop : undefined} />
```

### Queue

```tsx
<Queue items={queued()} paused={pauseReason()} onResume={resume} onClear={clear}
       onSendNow={sendNow} onRemove={remove}
       editing={editing()} onEdit={setEditing} onSaveEdit={save} onCancelEdit={() => setEditing(null)} />
```

"Queued · 2", then each message cut to two lines until a click opens it, with Send now, Edit, and
Remove. `paused`: `null` while the queue runs; a reason, or `""` for "Queue paused after a failure",
while it waits for Resume. The editor takes the focus with the caret at the end; ⌘↵ saves; Esc
cancels and calls `preventDefault()`, so a panel-level Esc handler can skip it.

### ApprovalCard

```tsx
<ApprovalCard title="Run pnpm test" source="Codex" scope="Workspace"
              details={[{ term: "Requesting conversation", value: "Auth refactor" }]}
              actions={<><button class="sc-button">Deny</button><button class="sc-button" data-variant="primary">Allow</button></>}
              status={status()} statusRef={(el) => (statusEl = el)}>
  <code>pnpm test</code>
</ApprovalCard>
```

Layout only. The status line is focusable, so you can move the focus to it after responding.
`headingLevel` (default 4).

### Quote, EmptyState, Suggestions, ErrorNotice, CodeBlock, CopyButton, Kbd

```tsx
<Quote source="Selected in internal/cacheconfig/config.go:18">{text}</Quote>
<EmptyState title="No questions yet." actions={<Suggestions label="Try asking" items={qs} onPick={ask} />}>
  Ask anything about this pull request.
</EmptyState>
<ErrorNotice title="Failed:" onRetry={retry}>whooper ask gave no answer.</ErrorNotice>
<CodeBlock code={source} language="go">{highlighted}</CodeBlock>
<CopyButton text={answer} label="Copy message" iconOnly />
<Kbd>⌘↵</Kbd>
```

- `Suggestions` renders nothing without items; `render(item)` draws an item your way; `showLabel={false}` keeps the heading for screen readers only.
- `ErrorNotice`'s words are an alert; Retry comes after them, outside the alert.
- `CodeBlock` highlights nothing: pass your highlighted code as children, or it shows the plain code.
- `CopyButton` reports "Copied" or "Couldn't copy. Try again." in a status, and stays silent for a copy of text that changed meanwhile, as in a streaming reply.

The class names `sc-button` (with `data-variant="primary"`) and `sc-link` are public, for your own
buttons inside the slots.

## Theming

Set any token on `:root` or an ancestor, usually to your own variable. The defaults use `:where()`,
so your rule always wins.

```css
:root {
  --sc-text: var(--my-text);
  --sc-accent: var(--my-primary);
}
```

A token you set to another `--sc-*` token resolves where you set it, so set such tokens on the element
whose theme they should follow. The four layout tokens with defaults from other tokens
(`--sc-thread-padding`, `--sc-composer-font-size`, `--sc-steps-font-size`, `--sc-steps-color`) are
unset until you set them.

Light is the default. Dark applies under `[data-theme="dark"]` on any ancestor, or with the system's
dark setting unless `[data-theme="light"]`. `themes/prompting-time.css` maps every token to
`@prompting-time/ui`'s `--s-*` variables; copy it to map to another theme.

| Token | Use |
| --- | --- |
| `--sc-bg` | card backgrounds (approval card) |
| `--sc-surface` | your message's box |
| `--sc-field-bg` | text boxes |
| `--sc-text`, `--sc-text-muted` | text, quieter text (meta, steps, hints) |
| `--sc-border`, `--sc-border-strong` | dividers; control and field borders |
| `--sc-button-bg`, `--sc-button-hover-bg` | buttons |
| `--sc-accent`, `--sc-accent-hover`, `--sc-accent-text` | the primary button |
| `--sc-disabled-bg`, `--sc-disabled-text` | disabled controls |
| `--sc-danger` | failed, beside the word |
| `--sc-focus`, `--sc-focus-width` | focus ring |
| `--sc-code-bg`, `--sc-font-mono` | code and tool output |
| `--sc-shadow` | Jump to latest |
| `--sc-size-xs`, `-sm`, `-md`, `-lg`, `--sc-leading` | type sizes and line height |
| `--sc-weight-strong`, `--sc-button-weight` | |
| `--sc-space-1` … `--sc-space-4` | 4, 8, 12, 16 px |
| `--sc-radius`, `--sc-border-width`, `--sc-control-height` | |
| `--sc-content-max` | the conversation column's width |
| `--sc-thread-padding`, `--sc-user-max`, `--sc-composer-max-height`, `--sc-composer-font-size`, `--sc-quote-max-height`, `--sc-detail-max-height`, `--sc-steps-font-size`, `--sc-steps-color` | |
| `--sc-duration` | Jump to latest's fade; nothing moves under Reduce motion |

Color carries three meanings at most: danger, the accent, and neutrals. Running work brightens
instead of taking a color.

## Develop

```sh
npm install
npm test                          # vitest: behavior, keys, ARIA, axe, theme contrast
npm run typecheck
npm run gallery                   # every component, light and dark: http://localhost:5190/gallery/index.html
npm run check:gallery             # axe with color contrast, keyboard paths, in Chrome and WebKit
npm run build                     # dist/index.js and dist/types
```
