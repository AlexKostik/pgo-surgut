const frames = [...document.querySelectorAll('section')];
for (const [i, s] of frames.entries()) {
  const a = document.createElement('a');
  a.href = '#' + s.id;
  a.textContent = '0' + (i + 1) + '  ' + s.dataset.title;
  document.querySelector('nav').append(a);
}
const markers = document.getElementById('markers');
for (const map of document.querySelectorAll('.map')) {
  map.append(markers.content.cloneNode(true));
}
function show() {
  const active = frames.find((s) => '#' + s.id === location.hash) || frames[0];
  document.getElementById('role').textContent = active.dataset.role;
  frames.forEach((s, i) => {
    s.classList.toggle('active', s === active);
    document.querySelectorAll('nav a')[i].classList.toggle('active', s === active);
  });
}
onhashchange = show;
show();
