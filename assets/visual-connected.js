
document.querySelectorAll('.connected-diagram').forEach(d => {
    const b = d.querySelector('button');
    if (!b) return;

    if (matchMedia('(prefers-reduced-motion: reduce)').matches) {
        b.hidden = true;
        return;
    }

    b.addEventListener('click', () => {
        const paused = d.classList.toggle('paused');
        b.textContent = paused ? b.dataset.play : b.dataset.pause;
        b.setAttribute('aria-pressed', String(paused));
    });
});
