import { useEffect } from 'react';

const REVEAL_SELECTOR = '[data-reveal], .reveal-on-scroll';
const CRAWLER_UA_REGEX =
  /Googlebot|InspectionTool|Storebot-Google|GoogleOther|Bingbot|Slurp|DuckDuckBot|Baiduspider|YandexBot|facebookexternalhit|Twitterbot|LinkedInBot/i;

/**
 * Lightweight, zero-dependency Intersection Observer reveal manager.
 * - Gently fades in and moves elements upward by 14px when entering the viewport.
 * - Animates once per element and immediately unobserves to keep scrolling 60fps.
 * - Respects prefers-reduced-motion and search engine crawlers (Googlebot/WRS) so
 *   all page content is 100% visible in Google Search Console rendered HTML.
 */
export function useScrollReveal(activeKey?: string) {
  useEffect(() => {
    if (typeof window === 'undefined' || typeof document === 'undefined') return;

    const prefersReducedMotion = window.matchMedia?.(
      '(prefers-reduced-motion: reduce)'
    ).matches;
    const isCrawler = CRAWLER_UA_REGEX.test(window.navigator?.userAgent || '');

    if (prefersReducedMotion || isCrawler || typeof IntersectionObserver === 'undefined') {
      document.documentElement.classList.remove('sr-ready');
      document.querySelectorAll<HTMLElement>(REVEAL_SELECTOR).forEach((el) => {
        el.classList.add('is-revealed');
      });
      return;
    }

    document.documentElement.classList.add('sr-ready');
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
        rootMargin: '0px 0px -24px 0px',
        threshold: 0.05,
      }
    );

    const registerElements = (root: ParentNode = document) => {
      const elements = root.querySelectorAll<HTMLElement>(REVEAL_SELECTOR);
      const vh = window.innerHeight || document.documentElement.clientHeight || 800;

      elements.forEach((el) => {
        if (el.classList.contains('is-revealed') || observedElements.has(el)) {
          return;
        }
        // Reveal elements already within the initial visible viewport immediately
        const rect = el.getBoundingClientRect();
        if (rect.top < vh * 0.92 && rect.bottom > 0) {
          requestAnimationFrame(() => {
            el.classList.add('is-revealed');
          });
          observedElements.add(el);
          return;
        }
        observedElements.add(el);
        io.observe(el);
      });
    };

    registerElements(document);

    // Observe dynamically mounted elements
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
