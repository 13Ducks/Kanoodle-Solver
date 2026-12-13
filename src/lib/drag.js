// Capture on the stable piece button, never on a row that rotation can remove.
// elementFromPoint still identifies the real drop target while capture is active.
export function attachDrag(root, { start, move, action, drop, end }) {
  const doc = root.ownerDocument;
  const win = doc.defaultView;
  const listeners = new AbortController();
  const { signal } = listeners;
  let pointer = null;
  let suppressClick = false;

  function cancel() {
    const active = pointer;
    pointer = null;
    if (!active) return;
    if (active.source.hasPointerCapture(active.id)) {
      active.source.releasePointerCapture(active.id);
    }
    if (active.started) end();
  }

  function down(event) {
    if (!event.isPrimary || event.button !== 0) return;
    // A new primary press also recovers from an interrupted OS gesture.
    cancel();
    suppressClick = false;
    const source = event.target.closest("[data-piece]");
    if (!source?.dataset.piece || source.disabled) return;
    source.setPointerCapture(event.pointerId);
    pointer = {
      id: event.pointerId,
      source,
      x: event.clientX,
      y: event.clientY,
      started: false,
      action: null,
    };
  }

  function cellAt(target) {
    const cell = target?.closest("[data-row]");
    return cell ? { row: Number(cell.dataset.row), col: Number(cell.dataset.col) } : null;
  }

  function update(event) {
    if (pointer?.id !== event.pointerId) return;
    const { clientX: x, clientY: y } = event;
    if (!pointer.started) {
      if (Math.hypot(x - pointer.x, y - pointer.y) < 6) return;
      pointer.started = true;
      suppressClick = true;
      start(pointer.source.dataset.piece);
    }
    const target = doc.elementFromPoint(x, y);
    const next = target?.closest("[data-action]")?.dataset.action;
    if (next && next !== pointer.action) action(next);
    pointer.action = next;
    move(x, y, cellAt(target));
  }

  function finish(event) {
    if (pointer?.id !== event.pointerId) return;
    try {
      if (pointer.started && event.type === "pointerup") {
        drop(cellAt(doc.elementFromPoint(event.clientX, event.clientY)));
      }
    } finally {
      cancel();
    }
  }

  root.addEventListener("pointerdown", down, { signal });
  root.addEventListener("pointermove", update, { signal });
  for (const type of ["pointerup", "pointercancel", "lostpointercapture"]) {
    root.addEventListener(type, finish, { signal });
  }
  root.addEventListener(
    "click",
    (event) => {
      // Pointer capture can produce a click on the source even after a long drag.
      if (!suppressClick || event.detail === 0) return;
      suppressClick = false;
      event.preventDefault();
      event.stopPropagation();
    },
    { capture: true, signal },
  );
  win.addEventListener("blur", cancel, { signal });
  win.addEventListener("pagehide", cancel, { signal });
  doc.addEventListener("visibilitychange", cancel, { signal });

  return {
    cancel,
    destroy() {
      listeners.abort();
      cancel();
    },
  };
}
