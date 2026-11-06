import { useEffect } from 'react';

const REVEAL_SELECTOR = '[data-reveal], .reveal-on-scroll';

/**
 * Lightweight, zero-dependency Intersection Observer reveal manager.
 * - Gently fades in and moves elements upward by 14px when entering the viewport.
 * - Animates once per element and immediately unobserves to keep scrolling 60fps.
 * - Respects prefers-reduced-motion.
 */
export function useScrollReveal(activeKey?: string) {
  useEffect(() => {
    if (typeof window === 'undefined' || typeof document === 'undefined') return;

    const prefersReducedMotion = window.matchMedia?.(
      '(prefers-reduced-motion: reduce)'
    ).matches;

    if (prefersReducedMotion || typeof IntersectionObserver === 'undefined') {
      document.querySelectorAll<HTMLElement>(REVEAL_SELECTOR).forEach((el) => {
        el.classList.add('is-revealed');
      });
      return;
    }

    const observedElements = new WeakSet<Element>();

    const io = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          if (entry.isIntersecting) {
            const target = entry.target as HTMLElement;
            target.classList.add('is-revealed');
            io.unobserve(target);
          }
        }
      },
      {
        root: null,
        rootMargin: '0px 0px -36px 0px',
        threshold: 0.08,
      }
    );

    const registerElements = (root: ParentNode = document) => {
      const elements = root.querySelectorAll<HTMLElement>(REVEAL_SELECTOR);
      elements.forEach((el) => {
        if (el.classList.contains('is-revealed') || observedElements.has(el)) {
          return;
        }
        // If already comfortably inside the viewport on initial check, reveal immediately or observe
        observedElements.add(el);
        io.observe(el);
      });
    };

    registerElements(document);

    // Observe dynamically mounted lazy chunks (e.g. Suspense sections, filtered tool cards)
    const mo = new MutationObserver((mutations) => {
      for (const mutation of mutations) {
        for (let i = 0; i < mutation.addedNodes.length; i++) {
          const node = mutation.addedNodes[i];
          if (node.nodeType === Node.ELEMENT_NODE) {
            const elem = node as HTMLElement;
            if (elem.matches?.(REVEAL_SELECTOR)) {
              if (!elem.classList.contains('is-revealed') && !observedElements.has(elem)) {
                observedElements.add(elem);
                io.observe(elem);
              }
            }
            registerElements(elem);
          }
        }
      }
    });

    mo.observe(document.body, {
      childList: true,
      subtree: true,
    });

    return () => {
      io.disconnect();
      mo.disconnect();
    };
  }, [activeKey]);
}
