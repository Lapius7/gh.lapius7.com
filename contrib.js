// Public repositories (not owned by the user) the user really contributed to: a pull request or issue opened there,
// or a commit (authored or co-authored) that originates there. History imported from another repository does not count.
// Private repositories are dropped as soon as they are seen: their names never reach the result, cache or logs.
const DAY = 24 * 60 * 60 * 1000;

module.exports = ({ gql, rest, login, cached, pace = 4000, sleep = (ms) => new Promise((r) => setTimeout(r, ms)) }) => {
  const own = (owner) => owner.toLowerCase() === login.toLowerCase();
  const R = 'id isPrivate owner { login }';

  // The search API has its own small budget: one call at a time, spaced out, waiting out a limit.
  let queue = Promise.resolve(), last = 0;
  // Pages already fetched are reused for a while, so a build stopped by a limit resumes instead of starting over.
  const pages = new Map();
  async function searchOnce(path) {
    const seen = pages.get(path);
    if (seen && Date.now() - seen.t < 30 * 60 * 1000) return seen.s;
    for (let tries = 1; ; tries++) {
      const gap = last + pace - Date.now();
      if (gap > 0) await sleep(gap);
      last = Date.now();
      try {
        const s = await rest(path);
        if (s.incomplete_results) throw new Error('incomplete search');
        pages.set(path, { t: Date.now(), s });
        while (pages.size > 100) pages.delete(pages.keys().next().value);
        return s;
      } catch (e) {
        // A search GitHub timed out on is simply asked again.
        const incomplete = e.message === 'incomplete search';
        if ((e.status !== 429 && !incomplete) || tries >= 3) throw e;
        if (!incomplete) await sleep(Math.min(200000, Math.max(1000, (e.retryAt || Date.now() + 60000) - Date.now())));
      }
    }
  }
  const search = (path) => {
    const p = queue.then(() => searchOnce(path));
    queue = p.catch(() => {});
    return p;
  };
  // All pages of a commit search (10 is the API limit).
  async function commitSearch(text) {
    const q = encodeURIComponent(text), items = [];
    for (let page = 1; page <= 10; page++) {
      const s = await search(`/search/commits?q=${q}&sort=author-date&per_page=100&page=${page}`);
      items.push(...s.items);
      if (s.items.length < 100) break;
    }
    return items;
  }

  // Repositories with a commit or pull request on the contribution graph or in commit search.
  async function candidates(years) {
    const ids = new Set();
    const add = (r) => { if (r && !r.isPrivate && !own(r.owner.login)) ids.add(r.id); };
    for (const y of years) {
      const c = (await gql(`query($l:String!,$f:DateTime!,$t:DateTime!){ user(login:$l){ contributionsCollection(from:$f,to:$t){
        commitContributionsByRepository(maxRepositories:100){ repository { ${R} } }
        pullRequestContributionsByRepository(maxRepositories:100){ repository { ${R} } } } } }`,
      { l: login, f: `${y}-01-01T00:00:00Z`, t: `${y}-12-31T23:59:59Z` })).user.contributionsCollection;
      [...c.commitContributionsByRepository, ...c.pullRequestContributionsByRepository].forEach((x) => add(x.repository));
    }
    // Commits pushed without a pull request.
    (await commitSearch(`author:${login} -user:${login} is:public`))
      .forEach((i) => add({ id: i.repository.node_id, isPrivate: i.repository.private, owner: i.repository.owner }));
    return ids;
  }

  // Pull requests and issues the user opened, counted by repository (the search API stops at 1000 results).
  async function opened() {
    const map = new Map();
    for (let after = null, more = true; more;) {
      const s = (await gql(`query($q:String!,$a:String){ search(query:$q, type:ISSUE, first:100, after:$a){ pageInfo { hasNextPage endCursor } nodes {
        ... on PullRequest { __typename createdAt repository { ${R} } }
        ... on Issue { __typename createdAt repository { ${R} } } } } }`, { q: `author:${login} -user:${login} is:public sort:created-desc`, a: after })).search;
      for (const n of s.nodes) {
        const r = n.repository;
        if (!r || r.isPrivate !== false || own(r.owner.login)) continue;
        const e = map.get(r.id) || { prs: 0, issues: 0, lastAt: '' };
        e[n.__typename === 'PullRequest' ? 'prs' : 'issues']++;
        if (n.createdAt > e.lastAt) e.lastAt = n.createdAt;
        map.set(r.id, e);
      }
      more = s.pageInfo.hasNextPage; after = s.pageInfo.endCursor;
    }
    return map;
  }

  // Commits that only name the user in a Co-authored-by trailer (history(author:) and the contributors API skip them).
  // Commit search covers default branches; the text match is confirmed with the commit's linked authors.
  async function coauthored() {
    const hits = (await commitSearch(`"Co-authored-by" ${login} -user:${login} is:public`))
      .filter((i) => !i.repository.private && !own(i.repository.owner.login))
      .map((i) => ({ id: i.node_id, repo: i.repository.node_id }));
    const byRepo = new Map(), me = (a) => a.user && a.user.login.toLowerCase() === login.toLowerCase();
    for (let i = 0; i < hits.length; i += 50) {
      const part = hits.slice(i, i + 50);
      const d = await gql(`query($ids:[ID!]!){ nodes(ids:$ids){ ... on Commit { oid committedDate authors(first:20){ nodes { user { login } } } } } }`,
        { ids: part.map((h) => h.id) }, { partial: true });
      d.nodes.forEach((c, k) => {
        const [first, ...others] = c && c.authors ? c.authors.nodes : [];
        // Commits the user authored are already counted by history(author:).
        if (!first || me(first) || !others.some(me)) return;
        const list = byRepo.get(part[k].repo) || [];
        list.push({ oid: c.oid, committedDate: c.committedDate });
        byRepo.set(part[k].repo, list);
      });
    }
    return byRepo;
  }

  // Where a commit comes from, among every public or private repository holding the same SHA: the one that merged it
  // with a pull request, otherwise the oldest one. Only node ids are kept, never names.
  const origin = (commit, seenIn) => cached('origin:' + commit.oid, DAY, async () => {
    const s = await search(`/search/commits?q=hash%3A${commit.oid}&per_page=100`);
    const ids = [...new Set([...seenIn, ...s.items.map((i) => i.repository.node_id)])].slice(0, 100);
    const d = await gql(`query($ids:[ID!]!,$o:GitObjectID!){ nodes(ids:$ids){ ... on Repository { id createdAt owner { id }
      object(oid:$o){ ... on Commit { associatedPullRequests(first:5){ nodes { repository { id } mergeCommit { oid } } } } } } } }`,
    { ids, o: commit.oid }, { partial: true });
    const repos = d.nodes.filter((r) => r && r.id);
    const merged = repos.filter((r) => ((r.object && r.object.associatedPullRequests && r.object.associatedPullRequests.nodes) || [])
      .some((p) => p && p.repository.id === r.id && p.mergeCommit && p.mergeCommit.oid === commit.oid));
    const o = (merged.length ? merged : repos).sort((a, b) => a.createdAt.localeCompare(b.createdAt))[0];
    if (!o) throw new Error('origin unknown');
    // Kept for good only once confirmed: the search index can lag behind a new commit.
    const settled = Date.now() - Date.parse(commit.committedDate) > 7 * DAY;
    return { id: o.id, owner: o.owner.id, at: o.createdAt, sure: settled && (merged.length > 0 || new Set(repos.map((r) => r.owner.id)).size > 1) };
  }, (v) => v.sure);

  // The commits of repository r that were not imported from someone else's repository.
  async function originals(r, commits, seen) {
    const out = [];
    let todo = commits;
    while (todo.length) {
      const [c, ...others] = todo;
      todo = others;
      const o = await origin(c, seen.get(c.oid));
      if (o.id === r.id || o.owner === r.owner.id) { out.push(c); continue; }
      if (o.at >= r.createdAt) continue;
      // A copy usually takes many commits from the same place: ask that repository directly instead of searching each.
      const rest_ = [];
      for (let i = 0; i < todo.length; i += 50) {
        const part = todo.slice(i, i + 50);
        const d = await gql(`query($id:ID!){ node(id:$id){ ... on Repository { ${part.map((x, k) => `c${k}: object(oid:"${x.oid.replace(/[^0-9a-f]/g, '')}"){ oid }`).join(' ')} } } }`,
          { id: o.id }, { partial: true });
        part.forEach((x, k) => { if (!(d.node && d.node[`c${k}`])) rest_.push(x); });
      }
      todo = rest_;
    }
    return out;
  }

  const HISTORY = 'totalCount pageInfo { hasNextPage endCursor } nodes { oid committedDate }';

  async function build() {
    const u = (await gql(`query($l:String!){ user(login:$l){ id organizations(first:100){ nodes { id } } contributionsCollection { contributionYears } } }`, { l: login })).user;
    // Organizations the user belongs to are places they work in: their shared history is never treated as imported.
    const member = new Set(u.organizations.nodes.map((o) => o.id));

    const ids = await candidates(u.contributionsCollection.contributionYears);
    const acts = await opened();
    const co = await coauthored();
    for (const id of [...acts.keys(), ...co.keys()]) ids.add(id);

    const repos = [], all = [...ids];
    for (let i = 0; i < all.length; i += 20) {
      const d = await gql(`query($ids:[ID!]!,$u:ID!){ nodes(ids:$ids){ ... on Repository {
        id nameWithOwner url description isPrivate stargazerCount createdAt isFork isArchived isTemplate parent { nameWithOwner isPrivate } owner { id login avatarUrl(size:80) } primaryLanguage { name color }
        defaultBranchRef { target { ... on Commit { history(first:100, author:{id:$u}){ ${HISTORY} } } } } } } }`,
      { ids: all.slice(i, i + 20), u: u.id }, { partial: true });
      repos.push(...d.nodes.filter((r) => r && r.isPrivate === false && !own(r.owner.login)));
    }

    // Authored commits of an outside repository, all of them, plus which repositories each SHA was seen in.
    const commitsOf = new Map(), seen = new Map();
    for (const r of repos) {
      if (member.has(r.owner.id)) continue;
      let h = r.defaultBranchRef && r.defaultBranchRef.target.history;
      const list = h ? [...h.nodes] : [];
      while (h && h.pageInfo.hasNextPage) {
        h = (await gql(`query($id:ID!,$u:ID!,$a:String){ node(id:$id){ ... on Repository { defaultBranchRef { target { ... on Commit { history(first:100, author:{id:$u}, after:$a){ ${HISTORY} } } } } } } }`,
          { id: r.id, u: u.id, a: h.pageInfo.endCursor })).node.defaultBranchRef.target.history;
        list.push(...h.nodes);
      }
      list.push(...(co.get(r.id) || []));
      commitsOf.set(r.id, list);
      for (const c of list) {
        if (!seen.has(c.oid)) seen.set(c.oid, []);
        seen.get(c.oid).push(r.id);
      }
    }

    const items = [];
    for (const r of repos) {
      const act = acts.get(r.id) || { prs: 0, issues: 0, lastAt: '' };
      let commits, dates;
      if (member.has(r.owner.id)) {
        const h = r.defaultBranchRef && r.defaultBranchRef.target.history, extra = co.get(r.id) || [];
        commits = (h ? h.totalCount : 0) + extra.length;
        dates = [...(h ? h.nodes.slice(0, 1) : []), ...extra].map((c) => c.committedDate);
      } else {
        const list = await originals(r, commitsOf.get(r.id), seen);
        commits = list.length;
        dates = list.map((c) => c.committedDate);
      }
      if (!commits && !act.prs && !act.issues) continue;
      const commitAt = dates.reduce((a, b) => (b > a ? b : a), '');
      items.push({
        repo: r.nameWithOwner, url: r.url, description: r.description || '', avatar: r.owner.avatarUrl, stars: r.stargazerCount,
        lang: r.primaryLanguage, isFork: r.isFork, isArchived: r.isArchived, isTemplate: r.isTemplate,
        parent: r.parent && !r.parent.isPrivate ? r.parent.nameWithOwner : null, commits, prs: act.prs, issues: act.issues, lastCommitAt: commitAt, lastAt: commitAt > act.lastAt ? commitAt : act.lastAt,
      });
    }
    items.sort((a, b) => b.lastAt.localeCompare(a.lastAt) || b.commits - a.commits);
    return { items, generatedAt: new Date().toISOString() };
  }

  // GitHub search occasionally times out, so a failed build is tried once more (not against a rate limit).
  // Upstream error texts can contain repository names, so only a fixed message leaves this module.
  const limited = (e) => e.status === 429 || /rate limit|^429/i.test(e.message);
  const reason = (e) => (limited(e) ? 'rate limit' : e.message === 'incomplete search' ? e.message : /^\d{3} /.test(e.message) ? e.message.slice(0, 3) : 'upstream');
  return () => build()
    .catch((e) => { if (limited(e)) throw e; return sleep(2000).then(build); })
    .catch((e) => { throw Object.assign(new Error(`contribution build failed (${reason(e)})`), { status: limited(e) ? 429 : undefined, retryAt: e.retryAt }); });
};
