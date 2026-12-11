// A join code pasted anywhere on the tour's server screens (web/TourWhere.tsx): the code it carries, or null.
// The handler then always takes the paste over (preventDefault), also in the join field itself: the browser's own paste
// would put the code in a second time after the field took it from us (a doubled code, "no valid key").

const JOIN_RE = /taskdesk:\/\/join\?\S+/i;

/** The join code in a paste on the part `part` of the server screens, or null (none, or the install is being watched). */
export function pastedJoin(text: string | null | undefined, part: string): string | null {
  if (part === 'watch') return null;
  const m = JOIN_RE.exec(text ?? '');
  return m ? m[0] : null;
}
