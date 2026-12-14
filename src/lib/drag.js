// The button also covers gaps in the shape. Anchor to the nearest filled cell.
export function trayAnchor(source, shape, x, y) {
  const rect = source.querySelector(".piece-cell").getBoundingClientRect();
  let best = Infinity;
  let anchor;
  shape.forEach((line, row) => {
    line.forEach((filled, col) => {
      if (!filled) return;
      const distance = Math.hypot(
        x - rect.left - (col + 0.5) * rect.width,
        y - rect.top - (row + 0.5) * rect.height,
      );
      if (distance < best) {
        best = distance;
        anchor = { row, col };
      }
    });
  });
  return anchor;
}

// Capture on the stable piece button, never on a row that rotation can remove.
// elementFromPoint still identifies the real drop target while capture is active.
export function attachDrag(root, { start, move, action, drop, end }) {
  const doc = root.ownerDocument;
  const win = doc.defaultView;
  const listeners = new AbortController();
  const { signal } = listeners;
  let pointer = null;
  let frame = null;
  let suppressClick = false;

  function cancel() {
    const active = pointer;
    pointer = null;
    if (!active) return;
    if (frame !== null) {
      win.cancelAnimationFrame(frame);
      frame = null;
    }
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

  function paint() {
    frame = null;
    move(pointer.x, pointer.y, cellAt(pointer.target));
  }

  function update(event) {
    if (pointer?.id !== event.pointerId) return;
    const { clientX: x, clientY: y } = event;
    if (!pointer.started) {
      if (Math.hypot(x - pointer.x, y - pointer.y) < 6) return;
      pointer.started = true;
      suppressClick = true;
      start(pointer.source, cellAt(pointer.source), pointer.x, pointer.y);
    }
    // Keep short passes over Rotate/Flip, even if the pointer leaves before paint.
    pointer.x = x;
    pointer.y = y;
    pointer.target = doc.elementFromPoint(x, y);
    const next = pointer.target?.closest("[data-action]")?.dataset.action;
    if (next && next !== pointer.action) action(next);
    pointer.action = next;
    if (frame === null) frame = win.requestAnimationFrame(paint);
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
