// Two tabs on one page: #me (about) and #work (work). The hash is the source of truth,
// so dobrogo-andrian.github.io/#work opens straight on the work tab.
(function () {
  const TABS = ['me', 'work'];
  const links = document.querySelectorAll('.tabs a[data-tab]');
  const nav = document.querySelector('.tabs');

  function tabFromHash() {
    const name = location.hash.slice(1);
    return TABS.includes(name) ? name : 'me';
  }

  function show(name) {
    TABS.forEach(function (tab) {
      document.getElementById('tab-' + tab).classList.toggle('active', tab === name);
    });
    links.forEach(function (link) {
      if (link.dataset.tab === name) link.setAttribute('aria-current', 'page');
      else link.removeAttribute('aria-current');
    });
  }

  links.forEach(function (link) {
    link.addEventListener('click', function (event) {
      event.preventDefault();
      const name = link.dataset.tab;
      if (location.hash !== '#' + name) history.pushState(null, '', '#' + name);
      show(name);
      // If the reader had scrolled into the long tab, bring the tab bar back to the top.
      const navTop = nav.getBoundingClientRect().top + window.scrollY;
      if (window.scrollY > navTop) window.scrollTo(0, navTop);
    });
  });

  window.addEventListener('popstate', function () { show(tabFromHash()); });
  window.addEventListener('hashchange', function () { show(tabFromHash()); });

  show(tabFromHash());
})();
