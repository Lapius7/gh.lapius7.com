// Addresses of the three contribution views, read by the server and the browser: change them here only.
// `name` is the tab title, so it must be the same on both sides.
(() => {
  const ROUTES = {
    // The prefix the two lists once shared; on its own it still leads to the pull requests.
    push: '/push',
    // Earlier addresses, redirected to the view they named.
    old: { '/contribution': 'contribution', '/push/pulls': 'pr', '/push/issues': 'issue', '/push/pr': 'pr', '/push/issue': 'issue' },
    views: {
      contribution: { path: '/contributions', name: 'Contributions', desc: 'Public repositories by others with commits by Lapius7 on the default branch' },
      pr: { path: '/pulls', name: 'Pull requests', desc: 'Pull requests Lapius7 opened in public repositories' },
      issue: { path: '/issues', name: 'Issues', desc: 'Issues Lapius7 opened in public repositories' },
    },
  };
  ROUTES.viewOf = (p) => Object.keys(ROUTES.views).find((k) => ROUTES.views[k].path === p.replace(/(.)\/+$/, '$1')) || '';
  if (typeof module === 'object') module.exports = ROUTES;
  else window.ROUTES = ROUTES;
})();
