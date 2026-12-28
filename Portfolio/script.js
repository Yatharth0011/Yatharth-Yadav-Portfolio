(() => {
  // Split the name into letters for the load animation
  let n = 0;
  document.querySelectorAll('[data-word]').forEach(word => {
    const letters = [...word.textContent];
    word.textContent = '';
    word.setAttribute('aria-hidden', 'true');
    letters.forEach(ch => {
      const el = document.createElement('i');
      el.textContent = ch;
      el.style.setProperty('--n', n++);
      word.append(el);
    });
  });

  // Shrinking pill navbar and active link
  const nav = document.querySelector('.nav');
  const links = [...nav.querySelectorAll('a:not(.brand)')];
  const onScroll = () => {
    nav.classList.toggle('small', scrollY > 36);
    const atEnd = innerHeight + scrollY >= document.documentElement.scrollHeight - 24;
    let current;
    links.forEach(a => {
      if (document.querySelector(a.hash).offsetTop <= scrollY + innerHeight * .36) current = a;
    });
    if (atEnd) current = links[links.length - 1];
    links.forEach(a => a.classList.toggle('on', a === current));
  };
  addEventListener('scroll', onScroll, { passive: true });
  onScroll();

  // Circle cursor, mouse only
  if (matchMedia('(pointer: fine)').matches) {
    const ring = document.querySelector('.ring'), dot = document.querySelector('.dot');
    const ease = matchMedia('(prefers-reduced-motion: reduce)').matches ? 1 : .2;
    let x = 0, y = 0, rx = 0, ry = 0, frame = 0;
    const move = () => {
      rx += (x - rx) * ease;
      ry += (y - ry) * ease;
      ring.style.transform = `translate(${rx}px, ${ry}px)`;
      frame = Math.abs(x - rx) + Math.abs(y - ry) > .2 ? requestAnimationFrame(move) : 0;
    };
    addEventListener('pointermove', e => {
      if (e.pointerType !== 'mouse') return;
      x = e.clientX; y = e.clientY;
      document.documentElement.classList.add('cursor');
      dot.style.transform = `translate(${x}px, ${y}px)`;
      ring.classList.toggle('big', !!e.target.closest('a, button'));
      if (!frame) frame = requestAnimationFrame(move);
    });
  }

  // Copy buttons
  document.querySelectorAll('[data-copy]').forEach(btn => {
    btn.setAttribute('aria-live', 'polite');
    btn.addEventListener('click', async () => {
      try {
        await navigator.clipboard.writeText(btn.dataset.copy);
        btn.textContent = 'Copied';
      } catch {
        prompt('Copy this:', btn.dataset.copy);
      }
      setTimeout(() => btn.textContent = 'Copy', 1800);
    });
  });
})();
