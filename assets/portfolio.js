// Project filters. Without JavaScript the full list simply stays visible.
{
  const bar = document.querySelector('.filters');
  const buttons = [...bar.querySelectorAll('button')];
  const items = [...document.querySelectorAll('.projects > li')];
  const count = document.getElementById('count');

  const apply = (filter) => {
    let shown = 0;
    for (const li of items) {
      const match = filter === 'all' || li.dataset.tags.split(' ').includes(filter);
      li.hidden = !match;
      if (match) shown++;
    }
    for (const b of buttons) b.setAttribute('aria-pressed', String(b.dataset.filter === filter));
    count.textContent = `${shown} project${shown === 1 ? '' : 's'}`;
  };

  for (const b of buttons) b.addEventListener('click', () => apply(b.dataset.filter));
  bar.hidden = false;
  // Links such as portfolio.html#ai open with that filter on.
  const fromHash = () => {
    const key = location.hash.slice(1);
    if (buttons.some((b) => b.dataset.filter === key)) apply(key);
  };
  apply('all');
  fromHash();
  addEventListener('hashchange', fromHash);
}
