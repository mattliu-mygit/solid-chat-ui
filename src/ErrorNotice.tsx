import { omit, Show } from "solid-js";
import type { JSX } from "@solidjs/web";

export interface ErrorNoticeProps extends Omit<JSX.HTMLAttributes<HTMLDivElement>, "children" | "title"> {
  /** The bold first words, such as "Failed:" or "Interrupted:". */
  title?: JSX.Element;
  /** Why, in words. */
  children?: JSX.Element;
  /** With onRetry, a Retry button follows the words. */
  onRetry?(): void;
  /** Default "Retry". */
  retryLabel?: JSX.Element;
  retryDisabled?: boolean;
}

/** A failure in the danger color with its reason, and Retry after it. The words are an alert; the button is outside it. */
export function ErrorNotice(props: ErrorNoticeProps) {
  const rest = omit(props, "title", "children", "onRetry", "retryLabel", "retryDisabled", "class");
  return (
    <div {...rest} class={["sc-error", props.class]}>
      <p class="sc-error-text" role="alert">
        <Show when={props.title}>
          <strong class="sc-danger">{props.title}</strong>
          <Show when={props.children}> </Show>
        </Show>
        {props.children}
      </p>
      <Show when={props.onRetry}>
        <div class="sc-actions">
          <button type="button" class="sc-button" disabled={props.retryDisabled} onClick={() => props.onRetry?.()}>
            {props.retryLabel ?? "Retry"}
          </button>
        </div>
      </Show>
    </div>
  );
}
