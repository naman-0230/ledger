// Central animation config — tweak here if anything feels too fast/slow
export const ANIM = {
  fast: 0.14,
  base: 0.22,
  slow: 0.35,
  pageTransition: 0.16,
} as const;

// Milestone thresholds for streak celebration
export const STREAK_MILESTONES = [7, 14, 30, 60, 100, 200, 365];

// Fire lightweight confetti (canvas-free, DOM-based, ~30 particles)
export function fireConfetti(originEl: HTMLElement | null): void {
  if (typeof window === "undefined") return;

  const origin = originEl?.getBoundingClientRect();
  const startX = origin ? origin.left + origin.width / 2 : window.innerWidth / 2;
  const startY = origin ? origin.top + origin.height / 2 : window.innerHeight / 2;

  const colors = ["#d6ff34", "#ff6b9d", "#7fffd4", "#ffd166", "#c77dff", "#a6ff65"];
  const container = document.createElement("div");
  container.className = "confetti-container";
  container.style.position = "fixed";
  container.style.left = "0";
  container.style.top = "0";
  container.style.pointerEvents = "none";
  container.style.zIndex = "999";
  document.body.appendChild(container);

  const count = 40;
  for (let i = 0; i < count; i++) {
    const piece = document.createElement("i");
    piece.className = "confetti-piece";
    const color = colors[Math.floor(Math.random() * colors.length)];
    const angle = (Math.PI * 2 * i) / count + (Math.random() - 0.5) * 0.5;
    const velocity = 180 + Math.random() * 200;
    const tx = Math.cos(angle) * velocity;
    const ty = Math.sin(angle) * velocity - 100; // bias upward
    const rotation = (Math.random() - 0.5) * 720;
    const duration = 900 + Math.random() * 600;

    piece.style.position = "fixed";
    piece.style.left = `${startX}px`;
    piece.style.top = `${startY}px`;
    piece.style.width = "8px";
    piece.style.height = "12px";
    piece.style.background = color;
    piece.style.borderRadius = "2px";
    piece.style.opacity = "1";
    piece.style.transform = "translate(-50%, -50%)";
    piece.style.transition = `transform ${duration}ms cubic-bezier(.2,.7,.4,1), opacity ${duration}ms ease-out`;

    container.appendChild(piece);

    // Trigger animation on next frame
    requestAnimationFrame(() => {
      piece.style.transform = `translate(${tx - startX}px, ${ty - startY + 300}px) rotate(${rotation}deg)`;
      piece.style.opacity = "0";
    });

    window.setTimeout(() => piece.remove(), duration + 100);
  }

  window.setTimeout(() => container.remove(), 1800);
}

// Check if a streak count just crossed a milestone
export function crossedMilestone(oldStreak: number, newStreak: number): number | null {
  for (const milestone of STREAK_MILESTONES) {
    if (oldStreak < milestone && newStreak >= milestone) return milestone;
  }
  return null;
}