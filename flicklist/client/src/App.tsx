import { useEffect, useMemo, useState } from 'react';
import type React from 'react';
import { api, type User, type Stats } from './api';
import type { Film, Entry, Status } from './types';

type Page = 'browse' | 'watchlist' | 'stats';

export default function App() {
    const [user, setUser] = useState<User | null>(null);
    const [mode, setMode] = useState<'login' | 'register'>('login');
    const [name, setName] = useState('');
    const [email, setEmail] = useState('');
    const [password, setPassword] = useState('');
    const [films, setFilms] = useState<Film[]>([]);
    const [entries, setEntries] = useState<Entry[]>([]);
    const [stats, setStats] = useState<Stats | null>(null);
    const [page, setPage] = useState<Page>('browse');
    const [search, setSearch] = useState('');
    const [genre, setGenre] = useState('All');
    const [status, setStatus] = useState('All');
    const [sort, setSort] = useState('title');
    const [error, setError] = useState('');
    const [busy, setBusy] = useState(false);
    const [ready, setReady] = useState(false);

    async function load() {
        const [f, e, st] = await Promise.all([
            api.films(),
            api.watchlist(),
            api.stats(),
        ]);
        setFilms(f);
        setEntries(e);
        setStats(st);
    }

    useEffect(() => {
        (async () => {
            try {
                const u = await api.me();
                setUser(u);
                await load();
            } catch {
                try {
                    setFilms(await api.films());
                } catch {
                    setError(
                        'Cannot reach the server. Make sure MongoDB and the app are running.'
                    );
                }
            } finally {
                setReady(true);
            }
        })();
    }, []);

    async function submit(e: React.FormEvent) {
        e.preventDefault();
        setError('');
        setBusy(true);

        try {
            const u =
                mode === 'login'
                    ? await api.login(email, password)
                    : await api.register(name, email, password);
            setUser(u);
            setPassword('');
            await load();
        } catch (err) {
            setError(message(err));
        } finally {
            setBusy(false);
        }
    }

    async function change(operation: () => Promise<unknown>) {
        setBusy(true);
        setError('');

        try {
            await operation();
            await load();
        } catch (err) {
            setError(message(err));
        } finally {
            setBusy(false);
        }
    }

    async function logout() {
        await change(async () => {
            await api.logout();
            setUser(null);
            setEntries([]);
            setStats(null);
            setPage('browse');
        });
    }

    const entryMap = useMemo(
        () => new Map(entries.map(e => [e.filmId, e])),
        [entries]
    );
    const genres = ['All', ...new Set(films.map(f => f.genre))];

    const shown = useMemo(() => {
        let list = films.filter(
            f =>
                (page !== 'watchlist' || entryMap.has(f.id))
                && (genre === 'All' || f.genre === genre)
                && `${f.title} ${f.director}`
                    .toLowerCase()
                    .includes(search.toLowerCase())
                && (
                    page !== 'watchlist'
                    || status === 'All'
                    || entryMap.get(f.id)?.status === status
                )
        );

        if (page === 'watchlist') {
            list = [...list].sort((a, b) =>
                sort === 'year'
                    ? b.year - a.year
                    : sort === 'rating'
                        ? (entryMap.get(b.id)?.rating ?? 0)
                            - (entryMap.get(a.id)?.rating ?? 0)
                        : sort === 'recent'
                            ? (entryMap.get(b.id)?.addedAt ?? '')
                                .localeCompare(entryMap.get(a.id)?.addedAt ?? '')
                            : a.title.localeCompare(b.title)
            );
        }

        return list;
    }, [films, entryMap, page, genre, search, status, sort]);

    if (!ready) {
        return (
            <main className="shell">
                <p>Loading FlickList...</p>
            </main>
        );
    }

    if (!user) {
        return (
            <main className="auth">
                <div className="auth-panel">
                    <p className="eyebrow">YOUR PERSONAL MOVIE WATCHLIST</p>
                    <h1>FlickList</h1>
                    <p>
                        Browse British films, save favourites and keep track of what
                        you've watched.
                    </p>
                    <div className="tabs">
                        <button
                            className={mode === 'login' ? 'selected' : ''}
                            onClick={() => setMode('login')}
                        >
                            Sign in
                        </button>
                        <button
                            className={mode === 'register' ? 'selected' : ''}
                            onClick={() => setMode('register')}
                        >
                            Create account
                        </button>
                    </div>
                    <form onSubmit={e => void submit(e)}>
                        {mode === 'register' && (
                            <label>
                                Name
                                <input
                                    required
                                    maxLength={60}
                                    value={name}
                                    onChange={e => setName(e.target.value)}
                                />
                            </label>
                        )}
                        <label>
                            Email
                            <input
                                type="email"
                                required
                                value={email}
                                onChange={e => setEmail(e.target.value)}
                            />
                        </label>
                        <label>
                            Password
                            <input
                                type="password"
                                required
                                minLength={mode === 'register' ? 10 : 1}
                                value={password}
                                onChange={e => setPassword(e.target.value)}
                            />
                        </label>
                        {error && (
                            <p className="error" role="alert">
                                {error}
                            </p>
                        )}
                        <button className="primary" disabled={busy}>
                            {mode === 'login' ? 'Sign in' : 'Create account'}
                        </button>
                    </form>
                    <p className="muted">
                        Local demo using MongoDB. No movie API or external film account
                        required.
                    </p>
                </div>
            </main>
        );
    }

    return (
        <div className="shell">
            <header className="header">
                <div>
                    <h1>FlickList</h1>
                    <p>Your personal film collection</p>
                </div>
                <div className="account">
                    <span>Signed in as {user.name}</span>
                    <button onClick={() => void logout()} disabled={busy}>
                        Sign out
                    </button>
                </div>
            </header>

            <nav className="navigation" aria-label="Main navigation">
                <button
                    className={page === 'browse' ? 'active' : ''}
                    onClick={() => setPage('browse')}
                >
                    Browse films
                </button>
                <button
                    className={page === 'watchlist' ? 'active' : ''}
                    onClick={() => setPage('watchlist')}
                >
                    My watchlist ({entries.length})
                </button>
                <button
                    className={page === 'stats' ? 'active' : ''}
                    onClick={() => setPage('stats')}
                >
                    Statistics
                </button>
            </nav>

            {error && (
                <div className="error" role="alert">
                    {error}
                </div>
            )}

            {page === 'stats' ? (
                <section>
                    <h2>Your statistics</h2>
                    <div className="stats">
                        <div>
                            <strong>{stats?.total ?? 0}</strong>
                            <span>Saved films</span>
                        </div>
                        <div>
                            <strong>{stats?.watched ?? 0}</strong>
                            <span>Watched</span>
                        </div>
                        <div>
                            <strong>{stats?.averageRating?.toFixed(1) ?? '—'}</strong>
                            <span>Average rating</span>
                        </div>
                    </div>
                    <h3>Films by genre</h3>
                    {stats?.byGenre.length ? (
                        <ul className="genre-list">
                            {stats.byGenre.map(g => (
                                <li key={g.genre}>
                                    {g.genre}: {g.count}
                                </li>
                            ))}
                        </ul>
                    ) : (
                        <p>No saved films yet.</p>
                    )}
                </section>
            ) : (
                <section>
                    <div className="section-top">
                        <div>
                            <h2>
                                {page === 'browse'
                                    ? 'Browse British films'
                                    : 'My watchlist'}
                            </h2>
                            <p>
                                {page === 'browse'
                                    ? 'Choose from a small collection of films.'
                                    : 'Manage and rate the films you have saved.'}
                            </p>
                        </div>
                    </div>

                    <div className="filters">
                        <label>
                            Search
                            <input
                                value={search}
                                onChange={e => setSearch(e.target.value)}
                                placeholder="Title or director"
                            />
                        </label>
                        <label>
                            Genre
                            <select
                                value={genre}
                                onChange={e => setGenre(e.target.value)}
                            >
                                {genres.map(g => (
                                    <option key={g}>{g}</option>
                                ))}
                            </select>
                        </label>
                        {page === 'watchlist' && (
                            <>
                                <label>
                                    Status
                                    <select
                                        value={status}
                                        onChange={e => setStatus(e.target.value)}
                                    >
                                        <option>All</option>
                                        <option value="watchlist">To watch</option>
                                        <option value="watched">Watched</option>
                                    </select>
                                </label>
                                <label>
                                    Sort
                                    <select
                                        value={sort}
                                        onChange={e => setSort(e.target.value)}
                                    >
                                        <option value="title">Title</option>
                                        <option value="recent">Recently added</option>
                                        <option value="year">Year</option>
                                        <option value="rating">Rating</option>
                                    </select>
                                </label>
                            </>
                        )}
                    </div>

                    <div className="film-grid">
                        {shown.map(f => {
                            const entry = entryMap.get(f.id);

                            return (
                                <article className="film" key={f.id}>
                                    <div className="film-top">
                                        <span className="genre">{f.genre}</span>
                                        <span>{f.year}</span>
                                    </div>
                                    <h3>{f.title}</h3>
                                    <p className="director">
                                        Directed by {f.director} · {f.runtime} min
                                    </p>
                                    <p className="description">{f.synopsis}</p>
                                    {entry ? (
                                        <div className="controls">
                                            <label>
                                                Status
                                                <select
                                                    disabled={busy}
                                                    value={entry.status}
                                                    onChange={e =>
                                                        void change(() =>
                                                            api.update(f.id, {
                                                                status:
                                                                    e.target
                                                                        .value as Status,
                                                            })
                                                        )
                                                    }
                                                >
                                                    <option value="watchlist">
                                                        To watch
                                                    </option>
                                                    <option value="watched">
                                                        Watched
                                                    </option>
                                                </select>
                                            </label>
                                            <label>
                                                Rating
                                                <select
                                                    disabled={busy}
                                                    value={entry.rating ?? 0}
                                                    onChange={e =>
                                                        void change(() =>
                                                            api.update(f.id, {
                                                                rating:
                                                                    Number(
                                                                        e.target.value
                                                                    ) || null,
                                                            })
                                                        )
                                                    }
                                                >
                                                    <option value={0}>
                                                        Not rated
                                                    </option>
                                                    {[1, 2, 3, 4, 5].map(n => (
                                                        <option key={n} value={n}>
                                                            {n}/5
                                                        </option>
                                                    ))}
                                                </select>
                                            </label>
                                            <button
                                                className="text-button"
                                                disabled={busy}
                                                onClick={() =>
                                                    void change(() =>
                                                        api.remove(f.id)
                                                    )
                                                }
                                            >
                                                Remove
                                            </button>
                                        </div>
                                    ) : (
                                        <button
                                            className="primary"
                                            disabled={busy}
                                            onClick={() =>
                                                void change(() =>
                                                    api.add(f.id)
                                                )
                                            }
                                        >
                                            Add to watchlist
                                        </button>
                                    )}
                                </article>
                            );
                        })}
                    </div>
                    {shown.length === 0 && (
                        <p className="empty">No films match your filters.</p>
                    )}
                </section>
            )}

            <footer>
                FlickList · A simple React, TypeScript and MongoDB project
            </footer>
        </div>
    );
}

function message(e: unknown) {
    return e instanceof Error ? e.message : 'Something went wrong';
}
