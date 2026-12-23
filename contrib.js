// Public repositories (not owned by the user) with a commit of the user's own (authored or co-authored) that originates
// there. History imported from another repository does not count, and neither does a pull request or issue alone.
// Private repositories are dropped as soon as they are seen: their names never reach the result, cache or logs.
const DAY = 24 * 60 * 60 * 1000;

const subject = (message) => String(message || '').split('\n')[0].trim();
const subjectPr = (message) => +((/\(#(\d+)\)$/.exec(subject(message)) || [])[1] || 0);
// A pull request of the same repository only: others may belong to repositories that must not be named or linked.
const pullOf = (c, repo) => ((c.associatedPullRequests && c.associatedPullRequests.nodes) || []).find((p) => p && p.repository && p.repository.id === repo);

// Whether a Co-authored-by trailer with one of these emails is the commit's own. A squash merge can carry the whole
// message of another pull request merged into the branch ("* title (#N)" and everything below it, trailers included);
// those name the authors of that pull request, not of this commit. Trailers after the closing rule are the commit's own.
function trailered(message, ownPr, emails) {
  const lines = String(message || '').split(/\r?\n/);
  let rule = -1;
  lines.forEach((l, i) => { if (/^-{5,}\s*$/.test(l)) rule = i; });
  const closing = rule >= 0 && !lines.slice(rule + 1).some((l) => l.startsWith('* ')) ? rule : lines.length;
  let copied = false;
  return lines.some((l, i) => {
    const head = /^\* .*\(#(\d+)\)\s*$/.exec(l);
    if (head) copied = +head[1] !== ownPr;
    const t = /^\s*co-authored-by:.*<([^<>]+)>\s*$/i.exec(l);
    return !!t && emails.has(t[1].toLowerCase()) && (!copied || i > closing);
  });
}

module.exports = ({ gql, rest, login, cached, pace = 4000, sleep = (ms) => new Promise((r) => setTimeout(r, ms)) }) => {
  const own = (owner) => owner.toLowerCase() === login.toLowerCase();
  const R = 'id isPrivate owner { login }';
  const PULLS = 'associatedPullRequests(first:5){ nodes { number repository { id } } }';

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

  // Repositories the user opened a pull request or issue in: one more place to look for commits (search stops at 1000).
  async function opened() {
    const ids = [];
    for (let after = null, more = true; more;) {
      const s = (await gql(`query($q:String!,$a:String){ search(query:$q, type:ISSUE, first:100, after:$a){ pageInfo { hasNextPage endCursor } nodes {
        ... on PullRequest { repository { ${R} } }
        ... on Issue { repository { ${R} } } } } }`, { q: `author:${login} -user:${login} is:public sort:created-desc`, a: after })).search;
      for (const { repository: r } of s.nodes) if (r && r.isPrivate === false && !own(r.owner.login)) ids.push(r.id);
      more = s.pageInfo.hasNextPage; after = s.pageInfo.endCursor;
    }
    return ids;
  }

  // Commits that only name the user in a Co-authored-by trailer (history(author:) and the contributors API skip them).
  // Commit search covers default branches; a text match is confirmed with the commit's linked authors and then with the
  // trailer itself, which must not sit in a message copied from another pull request.
  const AUTHORS = 'authors(first:100, after:$a){ pageInfo { hasNextPage endCursor } nodes { email user { login } } }';
  async function coauthored() {
    const hits = (await commitSearch(`"Co-authored-by" ${login} -user:${login} is:public`))
      .filter((i) => !i.repository.private && !own(i.repository.owner.login))
      .map((i) => ({ id: i.node_id, repo: i.repository.node_id }));
    const byRepo = new Map(), me = (a) => a.user && a.user.login.toLowerCase() === login.toLowerCase();
    for (let i = 0; i < hits.length; i += 25) {
      const part = hits.slice(i, i + 25);
      const d = await gql(`query($ids:[ID!]!,$a:String){ nodes(ids:$ids){ ... on Commit { oid committedDate message ${AUTHORS} ${PULLS} } } }`,
        { ids: part.map((h) => h.id), a: null }, { partial: true });
      for (let k = 0; k < d.nodes.length; k++) {
        const c = d.nodes[k];
        if (!c || !c.authors) continue;
        const authors = [...c.authors.nodes];
        for (let p = c.authors.pageInfo; p.hasNextPage;) {
          const more = (await gql(`query($id:ID!,$a:String){ node(id:$id){ ... on Commit { ${AUTHORS} } } }`, { id: part[k].id, a: p.endCursor })).node.authors;
          authors.push(...more.nodes); p = more.pageInfo;
        }
        const [first, ...others] = authors;
        // Commits the user authored are already counted by history(author:).
        if (!first || me(first) || !others.some(me)) continue;
        const pull = pullOf(c, part[k].repo);
        const emails = new Set(others.filter(me).map((a) => String(a.email || '').toLowerCase()));
        if (!trailered(c.message, subjectPr(c.message) || (pull ? pull.number : 0), emails)) continue;
        const list = byRepo.get(part[k].repo) || [];
        list.push({ oid: c.oid, committedDate: c.committedDate, message: c.message, associatedPullRequests: c.associatedPullRequests, co: true });
        byRepo.set(part[k].repo, list);
      }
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

  const HISTORY = 'pageInfo { hasNextPage endCursor } nodes { id oid committedDate }';

  // One row of the user's commit list. Every count on the site is the length of that list.
  const row = (c, repo) => {
    const pull = pullOf(c, repo);
    return { sha: c.oid, at: c.committedDate, title: subject(c.message), pr: pull ? pull.number : subjectPr(c.message) || null, co: !!c.co };
  };

  // Repositories with the user's commits on the default branch. Filtering big histories by author can time out on
  // GitHub's side, so a failing batch is asked again in halves.
  async function details(ids, user) {
    try {
      return (await gql(`query($ids:[ID!]!,$u:ID!){ nodes(ids:$ids){ ... on Repository {
        id nameWithOwner url description isPrivate stargazerCount createdAt isFork isArchived isTemplate parent { nameWithOwner isPrivate } owner { id login avatarUrl(size:80) } primaryLanguage { name color }
        defaultBranchRef { target { ... on Commit { history(first:100, author:{id:$u}){ ${HISTORY} } } } } } } }`,
      { ids, u: user }, { partial: true })).nodes;
    } catch (e) {
      if (ids.length < 2 || e.status === 429) throw e;
      const half = Math.ceil(ids.length / 2);
      return [...await details(ids.slice(0, half), user), ...await details(ids.slice(half), user)];
    }
  }

  // Subject and pull request of the listed commits, asked only for those that are shown.
  async function described(commits) {
    const out = [];
    for (let i = 0; i < commits.length; i += 50) {
      const part = commits.slice(i, i + 50), plain = part.filter((c) => !c.co);
      const d = plain.length ? await gql(`query($ids:[ID!]!){ nodes(ids:$ids){ ... on Commit { message ${PULLS} } } }`,
        { ids: plain.map((c) => c.id) }) : { nodes: [] };
      const found = new Map(plain.map((c, k) => [c, d.nodes[k]]));
      out.push(...part.map((c) => ({ ...c, ...found.get(c) })));
    }
    return out;
  }

  async function build() {
    const u = (await gql(`query($l:String!){ user(login:$l){ id organizations(first:100){ nodes { id } } contributionsCollection { contributionYears } } }`, { l: login })).user;
    // Organizations the user belongs to are places they work in: their shared history is never treated as imported.
    const member = new Set(u.organizations.nodes.map((o) => o.id));

    const ids = await candidates(u.contributionsCollection.contributionYears);
    const open = await opened();
    const co = await coauthored();
    for (const id of [...open, ...co.keys()]) ids.add(id);

    const repos = [], all = [...ids];
    for (let i = 0; i < all.length; i += 10) repos.push(...(await details(all.slice(i, i + 10), u.id))
      .filter((r) => r && r.isPrivate === false && !own(r.owner.login)));

    // All authored commits of every outside repository, plus the co-authored ones, plus which repositories each SHA was seen in.
    const commitsOf = new Map(), seen = new Map();
    for (const r of repos) {
      let h = r.defaultBranchRef && r.defaultBranchRef.target.history;
      const list = h ? [...h.nodes] : [];
      while (h && h.pageInfo.hasNextPage) {
        h = (await gql(`query($id:ID!,$u:ID!,$a:String){ node(id:$id){ ... on Repository { defaultBranchRef { target { ... on Commit { history(first:100, author:{id:$u}, after:$a){ ${HISTORY} } } } } } } }`,
          { id: r.id, u: u.id, a: h.pageInfo.endCursor })).node.defaultBranchRef.target.history;
        list.push(...h.nodes);
      }
      const had = new Set(list.map((c) => c.oid));
      list.push(...(co.get(r.id) || []).filter((c) => !had.has(c.oid) && had.add(c.oid)));
      commitsOf.set(r.id, list);
      if (member.has(r.owner.id)) continue;
      for (const c of list) {
        if (!seen.has(c.oid)) seen.set(c.oid, []);
        seen.get(c.oid).push(r.id);
      }
    }

    const items = [];
    for (const r of repos) {
      const mine = commitsOf.get(r.id);
      const list = (await described(member.has(r.owner.id) ? mine : await originals(r, mine, seen))).map((c) => row(c, r.id))
        .sort((a, b) => b.at.localeCompare(a.at));
      if (!list.length) continue;
      items.push({
        repo: r.nameWithOwner, url: r.url, description: r.description || '', avatar: r.owner.avatarUrl, stars: r.stargazerCount,
        lang: r.primaryLanguage, isFork: r.isFork, isArchived: r.isArchived, isTemplate: r.isTemplate,
        parent: r.parent && !r.parent.isPrivate ? r.parent.nameWithOwner : null, commits: list.length, lastCommitAt: list[0].at, list,
      });
    }
    items.sort((a, b) => b.lastCommitAt.localeCompare(a.lastCommitAt) || b.commits - a.commits);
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
module.exports.trailered = trailered;
