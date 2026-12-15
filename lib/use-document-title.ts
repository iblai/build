import { useEffect } from "react";

/** A page's hold on the title: `apply` takes it, unless the route's own is away (`present`); `release` hands back the one it replaced. */
export function titleHold(doc: { title: string }, title: string, present: () => boolean = () => true) {
  let replaced = doc.title;
  return {
    apply() {
      if (!present() || doc.title === title) return;
      if (doc.title) replaced = doc.title;
      doc.title = title;
    },
    release() {
      if (doc.title === title) doc.title = replaced;
    },
  };
}

/** Keeps the browser's title at `title`, also after Next.js writes the route's own (PROJ-12); the route's returns after it. */
export function useDocumentTitle(title: string) {
  useEffect(() => {
    // Next.js swaps the route's `<title>` on a navigation: a write in between would add a second one.
    const hold = titleHold(document, title, () => !!document.head.querySelector("title"));
    hold.apply();
    const watch = new MutationObserver(hold.apply);
    watch.observe(document.head, { subtree: true, childList: true, characterData: true });
    return () => {
      watch.disconnect();
      hold.release();
    };
  }, [title]);
}
