// Pull requests and issues the user opened in public repositories, newest first.
// Anything not confirmed public is dropped as soon as it is seen: its name never reaches the result, cache or logs.
const TYPES = { pr: 'PullRequest', issue: 'Issue' };

module.exports = ({ gql, login, own, sleep = (ms) => new Promise((r) => setTimeout(r, ms)) }) => {
  const owners = new Set(own.map((o) => o.toLowerCase()));

  async function build(kind) {
    const query = `query($q:String!,$a:String){ search(query:$q, type:ISSUE, first:100, after:$a){ issueCount pageInfo { hasNextPage endCursor }
      nodes { ... on ${TYPES[kind]} { id number title url state createdAt repository { nameWithOwner isPrivate } } } } }`;
    const seen = new Map();
    let total = 0;
    for (let after = null, more = true; more;) {
      const s = (await gql(query, { q: `author:${login} is:${kind} is:public sort:created-desc`, a: after })).search;
      for (const n of s.nodes) if (n && n.id) seen.set(n.id, n);
      total = s.issueCount; more = s.pageInfo.hasNextPage; after = s.pageInfo.endCursor;
    }
    // A short page run must not replace the previous complete list (the search API stops at 1000).
    // issueCount can exceed what search returns by an item or so it never lists, so only a larger gap counts.
    const expected = Math.min(total, 1000);
    if (expected - seen.size > Math.max(2, Math.ceil(expected * 0.02))) throw new Error('incomplete search');
    const items = [...seen.values()]
      .filter((n) => n.repository && n.repository.isPrivate === false)
      .map((n) => ({
        repo: n.repository.nameWithOwner, number: n.number, title: n.title, url: n.url, state: n.state.toLowerCase(), at: n.createdAt,
        own: owners.has(n.repository.nameWithOwner.split('/')[0].toLowerCase()),
      }))
      .sort((a, b) => b.at.localeCompare(a.at));
    return { items, generatedAt: new Date().toISOString() };
  }

  // Upstream error texts can contain repository names, so only a fixed message leaves this module.
  const limited = (e) => e.status === 429 || /rate limit|^429/i.test(e.message);
  const reason = (e) => (limited(e) ? 'rate limit' : e.message === 'incomplete search' ? e.message : /^\d{3} /.test(e.message) ? e.message.slice(0, 3) : 'upstream');
  return (kind) => build(kind)
    .catch((e) => { if (limited(e)) throw e; return sleep(2000).then(() => build(kind)); })
    .catch((e) => { throw Object.assign(new Error(`${kind} list build failed (${reason(e)})`), { status: limited(e) ? 429 : undefined, retryAt: e.retryAt }); });
};
