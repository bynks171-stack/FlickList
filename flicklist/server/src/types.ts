export interface Film {
    id: number;
    title: string;
    year: number;
    genre: string;
    director: string;
    synopsis: string;
    runtime: number;
    accent: string;
    emoji: string;
}

export type Status = 'watchlist' | 'watched';

export interface Entry {
    filmId: number;
    status: Status;
    rating: number | null;
    addedAt: string;
}
