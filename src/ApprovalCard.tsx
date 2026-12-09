import { createUniqueId, For, omit, Show, untrack } from "solid-js";
import { Dynamic, type JSX } from "@solidjs/web";

export interface ApprovalCardProps extends Omit<JSX.HTMLAttributes<HTMLElement>, "children" | "title"> {
  /** What the agent asks to do, such as "Run pnpm test". */
  title: JSX.Element;
  /** Who asks, such as "Codex". */
  source?: JSX.Element;
  /** How far the permission reaches, such as "Workspace". */
  scope?: JSX.Element;
  /** Facts as a term and a value, such as the requesting conversation. */
  details?: readonly { term: JSX.Element; value: JSX.Element }[];
  /** The title's heading level. Default 4. */
  headingLevel?: 2 | 3 | 4 | 5 | 6;
  /** The request itself: a command, file changes, questions. */
  children?: JSX.Element;
  /** The answers, such as Deny and Allow, each with its whole label. */
  actions?: JSX.Element;
  /** What happened to the response; focusable, so the app can move the focus to it after responding. */
  status?: JSX.Element;
  statusRef?(element: HTMLParagraphElement): void;
}

/** A permission prompt or question from an agent. Layout only: the app sends the response. */
export function ApprovalCard(props: ApprovalCardProps) {
  const rest = omit(props, "title", "source", "scope", "details", "headingLevel", "children", "actions", "status", "statusRef", "class");
  const headingId = createUniqueId();
  return (
    <article {...rest} class={["sc-approval", props.class]} aria-labelledby={headingId}>
      <header class="sc-approval-header">
        <Show when={props.source}>{(source) => <span class="sc-approval-quiet">{source()}</span>}</Show>
        <Dynamic component={`h${props.headingLevel ?? 4}`} id={headingId} class="sc-approval-title">
          {props.title}
        </Dynamic>
        <Show when={props.scope}>{(scope) => <span class="sc-approval-quiet">{scope()}</span>}</Show>
      </header>
      <Show when={props.details?.length}>
        <dl class="sc-approval-details">
          <For each={props.details}>
            {(detail) => (
              <div>
                <dt>{detail.term}</dt>
                <dd>{detail.value}</dd>
              </div>
            )}
          </For>
        </dl>
      </Show>
      {props.children}
      <Show when={props.actions}>{(actions) => <div class="sc-actions sc-approval-actions">{actions()}</div>}</Show>
      <Show when={props.status}>
        {(status) => (
          <p ref={(element: HTMLParagraphElement) => untrack(() => props.statusRef)?.(element)} class="sc-approval-status" role="status" tabindex={-1}>
            {status()}
          </p>
        )}
      </Show>
    </article>
  );
}
