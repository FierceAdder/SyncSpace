import { useLayoutEffect } from 'react';

const EXIT_MS = { overlay: 160, sheet: 200, menu: 120 };

// Plays an exit animation for a node React has just removed. The detached node
// goes back into its parent, inert, until the [data-exit] CSS animation ends,
// so it keeps showing its last content without components tracking a closing state.
export default function useExit(ref, isOpen, kind = 'overlay') {
  useLayoutEffect(() => {
    const node = ref.current;
    if (!isOpen || !node) return;
    const parent = node.parentNode;

    return () => {
      // Still attached: StrictMode's double effect, or the whole page is unmounting
      if (node.isConnected || !parent.isConnected) return;
      const scrolled = [node, ...node.querySelectorAll('*')].filter(el => el.scrollTop);
      const positions = scrolled.map(el => el.scrollTop);
      node.dataset.exit = kind;
      node.inert = true;
      parent.append(node);
      scrolled.forEach((el, i) => { el.scrollTop = positions[i]; });
      setTimeout(() => node.remove(), EXIT_MS[kind]);
    };
  }, [ref, isOpen, kind]);
}
