// How the user is involved with each repository owned by someone else (orgs included), keyed by lowercase owner/name.
// It decides which of those repositories this site may show, and why. Private repositories never enter the map.
module.exports = ({ gql, login, getContrib }) => {
  const own = (owner) => owner.toLowerCase() === login.toLowerCase();

  return async function build() {
    const map = {};
    const at = (full) => (map[full.toLowerCase()] ||= { repo: full });
    const pub = (r) => r && r.isPrivate === false && !own(r.nameWithOwner.split('/')[0]);

    for (const r of (await getContrib()).items) { const e = at(r.repo); if (r.commits) e.commits = r.commits; }

    // Pull requests and issues: authored first, then the ones only reviewed or commented on (search stops at 1000).
    const search = async (q, each) => {
      for (let after = null, more = true; more;) {
        const s = (await gql(`query($q:String!,$a:String){ search(query:$q, type:ISSUE, first:100, after:$a){ pageInfo { hasNextPage endCursor } nodes {
          ... on PullRequest { __typename number state repository { nameWithOwner isPrivate } }
          ... on Issue { __typename number state repository { nameWithOwner isPrivate } } } } }`,
        { q: `${q} -user:${login} is:public sort:created-desc`, a: after })).search;
        s.nodes.forEach((n) => { if (pub(n.repository)) each(at(n.repository.nameWithOwner), n); });
        more = s.pageInfo.hasNextPage; after = s.pageInfo.endCursor;
      }
    };
    const item = (n) => ({ n: n.number, pr: n.__typename === 'PullRequest', state: n.state.toLowerCase() });
    await search(`author:${login}`, (e, n) => (e[n.__typename === 'PullRequest' ? 'prs' : 'issues'] ||= []).push(item(n)));
    await search(`reviewed-by:${login} -author:${login}`, (e, n) => (e.reviews ||= []).push(item(n)));
    await search(`commenter:${login} -author:${login}`, (e, n) => (e.comments ||= []).push(item(n)));

    // Forks (the parent repository) and stars.
    const u = (await gql(`query($l:String!){ user(login:$l){
      repositories(first:100, isFork:true, privacy:PUBLIC, ownerAffiliations:OWNER){ nodes { name parent { nameWithOwner isPrivate } } }
      starredRepositories(first:100, orderBy:{field:STARRED_AT, direction:DESC}){ nodes { nameWithOwner isPrivate } } } }`, { l: login })).user;
    u.repositories.nodes.forEach((f) => { if (pub(f.parent)) at(f.parent.nameWithOwner).fork = f.name; });
    u.starredRepositories.nodes.forEach((r) => { if (pub(r)) at(r.nameWithOwner).starred = true; });
    return map;
  };
};
