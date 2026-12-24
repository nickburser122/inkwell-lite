const Icon = (() => {
  const set = {
    Pen: '<g transform="rotate(225 12 12)"><path d="M12 2 18.500 13 15.500 19h-7L5.500 13ZM12 3v8M8 22.500h8"/><circle class="f" cx="12" cy="13" r="2"/></g>',
    Line: '<path d="M6 18 18 6"/><path class="f" d="M3 17h4v4H3zM17 3h4v4h-4z"/>',
    Box: '<path d="M4 4h16v16H4z"/>',
    Oval: '<circle cx="12" cy="12" r="8.500"/>',
    Triangle: '<path d="M12 4 21 20H3Z"/>',
    Select: '<path class="f" d="M5 3 20 11 13 13.500 10 21Z"/>',
    Points: '<path d="M5 18C5 7 19 17 19 6"/><path class="f" d="M2.500 16.500h5v5h-5zM16.500 2.500h5v5h-5z"/>',
    Erase: '<path d="M9 20 3 14 14 3l7 7-10 10M8 20h13"/><path class="f" d="M9 20 3 14 8.500 8.500l7 7L11 20Z"/>',
    undo: '<path d="M9 4 4 9l5 5M4 9h10.500a5.500 5.500 0 0 1 0 11H8"/>',
    redo: '<path d="m15 4 5 5-5 5M20 9H9.500a5.500 5.500 0 0 0 0 11H16"/>',
    history: '<path d="M4 4v6h6M4.700 10A8 8 0 1 1 4 13.500M12 8v5l4 2"/>',
    reset: '<path d="M4 7h16M9 7V4h6v3M6 7l1 13h10l1-13"/>',
    canvas: '<path d="M4 9V4h5M15 4h5v5M20 15v5h-5M9 20H4v-5"/><path class="f" d="M9 9h6v6H9z"/>',
    font: '<path d="M3 20 9 4l6 16M5.500 14h7M17 9l4 4M21 9l-4 4"/>',
    adjust: '<path d="M3 8h18M3 16h18"/><path class="f" d="M6 5h5v6H6zM14 13h5v6h-5z"/>',
    theme: '<circle cx="12" cy="12" r="8.500"/><path class="f" d="M12 3.500a8.500 8.500 0 0 1 0 17Z"/>',
    keys: '<path d="M2 6h20v12H2zM6 10h2M11 10h2M16 10h2M7 14h10"/>',
    open: '<path d="M3 19V5h6l2 3h10v11Z"/>',
    save: '<path d="M12 3v12M7 10l5 5 5-5M4 20h16"/>',
    export: '<path d="M12 16V4M7 9l5-5 5 5M4 14v6h16v-6"/>',
    prev: '<path d="m15 4-8 8 8 8"/>',
    next: '<path d="m9 4 8 8-8 8"/>',
    near: '<path d="M4 5v14M20 5v14"/><path class="f" d="M8 7h8v10H8z"/>',
    close: '<path d="m5 5 14 14M19 5 5 19"/>'
  };
  const draw = name => `<svg class="i" viewBox="0 0 24 24" aria-hidden="true">${set[name]}</svg>`;
  for (const el of document.querySelectorAll('[data-icon]')) el.insertAdjacentHTML('afterbegin', draw(el.dataset.icon));
  return draw;
})();
