// Public repositories (not owned by the user) whose default branch contains commits authored or co-authored by the user.
// Private repositories are dropped as soon as they are seen: their names never reach the result, cache or logs.
module.exports = ({ gql, rest, login }) => {
  const own = (owner) => owner.toLowerCase() === login.toLowerCase();
  const R = 'id isPrivate owner { login }';

  async function candidates() {
    const ids = new Set();
    const add = (r) => { if (r && !r.isPrivate && !own(r.owner.login)) ids.add(r.id); };

    const u = (await gql(`query($l:String!){ user(login:$l){ id contributionsCollection { contributionYears } } }`, { l: login })).user;
    for (const y of u.contributionsCollection.contributionYears) {
      const c = (await gql(`query($l:String!,$f:DateTime!,$t:DateTime!){ user(login:$l){ contributionsCollection(from:$f,to:$t){
        commitContributionsByRepository(maxRepositories:100){ repository { ${R} } }
        pullRequestContributionsByRepository(maxRepositories:100){ repository { ${R} } } } } }`,
      { l: login, f: `${y}-01-01T00:00:00Z`, t: `${y}-12-31T23:59:59Z` })).user.contributionsCollection;
      [...c.commitContributionsByRepository, ...c.pullRequestContributionsByRepository].forEach((x) => add(x.repository));
    }

    // Merged pull requests (the search API stops at 1000 results).
    for (let after = null, more = true; more;) {
      const s = (await gql(`query($q:String!,$a:String){ search(query:$q, type:ISSUE, first:100, after:$a){ pageInfo { hasNextPage endCursor }
        nodes { ... on PullRequest { repository { ${R} } } } } }`, { q: `author:${login} is:pr is:merged is:public -user:${login}`, a: after })).search;
      s.nodes.forEach((n) => add(n.repository));
      more = s.pageInfo.hasNextPage; after = s.pageInfo.endCursor;
    }

    // Commits pushed without a pull request. Newest first; 10 pages is the API limit.
    const q = encodeURIComponent(`author:${login} -user:${login} is:public`);
    for (let page = 1; page <= 10; page++) {
      const s = await rest(`/search/commits?q=${q}&sort=author-date&per_page=100&page=${page}`);
      if (s.incomplete_results) throw new Error('incomplete search');
      s.items.forEach((i) => add({ id: i.repository.node_id, isPrivate: i.repository.private, owner: i.repository.owner }));
      if (s.items.length < 100) break;
    }
    return { userId: u.id, ids: [...ids] };
  }

  // Commits that only name the user in a Co-authored-by trailer (history(author:) and the contributors API skip them).
  // Commit search covers default branches; the text match is confirmed with the commit's linked authors.
  async function coauthored() {
    const hits = [];
    const q = encodeURIComponent(`"Co-authored-by" ${login} -user:${login} is:public`);
    for (let page = 1; page <= 10; page++) {
      const s = await rest(`/search/commits?q=${q}&sort=author-date&per_page=100&page=${page}`);
      if (s.incomplete_results) throw new Error('incomplete search');
      s.items.forEach((i) => { if (!i.repository.private && !own(i.repository.owner.login)) hits.push({ id: i.node_id, repo: i.repository.node_id }); });
      if (s.items.length < 100) break;
    }
    const byRepo = new Map(), me = (a) => a.user && a.user.login.toLowerCase() === login.toLowerCase();
    for (let i = 0; i < hits.length; i += 50) {
      const part = hits.slice(i, i + 50);
      const d = await gql(`query($ids:[ID!]!){ nodes(ids:$ids){ ... on Commit { committedDate authors(first:20){ nodes { user { login } } } } } }`, { ids: part.map((h) => h.id) });
      d.nodes.forEach((c, k) => {
        const [first, ...others] = c ? c.authors.nodes : [];
        // Commits the user authored are already counted by history(author:).
        if (!first || me(first) || !others.some(me)) return;
        const r = byRepo.get(part[k].repo) || { n: 0, lastAt: '' };
        byRepo.set(part[k].repo, { n: r.n + 1, lastAt: c.committedDate > r.lastAt ? c.committedDate : r.lastAt });
      });
    }
    return byRepo;
  }

  async function build() {
    const { userId, ids } = await candidates();
    const co = await coauthored();
    co.forEach((_, id) => { if (!ids.includes(id)) ids.push(id); });
    const items = [];
    for (let i = 0; i < ids.length; i += 20) {
      const d = await gql(`query($ids:[ID!]!,$u:ID!){ nodes(ids:$ids){ ... on Repository {
        id nameWithOwner url description isPrivate stargazerCount owner { login avatarUrl(size:80) } primaryLanguage { name color }
        defaultBranchRef { target { ... on Commit { history(first:1, author:{id:$u}){ totalCount nodes { committedDate } } } } } } } }`,
      { ids: ids.slice(i, i + 20), u: userId });
      for (const r of d.nodes) {
        const h = r && r.defaultBranchRef && r.defaultBranchRef.target.history;
        if (!h || r.isPrivate !== false || own(r.owner.login)) continue;
        const extra = co.get(r.id) || { n: 0, lastAt: '' }, commits = h.totalCount + extra.n;
        if (!commits) continue;
        const authoredAt = h.nodes[0] ? h.nodes[0].committedDate : '';
        items.push({
          repo: r.nameWithOwner, url: r.url, description: r.description || '', avatar: r.owner.avatarUrl, stars: r.stargazerCount,
          lang: r.primaryLanguage, commits, lastAt: authoredAt > extra.lastAt ? authoredAt : extra.lastAt,
        });
      }
    }
    items.sort((a, b) => b.lastAt.localeCompare(a.lastAt) || b.commits - a.commits);
    return { items, generatedAt: new Date().toISOString() };
  }

  // GitHub search occasionally times out, so a failed build is tried once more.
  // Upstream error texts can contain repository names, so only a fixed message leaves this module.
  const reason = (e) => (/rate limit|^403|^429/i.test(e.message) ? 'rate limit' : e.message === 'incomplete search' ? e.message : /^\d{3} /.test(e.message) ? e.message.slice(0, 3) : 'upstream');
  const run = () => build()
    .catch(() => new Promise((r) => setTimeout(r, 2000)).then(build))
    .catch((e) => { throw new Error(`contribution build failed (${reason(e)})`); });
  return Object.assign(run, { coauthored });
};
