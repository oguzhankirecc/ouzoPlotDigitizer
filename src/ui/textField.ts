/** True when keyboard input to `el` is meant as text (so shortcuts must not fire). */
export function isTextField(el: EventTarget | null): boolean {
  if (!(el instanceof HTMLElement)) return false;
  if (el.isContentEditable) return true;
  if (el instanceof HTMLTextAreaElement) return true;
  if (el instanceof HTMLInputElement) {
    return !['button', 'checkbox', 'radio', 'range', 'color', 'file', 'submit', 'reset', 'image'].includes(el.type);
  }
  return false;
}

/** True when Space/Enter on `el` activates it (button, link, select, checkbox…), so shortcuts must not swallow the key. */
export function isControl(el: EventTarget | null): boolean {
  return el instanceof Element && el.closest('button, a[href], select, summary, [role=button], input') !== null;
}
