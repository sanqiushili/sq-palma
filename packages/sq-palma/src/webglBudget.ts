/**
 * Global WebGL Context Budget Manager (LRU Pool).
 *
 * Rive GPU Canvas (`enableGPUCanvas: true`) requires `useOffscreenRenderer: false`,
 * meaning each live mounted `<PalmaHand />` holds one dedicated WebGL2 context.
 * Browsers typically cap active WebGL contexts at 8–16 per tab.
 *
 * This scheduler enforces a configurable concurrent ceiling (default: 4) and
 * gracefully freezes the oldest idle instance to a crisp static PNG snapshot
 * before releasing its WebGL context — preventing context loss in long AI chats.
 */

export interface BudgetParticipant {
  id: string;
  isActiveState: () => boolean;
  freezeToSnapshot: () => void;
  lastTouched: number;
}

class WebGLContextBudgetManager {
  private maxConcurrent = 4;
  private active = new Map<string, BudgetParticipant>();

  setLimit(limit: number): void {
    this.maxConcurrent = Math.max(1, Math.min(12, Math.floor(limit)));
    this.enforceBudget();
  }

  getActiveCount(): number {
    return this.active.size;
  }

  getLimit(): number {
    return this.maxConcurrent;
  }

  acquire(participant: BudgetParticipant): void {
    participant.lastTouched = performance.now();
    this.active.set(participant.id, participant);
    this.enforceBudget(participant.id);
  }

  touch(id: string): void {
    const p = this.active.get(id);
    if (p) {
      p.lastTouched = performance.now();
    }
  }

  release(id: string): void {
    this.active.delete(id);
  }

  private enforceBudget(protectedId?: string): void {
    while (this.active.size > this.maxConcurrent) {
      // Prefer evicting the oldest IDLE participant first; otherwise oldest overall
      let candidate: BudgetParticipant | null = null;
      for (const p of this.active.values()) {
        if (p.id === protectedId) continue;
        if (!candidate) {
          candidate = p;
          continue;
        }
        const pActive = p.isActiveState();
        const cActive = candidate.isActiveState();
        if (!pActive && cActive) {
          candidate = p;
        } else if (pActive === cActive && p.lastTouched < candidate.lastTouched) {
          candidate = p;
        }
      }
      if (!candidate) break;
      this.active.delete(candidate.id);
      candidate.freezeToSnapshot();
    }
  }
}

export const webglBudget = new WebGLContextBudgetManager();
