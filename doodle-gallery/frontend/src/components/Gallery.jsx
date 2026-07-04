import { useState } from 'react';

// Deterministic little tilt per card, derived from its id, so cards
// don't jitter to a new angle on every re-render.
const rotationFor = (id) => (((id * 37) % 7) - 3).toFixed(1);

function Card({ d, mine, onDelete, onRename, onTogglePublic }) {
  const [editing, setEditing] = useState(false);
  const [title, setTitle] = useState(d.title);

  const commitRename = () => {
    setEditing(false);
    const trimmed = title.trim();
    if (trimmed && trimmed !== d.title) onRename(d.id, trimmed);
    else setTitle(d.title);
  };

  return (
    <div className="card" style={{ transform: `rotate(${rotationFor(d.id)}deg)` }}>
      <div className="pin" />
      <img src={d.url} alt={d.title} />

      {editing ? (
        <input
          className="title-edit"
          value={title}
          autoFocus
          onChange={(e) => setTitle(e.target.value)}
          onBlur={commitRename}
          onKeyDown={(e) => {
            if (e.key === 'Enter') commitRename();
            if (e.key === 'Escape') {
              setTitle(d.title);
              setEditing(false);
            }
          }}
        />
      ) : (
        <p className={`card-title ${mine ? 'editable' : ''}`} onClick={() => mine && setEditing(true)}>
          {d.title}
        </p>
      )}

      {!mine && d.owner && <p className="card-owner">by {d.owner}</p>}

      <div className="card-footer">
        <span className="card-date">
          {new Date(d.createdAt).toLocaleDateString(undefined, { month: 'short', day: 'numeric' })}
        </span>
        <div className="card-actions">
          {mine && (
            <button
              type="button"
              className={`visibility-btn ${d.isPublic ? 'active' : ''}`}
              onClick={() => onTogglePublic(d.id, !d.isPublic)}
              aria-label={d.isPublic ? 'Make private' : 'Make public'}
              title={d.isPublic ? 'Public — click to make private' : 'Private — click to make public'}
            >
              {d.isPublic ? '🌐' : '🔒'}
            </button>
          )}
          <a href={d.url} download={`${d.title}.png`} aria-label="Download doodle">
            ↓
          </a>
          {mine && (
            <button type="button" onClick={() => onDelete(d.id)} aria-label="Remove doodle">
              ×
            </button>
          )}
        </div>
      </div>
    </div>
  );
}

export default function Gallery({
  doodles,
  onDelete,
  onRename,
  onTogglePublic,
  loading,
  error,
  scope,
  onScopeChange,
  query,
  onQueryChange
}) {
  return (
    <section className="board">
      <div className="board-head">
        <div>
          <p className="board-title">the board</p>
          <p className="board-sub">// {scope === 'mine' ? 'MY_DOODLES' : 'PUBLIC_FEED'} {loading ? '(loading…)' : `(${doodles.length})`}</p>
        </div>
        <div className="scope-toggle">
          <button
            type="button"
            className={`btn small ${scope === 'mine' ? 'active' : ''}`}
            onClick={() => onScopeChange('mine')}
          >
            My board
          </button>
          <button
            type="button"
            className={`btn small ${scope === 'public' ? 'active' : ''}`}
            onClick={() => onScopeChange('public')}
          >
            Public feed
          </button>
        </div>
      </div>

      <input
        type="search"
        className="search-box"
        placeholder="search by title…"
        value={query}
        onChange={(e) => onQueryChange(e.target.value)}
      />

      {error && <p className="error-text">{error}</p>}

      <div className="grid">
        {doodles.length === 0 && !loading && (
          <div className="empty">
            {scope === 'mine' ? (
              <>
                <p>Nothing pinned yet</p>
                <p>Draw on the left and hit "Pin to board".</p>
              </>
            ) : (
              <>
                <p>No public doodles yet</p>
                <p>Mark one of yours public (🔒 → 🌐) to show up here.</p>
              </>
            )}
          </div>
        )}

        {doodles.map((d) => (
          <Card
            key={d.id}
            d={d}
            mine={scope === 'mine'}
            onDelete={onDelete}
            onRename={onRename}
            onTogglePublic={onTogglePublic}
          />
        ))}
      </div>
    </section>
  );
}
