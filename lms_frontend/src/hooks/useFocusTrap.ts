import { RefObject, useEffect, useRef } from 'react';

const FOCUSABLE_SELECTOR = [
  'a[href]',
  'area[href]',
  'button:not([disabled])',
  'input:not([disabled]):not([type="hidden"])',
  'select:not([disabled])',
  'textarea:not([disabled])',
  'iframe',
  'object',
  'embed',
  '[contenteditable="true"]',
  '[tabindex]:not([tabindex="-1"])',
].join(', ');

const dialogStack: HTMLElement[] = [];
let previousBodyOverflow = '';

export function isTopDialog(container: HTMLElement | null): boolean {
  return Boolean(container && dialogStack.at(-1) === container);
}

function getFocusableElements(container: HTMLElement): HTMLElement[] {
  return Array.from(container.querySelectorAll<HTMLElement>(FOCUSABLE_SELECTOR)).filter((el) => {
    if (el.hasAttribute('disabled') || el.getAttribute('aria-hidden') === 'true') {
      return false;
    }
    if (el.closest('[inert], [hidden]')) {
      return false;
    }
    const style = window.getComputedStyle(el);
    if (style.visibility === 'hidden' || style.display === 'none' || el.getClientRects().length === 0) {
      return false;
    }
    return true;
  });
}

export function useFocusTrap<T extends HTMLElement = HTMLDivElement>(
  active: boolean
): RefObject<T | null> {
  const containerRef = useRef<T | null>(null);

  useEffect(() => {
    if (!active) return;

    const container = containerRef.current;
    if (!container) return;

    if (dialogStack.length === 0) {
      previousBodyOverflow = document.body.style.overflow;
      document.body.style.overflow = 'hidden';
    }
    dialogStack.push(container);

    const previouslyFocused =
      document.activeElement instanceof HTMLElement ? document.activeElement : null;

    const hadTabIndex = container.hasAttribute('tabindex');
    if (!hadTabIndex) {
      container.setAttribute('tabindex', '-1');
    }

    const initialFocusables = getFocusableElements(container);
    const autoFocusEl = initialFocusables.find((el) => el.hasAttribute('data-dialog-autofocus') || el.hasAttribute('autofocus'));
    const initialTarget = autoFocusEl ?? initialFocusables[0] ?? container;

    if (!container.contains(document.activeElement)) {
      initialTarget.focus({ preventScroll: true });
    }

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key !== 'Tab' || dialogStack.at(-1) !== container) return;

      const focusables = getFocusableElements(container);
      if (focusables.length === 0) {
        event.preventDefault();
        container.focus({ preventScroll: true });
        return;
      }

      const first = focusables[0];
      const last = focusables[focusables.length - 1];
      const current = document.activeElement;

      if (event.shiftKey) {
        if (current === first || current === container || !container.contains(current)) {
          event.preventDefault();
          last.focus();
        }
      } else if (current === last || !container.contains(current)) {
        event.preventDefault();
        first.focus();
      }
    };

    document.addEventListener('keydown', handleKeyDown);

    return () => {
      document.removeEventListener('keydown', handleKeyDown);
      const wasTop = dialogStack.at(-1) === container;
      const index = dialogStack.indexOf(container);
      if (index >= 0) dialogStack.splice(index, 1);
      if (dialogStack.length === 0) document.body.style.overflow = previousBodyOverflow;
      if (!hadTabIndex) {
        container.removeAttribute('tabindex');
      }
      if (wasTop && previouslyFocused && previouslyFocused.isConnected) {
        previouslyFocused.focus({ preventScroll: true });
      }
    };
  }, [active]);

  return containerRef;
}
