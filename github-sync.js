// GitHub API Sync Module
class GitHubSync {
  constructor() {
    this.token = localStorage.getItem('github_token') || null;
    this.repo = localStorage.getItem('github_repo') || null;
    this.owner = localStorage.getItem('github_owner') || null;
  }

  isConnected() {
    return !!(this.token && this.repo && this.owner);
  }

  saveCredentials(token, repo, owner) {
    this.token = token;
    this.repo = repo;
    this.owner = owner;
    localStorage.setItem('github_token', token);
    localStorage.setItem('github_repo', repo);
    localStorage.setItem('github_owner', owner);
  }

  clearCredentials() {
    this.token = null;
    this.repo = null;
    this.owner = null;
    localStorage.removeItem('github_token');
    localStorage.removeItem('github_repo');
    localStorage.removeItem('github_owner');
  }

  async testConnection() {
    try {
      const response = await fetch('https://api.github.com/user', {
        headers: {
          'Authorization': `token ${this.token}`,
          'Accept': 'application/vnd.github.v3+json'
        }
      });
      return response.ok;
    } catch (error) {
      console.error('GitHub connection test failed:', error);
      return false;
    }
  }

  async createRepositoryIfNeeded() {
    try {
      // Check if repo exists
      const checkResponse = await fetch(
        `https://api.github.com/repos/${this.owner}/${this.repo}`,
        {
          headers: {
            'Authorization': `token ${this.token}`,
            'Accept': 'application/vnd.github.v3+json'
          }
        }
      );

      if (checkResponse.ok) {
        return true; // Repo exists
      }

      // Create repo if it doesn't exist
      const createResponse = await fetch(
        'https://api.github.com/user/repos',
        {
          method: 'POST',
          headers: {
            'Authorization': `token ${this.token}`,
            'Accept': 'application/vnd.github.v3+json',
            'Content-Type': 'application/json'
          },
          body: JSON.stringify({
            name: this.repo,
            description: 'Wrestling match data backup',
            private: true,
            auto_init: true
          })
        }
      );

      return createResponse.ok;
    } catch (error) {
      console.error('Failed to create repository:', error);
      return false;
    }
  }

  async uploadData(events) {
    if (!this.isConnected()) {
      throw new Error('GitHub sync not connected');
    }

    try {
      const data = {
        events: events,
        lastSynced: new Date().toISOString(),
        version: 1
      };

      const content = btoa(JSON.stringify(data, null, 2)); // Base64 encode

      // Get current file SHA if it exists
      let sha = null;
      try {
        const getResponse = await fetch(
          `https://api.github.com/repos/${this.owner}/${this.repo}/contents/wrestling-data.json`,
          {
            headers: {
              'Authorization': `token ${this.token}`,
              'Accept': 'application/vnd.github.v3+json'
            }
          }
        );
        if (getResponse.ok) {
          const fileData = await getResponse.json();
          sha = fileData.sha;
        }
      } catch (error) {
        // File doesn't exist yet, which is fine
      }

      // Upload/update file
      const uploadResponse = await fetch(
        `https://api.github.com/repos/${this.owner}/${this.repo}/contents/wrestling-data.json`,
        {
          method: 'PUT',
          headers: {
            'Authorization': `token ${this.token}`,
            'Accept': 'application/vnd.github.v3+json',
            'Content-Type': 'application/json'
          },
          body: JSON.stringify({
            message: `Update wrestling data - ${new Date().toLocaleString()}`,
            content: content,
            ...(sha && { sha: sha })
          })
        }
      );

      return uploadResponse.ok;
    } catch (error) {
      console.error('Failed to upload data:', error);
      throw error;
    }
  }

  async downloadData() {
    if (!this.isConnected()) {
      throw new Error('GitHub sync not connected');
    }

    try {
      const response = await fetch(
        `https://api.github.com/repos/${this.owner}/${this.repo}/contents/wrestling-data.json`,
        {
          headers: {
            'Authorization': `token ${this.token}`,
            'Accept': 'application/vnd.github.v3.raw+json'
          }
        }
      );

      if (!response.ok) {
        return null; // No data uploaded yet
      }

      const data = await response.json();
      return data.events || [];
    } catch (error) {
      console.error('Failed to download data:', error);
      return null;
    }
  }
}

// Global sync instance
const githubSync = new GitHubSync();
