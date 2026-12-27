'use client';

import { useState, useEffect } from 'react';

interface Post {
  id: number;
  title: string;
  slug: string;
  category: string;
  is_premium: boolean;
  price_ugx: number;
  published: boolean;
  created_at: string;
}

export default function AdminPage() {
  const [authenticated, setAuthenticated] = useState(false);
  const [password, setPassword] = useState('');
  const [authError, setAuthError] = useState('');

  const [title, setTitle] = useState('');
  const [excerpt, setExcerpt] = useState('');
  const [content, setContent] = useState('');
  const [coverImageUrl, setCoverImageUrl] = useState('');
  const [category, setCategory] = useState('General');
  const [isPremium, setIsPremium] = useState(false);
  const [priceUgx, setPriceUgx] = useState(5000);
  const [published, setPublished] = useState(true);
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState('');
  const [posts, setPosts] = useState<Post[]>([]);

  async function loadPosts() {
    const res = await fetch('/api/posts');
    if (res.ok) {
      const data = await res.json();
      setPosts(data.posts || []);
    }
  }

  useEffect(() => {
    loadPosts();
  }, []);

  async function handleLogin(e: React.FormEvent) {
    e.preventDefault();
    setAuthError('');
    const res = await fetch('/api/admin/login', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ password }),
    });
    if (res.ok) {
      setAuthenticated(true);
      loadPosts();
    } else {
      setAuthError('Wrong password. Check ADMIN_PASSWORD in .env.local');
    }
  }

  async function handleCreatePost(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);
    setMessage('');

    const res = await fetch('/api/posts', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        title,
        excerpt,
        content,
        cover_image_url: coverImageUrl,
        category,
        is_premium: isPremium,
        price_ugx: isPremium ? priceUgx : 0,
        published,
      }),
    });

    setSaving(false);
    if (res.ok) {
      setMessage('Article published successfully!');
      setTitle('');
      setExcerpt('');
      setContent('');
      setCoverImageUrl('');
      setIsPremium(false);
      loadPosts();
    } else {
      const err = await res.json();
      setMessage(err.error || 'Error saving article');
    }
  }

  if (!authenticated) {
    return (
      <main className="min-h-screen flex items-center justify-center bg-slate-50 p-4">
        <form onSubmit={handleLogin} className="w-full max-w-sm bg-white p-6 rounded-xl shadow border border-slate-200 space-y-4">
          <h1 className="text-xl font-bold text-slate-900">Author Admin Login</h1>
          <input
            type="password"
            placeholder="Enter admin password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            className="w-full border border-slate-300 rounded-lg px-3 py-2 text-slate-900"
            required
          />
          {authError && <p className="text-sm text-red-600">{authError}</p>}
          <button type="submit" className="w-full bg-amber-600 hover:bg-amber-700 text-white font-semibold py-2 rounded-lg">
            Sign In
          </button>
        </form>
      </main>
    );
  }

  return (
    <main className="min-h-screen bg-slate-50 p-4 md:p-8 text-slate-900">
      <div className="max-w-4xl mx-auto space-y-8">
        <div className="flex items-center justify-between">
          <h1 className="text-2xl font-bold">Blog Author Dashboard</h1>
          <a href="/" className="text-sm font-medium text-amber-700 hover:underline">View Live Blog &rarr;</a>
        </div>

        <form onSubmit={handleCreatePost} className="bg-white p-6 rounded-xl shadow-sm border border-slate-200 space-y-4">
          <h2 className="text-lg font-semibold">Write New Article</h2>

          <div>
            <label className="block text-sm font-medium mb-1">Article Title</label>
            <input
              type="text"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              className="w-full border border-slate-300 rounded-lg px-3 py-2"
              placeholder="e.g., How Mobile Money is Changing Small Businesses in Uganda"
              required
            />
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div>
              <label className="block text-sm font-medium mb-1">Category</label>
              <input
                type="text"
                value={category}
                onChange={(e) => setCategory(e.target.value)}
                className="w-full border border-slate-300 rounded-lg px-3 py-2"
              />
            </div>
            <div>
              <label className="block text-sm font-medium mb-1">Cover Image URL (Optional)</label>
              <input
                type="url"
                value={coverImageUrl}
                onChange={(e) => setCoverImageUrl(e.target.value)}
                className="w-full border border-slate-300 rounded-lg px-3 py-2"
                placeholder="https://unsplash.com..."
              />
            </div>
          </div>

          <div>
            <label className="block text-sm font-medium mb-1">Short Summary / Excerpt</label>
            <input
              type="text"
              value={excerpt}
              onChange={(e) => setExcerpt(e.target.value)}
              className="w-full border border-slate-300 rounded-lg px-3 py-2"
              placeholder="A brief 1-sentence hook shown on the home page"
            />
          </div>

          <div>
            <label className="block text-sm font-medium mb-1">Article Content</label>
            <textarea
              rows={8}
              value={content}
              onChange={(e) => setContent(e.target.value)}
              className="w-full border border-slate-300 rounded-lg px-3 py-2"
              placeholder="Write your full post here..."
              required
            />
          </div>

          <div className="flex flex-wrap items-center gap-6 pt-2">
            <label className="flex items-center gap-2 text-sm font-medium">
              <input type="checkbox" checked={published} onChange={(e) => setPublished(e.target.checked)} />
              Publish immediately
            </label>

            <label className="flex items-center gap-2 text-sm font-medium">
              <input type="checkbox" checked={isPremium} onChange={(e) => setIsPremium(e.target.checked)} />
              Premium Paid Post
            </label>

            {isPremium && (
              <div className="flex items-center gap-2">
                <span className="text-sm">Price (UGX):</span>
                <input
                  type="number"
                  value={priceUgx}
                  onChange={(e) => setPriceUgx(Number(e.target.value))}
                  className="w-28 border border-slate-300 rounded px-2 py-1 text-sm"
                />
              </div>
            )}
          </div>

          {message && <p className="text-sm font-medium text-emerald-700">{message}</p>}

          <button
            type="submit"
            disabled={saving}
            className="bg-slate-900 hover:bg-slate-800 text-white font-semibold px-5 py-2.5 rounded-lg"
          >
            {saving ? 'Saving...' : 'Save & Publish Post'}
          </button>
        </form>

        <div className="bg-white p-6 rounded-xl shadow-sm border border-slate-200">
          <h2 className="text-lg font-semibold mb-4">Recent Articles ({posts.length})</h2>
          <div className="divide-y divide-slate-200">
            {posts.map((post) => (
              <div key={post.id} className="py-3 flex items-center justify-between">
                <div>
                  <p className="font-medium">{post.title}</p>
                  <p className="text-xs text-slate-500">
                    {post.category} &bull; {post.published ? 'Published' : 'Draft'}
                    {post.is_premium ? ` • Premium (${post.price_ugx} UGX)` : ''}
                  </p>
                </div>
                <a href={`/blog/${post.slug}`} className="text-sm text-amber-700 hover:underline">
                  Open &rarr;
                </a>
              </div>
            ))}
            {posts.length === 0 && <p className="text-sm text-slate-500">No posts yet. Write your first one above!</p>}
          </div>
        </div>
      </div>
    </main>
  );
}
