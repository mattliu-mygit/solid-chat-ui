import { For, omit, Show, untrack, type Accessor } from "solid-js";
import type { JSX } from "@solidjs/web";
import { Composer, type ComposerProps } from "./Composer";
import { Queue, type QueueProps } from "./Queue";
import { StatusLine, type StatusLineProps } from "./StatusLine";
import { Thread, type ThreadProps } from "./Thread";

/** What ChatView tells renderItem about its item. */
export interface ChatItemContext {
  /** Whether the item is still being written, from the app's `streaming`. Read it in JSX, where it updates. */
  readonly streaming: boolean;
}

/** The working line under the conversation. */
export interface ChatViewStatus extends Pick<StatusLineProps, "since" | "slowAfter" | "slowText" | "elapsed"> {
  /** What the agent is doing, such as "Codex is working…"; null while it does nothing. */
  label: JSX.Element | null;
  /** Something waiting for the user, maybe out of view, such as "2 requests waiting": a button that calls onJump. */
  attention?: { text: string; onJump(): void } | null;
}

/** The Queue under the conversation; ChatView shows it only while it has items. */
export type ChatViewQueue<Id extends string | number = string | number> = Pick<
  QueueProps<Id>,
  | "items"
  | "label"
  | "heading"
  | "paused"
  | "pausedText"
  | "pausedPrefix"
  | "onResume"
  | "onClear"
  | "onSendNow"
  | "sendNowDisabled"
  | "onRemove"
  | "editing"
  | "onEdit"
  | "onSaveEdit"
  | "onCancelEdit"
  | "editLabel"
  | "footer"
>;

/** The Thread's props; `label` defaults to "Conversation". */
export type ChatViewThread = Partial<Pick<ThreadProps, "label">> &
  Pick<ThreadProps, "autoFollow" | "initialFollowing" | "onFollowingChange" | "jumpLabel" | "live" | "onScroll" | "contentClass" | "ref">;

/**
 * The composer's props sit on ChatView itself, each its own prop, so a keystroke changes `value`
 * alone: one `composer={{ … }}` object would be rebuilt on every keystroke, and with it every element
 * inside it, such as a notice that is an alert.
 */
export interface ChatViewProps<T, Id extends string | number = string | number> extends Omit<ComposerProps, "class" | "id"> {
  /** The conversation's items, in order; the app keeps them. */
  items: readonly T[];
  /** The item's identity. An item whose key stays keeps its element when the app hands a new array or a new copy of it. */
  itemKey(item: T): string | number;
  /** Draws an item. `item` is an accessor: read item() in JSX, so a new copy under the same key updates the element in place. */
  renderItem(item: Accessor<T>, context: ChatItemContext): JSX.Element;
  /** Whether an item is still being written, such as the agent's last message while it works. */
  streaming?(item: T): boolean;
  /** In the conversation while there are no items. */
  empty?: JSX.Element;
  status?: ChatViewStatus;
  queue?: ChatViewQueue<Id>;
  thread?: ChatViewThread;
  class?: string;
  id?: string;
}

/**
 * A whole chat: the conversation of the app's items, a working line with an optional button to what
 * waits for the user, the queue, and the composer. It holds no messages: the app passes its items and
 * handlers, and the handlers it passes turn features on, as onSteer and onQueue do for the composer.
 * `class` and `id` go to the root; the composer's props pass through to the Composer.
 */
export function ChatView<T, Id extends string | number = string | number>(props: ChatViewProps<T, Id>) {
  const composer = omit(props, "items", "itemKey", "renderItem", "streaming", "empty", "status", "queue", "thread", "class", "id");
  const queue = () => (props.queue && props.queue.items.length > 0 ? props.queue : undefined);
  const docked = () => !!props.status?.label || !!props.status?.attention || !!queue();
  return (
    <div id={props.id} class={["sc-chat-view", props.class]}>
      <Thread
        label={props.thread?.label ?? "Conversation"}
        autoFollow={props.thread?.autoFollow}
        initialFollowing={props.thread?.initialFollowing}
        onFollowingChange={props.thread?.onFollowingChange}
        jumpLabel={props.thread?.jumpLabel}
        live={props.thread?.live}
        onScroll={props.thread?.onScroll}
        contentClass={props.thread?.contentClass}
        ref={(handle) => untrack(() => props.thread?.ref)?.(handle)}
      >
        {/* By key, so a refresh that hands new copies keeps each item's element, its focus, and its open folds. */}
        <For each={props.items} keyed={(item) => untrack(() => props.itemKey)(item)} fallback={props.empty}>
          {(item) =>
            untrack(() => props.renderItem)(item, {
              get streaming() {
                return props.streaming?.(item()) ?? false;
              },
            })
          }
        </For>
      </Thread>
      <Show when={docked()}>
        <div class="sc-chat-dock">
          <Show when={props.status?.label || props.status?.attention}>
            <div class="sc-chat-status">
              <Show when={props.status?.label}>
                {(label) => (
                  <StatusLine label={label()} since={props.status?.since} slowAfter={props.status?.slowAfter} slowText={props.status?.slowText} elapsed={props.status?.elapsed} />
                )}
              </Show>
              <Show when={props.status?.attention}>
                {(attention) => (
                  <button type="button" class="sc-button sc-chat-attention" onClick={() => attention().onJump()}>
                    {attention().text}
                  </button>
                )}
              </Show>
            </div>
          </Show>
          <Show when={queue()}>
            {(shown) => (
              <Queue
                items={shown().items}
                label={shown().label}
                heading={shown().heading}
                paused={shown().paused}
                pausedText={shown().pausedText}
                pausedPrefix={shown().pausedPrefix}
                onResume={shown().onResume}
                onClear={shown().onClear}
                onSendNow={shown().onSendNow}
                sendNowDisabled={shown().sendNowDisabled}
                onRemove={shown().onRemove}
                editing={shown().editing}
                onEdit={shown().onEdit}
                onSaveEdit={shown().onSaveEdit}
                onCancelEdit={shown().onCancelEdit}
                editLabel={shown().editLabel}
                footer={shown().footer}
              />
            )}
          </Show>
        </div>
      </Show>
      <Composer {...composer} />
    </div>
  );
}
