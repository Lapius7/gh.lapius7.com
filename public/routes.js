// Addresses of the three contribution views, read by the server and the browser: change them here only.
// `name` is the tab title, so it must be the same on both sides.
(() => {
  const ROUTES = {
    // The shared prefix of the two lists; on its own it leads to the pull requests.
    push: '/push',
    views: {
      contribution: { path: '/contribution', name: 'Contributions', desc: 'Public repositories by others with commits by Lapius7 on the default branch' },
      pr: { path: '/push/pr', name: 'Pull requests', desc: 'Pull requests Lapius7 opened in public repositories' },
      issue: { path: '/push/issue', name: 'Issues', desc: 'Issues Lapius7 opened in public repositories' },
    },
  };
  ROUTES.viewOf = (p) => Object.keys(ROUTES.views).find((k) => ROUTES.views[k].path === p.replace(/(.)\/+$/, '$1')) || '';
  if (typeof module === 'object') module.exports = ROUTES;
  else window.ROUTES = ROUTES;
})();
