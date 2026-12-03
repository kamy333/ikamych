(() => {
  'use strict';

  function createExit(root, reduce) {
    const zone = document.createElement('div');
    zone.id = 'expanded-close-zone';
    zone.className = 'expanded-close-zone';
    zone.hidden = true;

    const close = document.createElement('button');
    close.type = 'button';
    close.className = 'expanded-close';
    close.setAttribute('aria-label', 'Quitter le mode agrandi');
    close.textContent = '×';
    close.addEventListener('click', reduce);
    zone.append(close);
    root.append(zone);

    function reveal(event) {
      if (zone.hidden) return;
      const rect = zone.getBoundingClientRect();
      const x = event.clientX - rect.left;
      const y = event.clientY - rect.top;
      if (x < 0 || x > rect.width || y < 0 || y > rect.height) {
        zone.removeAttribute('data-revealed');
        return;
      }

      // Follow the pointer along the top edge and hold still as it moves toward the button.
      const buttonTop = close.getBoundingClientRect().top - rect.top;
      const moveToPointer = !close.contains(event.target) && (event.type === 'pointerdown' || y < buttonTop - 3);
      if (!zone.hasAttribute('data-revealed') || moveToPointer) {
        const radius = close.offsetWidth / 2;
        const position = Math.max(radius, Math.min(rect.width - radius, x));
        zone.style.setProperty('--expanded-close-x', `${position}px`);
      }
      zone.setAttribute('data-revealed', '');
    }

    document.addEventListener('pointermove', event => {
      if (event.pointerType !== 'touch') reveal(event);
    }, { passive: true });
    document.addEventListener('pointerdown', reveal, { passive: true });
    document.documentElement.addEventListener('pointerleave', event => {
      if (event.pointerType !== 'touch') zone.removeAttribute('data-revealed');
    });

    return expanded => {
      zone.hidden = !expanded;
      zone.removeAttribute('data-revealed');
    };
  }

  window.createGameFullscreenExit = createExit;

  function setupFullscreen() {
    const toggle = document.querySelector('[data-fullscreen-toggle]');
    if (!toggle) return;

    const root = document.documentElement;
    const body = document.body;
    const setExit = createExit(body, reduce);
    let expanded = false;
    let nativeFullscreen = false;
    toggle.hidden = false;

    function setExpanded(next) {
      expanded = next;
      body.toggleAttribute('data-standalone-expanded', next);
      toggle.textContent = next ? 'Réduire' : 'Agrandir';
      window.setGameIcon?.(toggle, next ? 'reduce' : 'expand', toggle.textContent);
      setExit(next);
      toggle.focus({ preventScroll: true });
    }

    function exitNativeFullscreen() {
      if (document.fullscreenElement === root) document.exitFullscreen().catch(() => {});
    }

    function reduce() {
      setExpanded(false);
      exitNativeFullscreen();
    }

    toggle.addEventListener('click', async () => {
      if (expanded) {
        reduce();
        return;
      }
      setExpanded(true);
      if (!root.requestFullscreen || document.fullscreenElement) return;
      try {
        await root.requestFullscreen();
      } catch {
        // Keep the enlarged view in the browser window when fullscreen is unavailable.
      }
    });

    document.addEventListener('fullscreenchange', () => {
      if (document.fullscreenElement === root) {
        if (expanded) nativeFullscreen = true;
        else exitNativeFullscreen();
      } else if (nativeFullscreen) {
        nativeFullscreen = false;
        setExpanded(false);
      }
    });

    document.addEventListener('keydown', event => {
      if (expanded && event.key === 'Escape' && !event.altKey && !event.ctrlKey && !event.metaKey) {
        event.preventDefault();
        reduce();
      }
    });
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', setupFullscreen, { once: true });
  } else {
    setupFullscreen();
  }
})();
