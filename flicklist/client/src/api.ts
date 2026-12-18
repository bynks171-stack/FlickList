import type { Film, Entry, Status } from './types';

export interface User {
    id: string;
    name: string;
    email: string;
}

export interface Stats {
    total: number;
    watched: number;
    averageRating: number | null;
    byGenre: { genre: string; count: number }[];
}

async function request<T>(url: string, options?: RequestInit): Promise<T> {
    const response = await fetch(url, {
        credentials: 'same-origin',
        ...options,
        headers: {
            'Content-Type': 'application/json',
            ...options?.headers,
        },
    });

    if (!response.ok) {
        let error = `Request failed (${response.status})`;

        try {
            const json = await response.json() as { error?: string };
            error = json.error ?? error;
        } catch {
        }

        throw new Error(error);
    }

    return response.status === 204
        ? undefined as T
        : await response.json() as T;
}

const post = (body: object) => ({ method: 'POST', body: JSON.stringify(body) });

export const api = {
    films: () => request<Film[]>('/api/films'),
    me: () => request<User>('/api/auth/me'),
    register: (name: string, email: string, password: string) =>
        request<User>('/api/auth/register', post({ name, email, password })),
    login: (email: string, password: string) =>
        request<User>('/api/auth/login', post({ email, password })),
    logout: () =>
        request<void>('/api/auth/logout', { method: 'POST' }),
    watchlist: () => request<Entry[]>('/api/watchlist'),
    stats: () => request<Stats>('/api/stats'),
    add: (filmId: number) =>
        request<Entry>('/api/watchlist', post({ filmId })),
    update: (
        filmId: number,
        patch: { status?: Status; rating?: number | null }
    ) =>
        request<Entry>(`/api/watchlist/${filmId}`, {
            method: 'PATCH',
            body: JSON.stringify(patch),
        }),
    remove: (filmId: number) =>
        request<void>(`/api/watchlist/${filmId}`, { method: 'DELETE' }),
};
