// Chispas de emojis que salen de un punto (al completar las notas o publicar).
// Van en document.body, así sobreviven a la ventana que se cierra. Sin movimiento
// reducido; con «reducir movimiento» no se pinta nada (también lo oculta el CSS).

const DEFAULT_EMOJIS = ['✨', '⭐', '😋', '🎉'];

export function burstFrom(el: Element | null | undefined, emojis: string[] = DEFAULT_EMOJIS, count = 10): void {
    if (!el || typeof window === 'undefined') return;
    if (window.matchMedia?.('(prefers-reduced-motion: reduce)').matches) return;
    const rect = el.getBoundingClientRect();
    const x = rect.left + rect.width / 2;
    const y = rect.top + rect.height / 2;
    for (let i = 0; i < count; i++) {
        const span = document.createElement('span');
        span.className = 'lt-burst';
        span.setAttribute('aria-hidden', 'true');
        span.textContent = emojis[i % emojis.length];
        const angle = (Math.PI * 2 * i) / count + Math.random() * 0.6;
        const dist = 60 + Math.random() * 50;
        span.style.left = `${x}px`;
        span.style.top = `${y}px`;
        span.style.setProperty('--dx', `${Math.cos(angle) * dist}px`);
        span.style.setProperty('--dy', `${Math.sin(angle) * dist - 20}px`);
        span.style.setProperty('--rot', `${Math.round(Math.random() * 120 - 60)}deg`);
        document.body.appendChild(span);
        window.setTimeout(() => span.remove(), 1100);
    }
}
