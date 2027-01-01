import { Fragment, useId, useRef } from "react";
import { shortcutHelp } from "../shortcuts";

type Props = { isOn: boolean; onChange: (isOn: boolean) => void };

/** A button that opens a list of the keyboard shortcuts, and a way to turn them off. */
export function ShortcutHelp({ isOn, onChange }: Props) {
  const dialog = useRef<HTMLDialogElement>(null);
  const titleId = useId();
  return (
    <>
      <button
        type="button"
        className="quiet"
        aria-haspopup="dialog"
        onClick={() => dialog.current?.showModal()}
      >
        Keyboard
      </button>
      <dialog ref={dialog} className="shortcuts" aria-labelledby={titleId}>
        <h2 id={titleId}>Keyboard shortcuts</h2>
        <dl>
          {shortcutHelp.map(({ keys, action }) => (
            <div key={action}>
              <dt>
                {keys.map((key, index) => (
                  <Fragment key={key}>
                    {index > 0 && " "}
                    <kbd>{key}</kbd>
                  </Fragment>
                ))}
              </dt>
              <dd>{action}</dd>
            </div>
          ))}
        </dl>
        <p>A list, slider or button that you’re using keeps the keys it needs.</p>
        <label className="check">
          <input type="checkbox" checked={isOn} onChange={({ target }) => onChange(target.checked)} />
          Use these shortcuts
        </label>
        <form method="dialog">
          <button>Close</button>
        </form>
      </dialog>
    </>
  );
}
