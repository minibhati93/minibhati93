#!/usr/bin/env node
const fs = require('fs').promises;

const README_PATH = './README.md';
const MAX_POSTS = 6;
const username = process.env.HASHNODE_USERNAME || 'minibhati';
const siteDomain = process.env.SITE_DOMAIN || `${username}.hashnode.dev`;
const graphQLEndpoint = 'https://api.hashnode.com';

async function fetchPostsFromGraphQL() {
  const query = `query($username:String!){ user(username:$username){ publication{ posts(page:0){ title slug dateAdded } } } }`;
  try {
    const res = await fetch(graphQLEndpoint, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ query, variables: { username } }),
    });
    const json = await res.json();
    if (!json || json.errors) {
      throw new Error(
        json && json.errors ? JSON.stringify(json.errors) : 'No data',
      );
    }
    const posts = json.data?.user?.publication?.posts || [];
    return posts.map((p) => ({
      title: p.title,
      slug: p.slug,
      date: p.dateAdded,
    }));
  } catch (err) {
    console.error('GraphQL fetch failed:', err.message || err);
    return null;
  }
}

function renderPostsMarkdown(posts) {
  if (!posts || posts.length === 0) {
    return '_Unable to fetch latest posts automatically. Check your feed or Hashnode API._';
  }
  const lines = posts.slice(0, MAX_POSTS).map((p) => {
    const url = `https://${siteDomain}/${p.slug}`;
    const date = p.date
      ? ` — ${new Date(p.date).toISOString().slice(0, 10)}`
      : '';
    return `- [${p.title}](${url})${date}`;
  });
  return lines.join('\n');
}

async function updateReadme(contentMarkdown) {
  let readme = await fs.readFile(README_PATH, 'utf8');
  const startMarker = '<!-- BLOG_POSTS_START -->';
  const endMarker = '<!-- BLOG_POSTS_END -->';
  if (readme.includes(startMarker) && readme.includes(endMarker)) {
    const before = readme.split(startMarker)[0];
    const after = readme.split(endMarker)[1];
    const newReadme = `${before}${startMarker}\n${contentMarkdown}\n${endMarker}${after}`;
    await fs.writeFile(README_PATH, newReadme, 'utf8');
    console.log('README updated with latest posts.');
    return true;
  } else {
    // Append section at end
    const section = `\n### Latest blog posts\n\n${startMarker}\n${contentMarkdown}\n${endMarker}\n`;
    await fs.appendFile(README_PATH, section, 'utf8');
    console.log('Markers not found — appended posts section at EOF.');
    return true;
  }
}

(async function main() {
  console.log('Fetching posts for', username);
  const posts = await fetchPostsFromGraphQL();
  const md = renderPostsMarkdown(posts);
  try {
    await updateReadme(md);
    process.exit(0);
  } catch (err) {
    console.error('Failed to update README:', err.message || err);
    process.exit(1);
  }
})();
