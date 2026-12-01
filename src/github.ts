/** Minimal GitHub REST client used by the admin editor. */

export const REPO = 'AlexandruPoly/AlexandruPoly.github.io';
export const BRANCH = 'main';

const API = 'https://api.github.com';

export class GitHub {
  constructor(private token: string) {}

  private async req<T>(path: string, init: RequestInit = {}): Promise<T> {
    const r = await fetch(`${API}${path}`, {
      ...init,
      cache: 'no-store',
      headers: {
        Accept: 'application/vnd.github+json',
        Authorization: `Bearer ${this.token}`,
        'X-GitHub-Api-Version': '2022-11-28',
        ...(init.body ? { 'Content-Type': 'application/json' } : {}),
      },
    });
    if (!r.ok) {
      const body = await r.json().catch(() => ({}));
      throw new Error(`GitHub ${r.status}: ${(body as { message?: string }).message ?? r.statusText}`);
    }
    return r.status === 204 ? (undefined as T) : r.json();
  }

  /** Confirms the token works and can push to the repo. */
  async checkAccess(): Promise<string> {
    const repo = await this.req<{ permissions?: { push?: boolean } }>(`/repos/${REPO}`);
    if (!repo.permissions?.push) throw new Error('Token cannot write to the repository.');
    const user = await this.req<{ login: string }>('/user').catch(() => ({ login: 'owner' }));
    return user.login;
  }

  /** Reads a text file from the branch, or null if it does not exist. */
  async readText(path: string): Promise<string | null> {
    try {
      const file = await this.req<{ content: string }>(
        `/repos/${REPO}/contents/${encodeURI(path)}?ref=${BRANCH}&t=${Date.now()}`,
      );
      const bytes = Uint8Array.from(atob(file.content.replace(/\n/g, '')), (c) => c.charCodeAt(0));
      return new TextDecoder().decode(bytes);
    } catch (e) {
      if (String(e).includes('GitHub 404')) return null;
      throw e;
    }
  }

  /**
   * Writes several files (and deletions) as ONE commit on the branch.
   * `content` is a UTF-8 string, or `{ base64 }` for binary files; null deletes.
   */
  async commit(message: string, changes: Record<string, string | { base64: string } | null>) {
    const ref = await this.req<{ object: { sha: string } }>(`/repos/${REPO}/git/ref/heads/${BRANCH}`);
    const parent = await this.req<{ tree: { sha: string } }>(`/repos/${REPO}/git/commits/${ref.object.sha}`);

    const tree = await Promise.all(
      Object.entries(changes).map(async ([path, content]) => {
        if (content === null) return { path, mode: '100644', type: 'blob', sha: null };
        const blob = await this.req<{ sha: string }>(`/repos/${REPO}/git/blobs`, {
          method: 'POST',
          body: JSON.stringify(
            typeof content === 'string'
              ? { content, encoding: 'utf-8' }
              : { content: content.base64, encoding: 'base64' },
          ),
        });
        return { path, mode: '100644', type: 'blob', sha: blob.sha };
      }),
    );

    const newTree = await this.req<{ sha: string }>(`/repos/${REPO}/git/trees`, {
      method: 'POST',
      body: JSON.stringify({ base_tree: parent.tree.sha, tree }),
    });
    const commit = await this.req<{ sha: string }>(`/repos/${REPO}/git/commits`, {
      method: 'POST',
      body: JSON.stringify({ message, tree: newTree.sha, parents: [ref.object.sha] }),
    });
    await this.req(`/repos/${REPO}/git/refs/heads/${BRANCH}`, {
      method: 'PATCH',
      body: JSON.stringify({ sha: commit.sha }),
    });
    return commit.sha;
  }
}
