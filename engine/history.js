/**
 * Undo / Redo Command Snapshot Manager per Project
 * Stores lightweight JSON snapshots of circuit geometry & properties (components, wires, boardPlacement, boardPos).
 */
(function () {
  const MAX_STACK = 60;

  class HistoryManager {
    constructor() {
      this.stacks = new Map();
    }

    _getStack(projectId) {
      if (!this.stacks.has(projectId)) {
        this.stacks.set(projectId, { undo: [], redo: [] });
      }
      return this.stacks.get(projectId);
    }

    snapshotProject(proj) {
      return JSON.stringify({
        components: proj.components || [],
        wires: proj.wires || [],
        boardPlacement: proj.boardPlacement || null,
        boardPos: proj.boardPos || { x: 80, y: 60 }
      });
    }

    restoreSnapshot(proj, snapStr) {
      const data = JSON.parse(snapStr);
      proj.components = data.components || [];
      proj.wires = data.wires || [];
      proj.boardPlacement = data.boardPlacement || null;
      proj.boardPos = data.boardPos || { x: 80, y: 60 };
    }

    pushBeforeMutation(proj, prevSnapshotStr = null) {
      if (!proj) return;
      const st = this._getStack(proj.id);
      const snap = prevSnapshotStr || this.snapshotProject(proj);
      if (st.undo.length > 0 && st.undo[st.undo.length - 1] === snap) return;
      st.undo.push(snap);
      if (st.undo.length > MAX_STACK) st.undo.shift();
      st.redo = [];
    }

    canUndo(projectId) {
      const st = this.stacks.get(projectId);
      return Boolean(st && st.undo.length > 0);
    }

    canRedo(projectId) {
      const st = this.stacks.get(projectId);
      return Boolean(st && st.redo.length > 0);
    }

    undo(proj) {
      if (!proj) return false;
      const st = this._getStack(proj.id);
      if (st.undo.length === 0) return false;
      st.redo.push(this.snapshotProject(proj));
      const prev = st.undo.pop();
      this.restoreSnapshot(proj, prev);
      return true;
    }

    redo(proj) {
      if (!proj) return false;
      const st = this._getStack(proj.id);
      if (st.redo.length === 0) return false;
      st.undo.push(this.snapshotProject(proj));
      const next = st.redo.pop();
      this.restoreSnapshot(proj, next);
      return true;
    }
  }

  window.circuitHistory = new HistoryManager();
})();
