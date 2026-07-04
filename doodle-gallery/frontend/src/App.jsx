import { useCallback, useEffect, useState } from 'react';
import DoodleCanvas from './components/DoodleCanvas.jsx';
import Gallery from './components/Gallery.jsx';
import AuthPage from './components/AuthPage.jsx';
import { AuthProvider, useAuth } from './AuthContext.jsx';
import { fetchDoodles, fetchPublicDoodles, saveDoodle, deleteDoodle, updateDoodle } from './api.js';

function GalleryApp() {
  const { user, logout } = useAuth();
  const [doodles, setDoodles] = useState([]);
  const [scope, setScope] = useState('mine'); // 'mine' | 'public'
  const [query, setQuery] = useState('');
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');

  const load = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const data = scope === 'mine' ? await fetchDoodles(query) : await fetchPublicDoodles(query);
      setDoodles(data);
    } catch (err) {
      setError(err.message || 'Could not reach the server. Is the backend running on port 4000?');
    } finally {
      setLoading(false);
    }
  }, [scope, query]);

  useEffect(() => {
    load();
  }, [load]);

  const handleSave = async (dataUrl) => {
    setSaving(true);
    setError('');
    try {
      await saveDoodle('Untitled doodle', dataUrl, false);
      if (scope === 'mine') await load();
    } catch (err) {
      setError(err.message || 'Could not save that doodle.');
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async (id) => {
    const previous = doodles;
    setDoodles((prev) => prev.filter((d) => d.id !== id)); // optimistic update
    try {
      await deleteDoodle(id);
    } catch (err) {
      setError(err.message || 'Could not delete that doodle.');
      setDoodles(previous);
    }
  };

  const handleRename = async (id, title) => {
    const previous = doodles;
    setDoodles((prev) => prev.map((d) => (d.id === id ? { ...d, title } : d)));
    try {
      await updateDoodle(id, { title });
    } catch (err) {
      setError(err.message || 'Could not rename that doodle.');
      setDoodles(previous);
    }
  };

  const handleTogglePublic = async (id, isPublic) => {
    const previous = doodles;
    setDoodles((prev) => prev.map((d) => (d.id === id ? { ...d, isPublic } : d)));
    try {
      await updateDoodle(id, { isPublic });
    } catch (err) {
      setError(err.message || 'Could not update that doodle.');
      setDoodles(previous);
    }
  };

  return (
    <>
      <header>
        <div className="header-top">
          <span className="user-chip">signed in as <strong>{user.username}</strong></span>
          <button type="button" className="btn-link" onClick={logout}>Log out</button>
        </div>
        <h1>Doodle Gallery</h1>
        <p>draw something · pin it to the board</p>
      </header>
      <main>
        <DoodleCanvas onSave={handleSave} saving={saving} />
        <Gallery
          doodles={doodles}
          onDelete={handleDelete}
          onRename={handleRename}
          onTogglePublic={handleTogglePublic}
          loading={loading}
          error={error}
          scope={scope}
          onScopeChange={setScope}
          query={query}
          onQueryChange={setQuery}
        />
      </main>
      <footer>React · Node/Express · SQLite — a full-stack doodle gallery</footer>
    </>
  );
}

function Root() {
  const { user, checking } = useAuth();
  if (checking) return <div className="auth-wrap"><p className="board-sub">loading…</p></div>;
  return user ? <GalleryApp /> : <AuthPage />;
}

export default function App() {
  return (
    <AuthProvider>
      <Root />
    </AuthProvider>
  );
}
