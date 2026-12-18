/* Conversation anchors for MindStudio Insight and MS Agent. */
(() => {
  'use strict';

  function previewText(text) {
    const excerpt = text.replace(/\s+/g, ' ').trim();
    return excerpt.length > 240 ? excerpt.slice(0, 240) + '…' : excerpt;
  }

  function mountTurnNavigation(
    container,
    scroller,
    { getMessage, getPreview, keyScope = container, onJump },
  ) {
    scroller.classList.add('chat-turn-scroll');
    const nav = document.createElement('nav');
    nav.className = 'chat-turn-nav';
    nav.setAttribute('aria-label', '会话内对话导航');
    nav.hidden = true;
    nav.innerHTML =
      '<div class="chat-turn-markers"></div><div class="chat-turn-preview" role="tooltip" hidden><strong></strong><p></p></div>';
    container.prepend(nav);
    const [markers, preview] = nav.children;
    preview.id = scroller.id + 'TurnPreview';
    let session,
      turns = [],
      previewButton;
    let jumpFrame;

    function dismissPreview() {
      previewButton?.removeAttribute('aria-describedby');
      previewButton?.removeAttribute('data-previewing');
      previewButton = null;
      preview.hidden = true;
    }
    function positionPreview() {
      if (!previewButton || !container.clientHeight) return;
      const rail = markers.getBoundingClientRect();
      const marker = previewButton.getBoundingClientRect();
      if (marker.bottom <= rail.top || marker.top >= rail.bottom) {
        dismissPreview();
        return;
      }
      const middle = marker.top + marker.height / 2 - container.getBoundingClientRect().top;
      const top = Math.max(
        4,
        Math.min(middle - preview.offsetHeight / 2, container.clientHeight - preview.offsetHeight - 4),
      );
      preview.style.insetBlockStart = top + 'px';
    }
    function showPreview(button) {
      if (!button) return;
      dismissPreview();
      const index = Number(button.dataset.turn);
      const turn = turns[index];
      preview.firstElementChild.textContent = turn.question;
      const reply = preview.lastElementChild;
      reply.textContent = getPreview(turn);
      reply.hidden = !reply.textContent;
      previewButton = button;
      button.dataset.previewing = '';
      button.setAttribute('aria-describedby', preview.id);
      preview.hidden = false;
      positionPreview();
    }
    function revealMarker(button) {
      const rail = markers.getBoundingClientRect();
      const rect = button.getBoundingClientRect();
      if (rect.top < rail.top) markers.scrollTop += rect.top - rail.top;
      else if (rect.bottom > rail.bottom) markers.scrollTop += rect.bottom - rail.bottom;
    }
    function messageTop(message) {
      // A pinned question's visual position can differ from its position in the transcript.
      if (message.matches('.is-pinned') && message.previousElementSibling) {
        const gap = parseFloat(getComputedStyle(scroller).rowGap) || 0;
        return message.previousElementSibling.getBoundingClientRect().bottom + gap;
      }
      return message.getBoundingClientRect().top;
    }
    const markerFor = (target) => {
      const button = target.closest('button[data-turn]');
      return markers.contains(button) ? button : null;
    };
    nav.addEventListener('pointermove', (event) => {
      const button = markerFor(event.target);
      if (event.pointerType !== 'touch' && button && button !== previewButton) showPreview(button);
    });
    nav.addEventListener('pointerleave', () => {
      const focused = markerFor(document.activeElement);
      if (focused?.matches(':focus-visible')) showPreview(focused);
      else dismissPreview();
    });
    nav.addEventListener('focusin', (event) => {
      const button = markerFor(event.target);
      if (button?.matches(':focus-visible')) {
        revealMarker(button);
        showPreview(button);
      }
    });
    nav.addEventListener('focusout', () => {
      if (!nav.matches(':hover')) dismissPreview();
    });
    keyScope.addEventListener('keydown', (event) => {
      if (event.key !== 'Escape' || preview.hidden || !container.clientHeight) return;
      event.stopPropagation();
      dismissPreview();
    });
    nav.addEventListener('click', (event) => {
      const button = markerFor(event.target);
      if (!button) return;
      const index = Number(button.dataset.turn);
      const message = getMessage(turns[index].index);
      if (!message) return;
      const jump = () => {
        if (!scroller.contains(message)) return;
        const top = scroller.scrollTop + messageTop(message) - scroller.getBoundingClientRect().top - 8;
        scroller.scrollTo({ top, behavior: 'instant' });
      };
      onJump?.();
      jump();
      // A canceled smooth scroll can still commit its last compositor frame.
      cancelAnimationFrame(jumpFrame);
      jumpFrame = requestAnimationFrame(() => {
        jumpFrame = requestAnimationFrame(jump);
      });
    });
    markers.addEventListener('scroll', positionPreview, { passive: true });
    new ResizeObserver(() => {
      if (!container.clientHeight) {
        dismissPreview();
        return;
      }
      positionPreview();
    }).observe(container);

    return (id, nextTurns) => {
      const changedSession = session !== id;
      const changedMarkers =
        changedSession ||
        nextTurns.length !== turns.length ||
        nextTurns.some(
          ({ index, question }, i) => index !== turns[i].index || question !== turns[i].question,
        );
      session = id;
      turns = nextTurns;
      nav.hidden = turns.length < 2;
      if (changedMarkers) {
        dismissPreview();
        markers.replaceChildren(
          ...(nav.hidden
            ? []
            : turns.map(({ question }, i) => {
                const button = document.createElement('button');
                button.type = 'button';
                button.dataset.turn = i;
                button.setAttribute('aria-label', `第 ${i + 1} 轮，${question}`);
                return button;
              })),
        );
        if (changedSession) markers.scrollTop = 0;
      } else if (previewButton) {
        showPreview(previewButton);
      }
    };
  }
  window.MSI_CHAT_TURNS = Object.freeze({ mountTurnNavigation, previewText });
})();
