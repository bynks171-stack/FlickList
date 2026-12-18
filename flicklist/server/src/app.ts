import express, {
    type Request,
    type Response,
    type NextFunction,
} from 'express';
import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import cookieParser from 'cookie-parser';
import mongoose from 'mongoose';
import { films } from './catalog.js';
import { User, Watchlist } from './models.js';

const COOKIE = 'flicklist_session';

function id(req: Request): mongoose.Types.ObjectId | null {
    try {
        const token = req.cookies?.[COOKIE];

        if (typeof token !== 'string') {
            return null;
        }

        const decoded = jwt.verify(token, secret()) as jwt.JwtPayload;

        return typeof decoded.sub === 'string'
            && mongoose.isValidObjectId(decoded.sub)
            ? new mongoose.Types.ObjectId(decoded.sub)
            : null;
    } catch {
        return null;
    }
}

function secret() {
    const value = process.env.JWT_SECRET;

    if (!value || value.length < 32) {
        throw new Error('JWT_SECRET must contain at least 32 characters');
    }

    return value;
}

function loginCookie(res: Response, userId: string) {
    res.cookie(
        COOKIE,
        jwt.sign({}, secret(), {
            subject: userId,
            expiresIn: '7d',
        }),
        {
            httpOnly: true,
            sameSite: 'strict',
            secure: process.env.NODE_ENV === 'production',
            maxAge: 7 * 24 * 60 * 60 * 1000,
            path: '/',
        }
    );
}

function auth(req: Request, res: Response, next: NextFunction) {
    const user = id(req);

    if (!user) {
        res.status(401).json({ error: 'Please sign in' });
        return;
    }

    res.locals.userId = user;
    next();
}

function validEmail(v: unknown): v is string {
    return typeof v === 'string'
        && v.length <= 254
        && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v);
}

export function createApp() {
    const app = express();
    app.disable('x-powered-by');
    app.use(express.json({ limit: '20kb' }));
    app.use(cookieParser());

    // Restrict browser writes to same-origin requests; Vite proxies /api in development.
    app.use('/api', (req, res, next) => {
        if (['POST', 'PATCH', 'DELETE', 'PUT'].includes(req.method)) {
            const origin = req.get('origin');
            const host = req.get('host');

            if (origin) {
                try {
                    if (
                        new URL(origin).host !== host
                        && !(
                            origin === 'http://localhost:5173'
                            || origin === 'http://127.0.0.1:5173'
                        )
                    ) {
                        res.status(403).json({ error: 'Origin not allowed' });
                        return;
                    }
                } catch {
                    res.status(403).json({ error: 'Invalid origin' });
                    return;
                }
            }
        }

        next();
    });

    app.post('/api/auth/register', async (req, res, next) => {
        try {
            const { name, email, password } = req.body ?? {};

            if (
                typeof name !== 'string'
                || !name.trim()
                || name.length > 60
                || !validEmail(email)
                || typeof password !== 'string'
                || password.length < 10
                || password.length > 128
            ) {
                res.status(400).json({
                    error:
                        'Enter a name, valid email and password '
                        + '(10–128 characters)',
                });
                return;
            }

            const normalized = email.trim().toLowerCase();

            if (await User.exists({ email: normalized })) {
                res.status(409).json({ error: 'Email already registered' });
                return;
            }

            const user = await User.create({
                name: name.trim(),
                email: normalized,
                passwordHash: await bcrypt.hash(password, 12),
            });

            loginCookie(res, String(user._id));
            res.status(201).json({
                id: user.id,
                name: user.get('name'),
                email: user.get('email'),
            });
        } catch (e) {
            next(e);
        }
    });

    app.post('/api/auth/login', async (req, res, next) => {
        try {
            const { email, password } = req.body ?? {};

            if (!validEmail(email) || typeof password !== 'string') {
                res.status(400).json({ error: 'Invalid credentials' });
                return;
            }

            const user = await User.findOne({
                email: email.trim().toLowerCase(),
            });

            if (
                !user
                || !await bcrypt.compare(
                    password,
                    String(user.get('passwordHash'))
                )
            ) {
                res.status(401).json({
                    error: 'Invalid email or password',
                });
                return;
            }

            loginCookie(res, user.id);
            res.json({
                id: user.id,
                name: user.get('name'),
                email: user.get('email'),
            });
        } catch (e) {
            next(e);
        }
    });

    app.post('/api/auth/logout', (_req, res) => {
        res.clearCookie(COOKIE, {
            httpOnly: true,
            sameSite: 'strict',
            secure: process.env.NODE_ENV === 'production',
            path: '/',
        });
        res.status(204).end();
    });

    app.get('/api/auth/me', async (req, res, next) => {
        try {
            const userId = id(req);
            const user = userId ? await User.findById(userId) : null;

            if (!user) {
                res.status(401).json({ error: 'Not signed in' });
                return;
            }

            res.json({
                id: user.id,
                name: user.get('name'),
                email: user.get('email'),
            });
        } catch (e) {
            next(e);
        }
    });

    app.get('/api/films', (_req, res) => res.json(films));

    app.get('/api/watchlist', auth, async (_req, res, next) => {
        try {
            const rows = await Watchlist.find({
                userId: res.locals.userId,
            })
                .sort({ addedAt: -1 })
                .lean();

            res.json(rows.map(e => ({
                filmId: e.filmId,
                status: e.status,
                rating: e.rating,
                addedAt: e.addedAt.toISOString(),
            })));
        } catch (e) {
            next(e);
        }
    });

    app.post('/api/watchlist', auth, async (req, res, next) => {
        try {
            const { filmId } = req.body ?? {};

            if (
                !Number.isInteger(filmId)
                || !films.some(f => f.id === filmId)
            ) {
                res.status(400).json({ error: 'Invalid film' });
                return;
            }

            const row = await Watchlist.findOneAndUpdate(
                { userId: res.locals.userId, filmId },
                {
                    $setOnInsert: {
                        status: 'watchlist',
                        rating: null,
                        addedAt: new Date(),
                    },
                },
                { upsert: true, new: true }
            );

            res.status(201).json(row);
        } catch (e) {
            next(e);
        }
    });

    app.patch('/api/watchlist/:id', auth, async (req, res, next) => {
        try {
            const filmId = Number(req.params.id);
            const body = req.body;

            if (
                !Number.isInteger(filmId)
                || !body
                || typeof body !== 'object'
                || Array.isArray(body)
                || Object.keys(body).length === 0
                || Object.keys(body).some(
                    k => !['status', 'rating'].includes(k)
                )
                || (
                    'status' in body
                    && !['watchlist', 'watched'].includes(body.status)
                )
                || (
                    'rating' in body
                    && body.rating !== null
                    && (
                        !Number.isInteger(body.rating)
                        || body.rating < 1
                        || body.rating > 5
                    )
                )
            ) {
                res.status(400).json({
                    error: 'Invalid status or rating',
                });
                return;
            }

            const row = await Watchlist.findOneAndUpdate(
                { userId: res.locals.userId, filmId },
                { $set: body },
                { new: true, runValidators: true }
            );

            if (!row) {
                res.status(404).json({ error: 'Not found' });
                return;
            }

            res.json(row);
        } catch (e) {
            next(e);
        }
    });

    app.delete('/api/watchlist/:id', auth, async (req, res, next) => {
        try {
            const filmId = Number(req.params.id);

            if (!Number.isInteger(filmId)) {
                res.status(400).json({ error: 'Invalid ID' });
                return;
            }

            const result = await Watchlist.deleteOne({
                userId: res.locals.userId,
                filmId,
            });

            if (!result.deletedCount) {
                res.status(404).json({ error: 'Not found' });
                return;
            }

            res.status(204).end();
        } catch (e) {
            next(e);
        }
    });

    app.get('/api/stats', auth, async (_req, res, next) => {
        try {
            const userId = res.locals.userId;
            const [summary] = await Watchlist.aggregate([
                { $match: { userId } },
                {
                    $group: {
                        _id: null,
                        total: { $sum: 1 },
                        watched: {
                            $sum: {
                                $cond: [
                                    { $eq: ['$status', 'watched'] },
                                    1,
                                    0,
                                ],
                            },
                        },
                        averageRating: { $avg: '$rating' },
                    },
                },
            ]);
            const counts = await Watchlist.aggregate([
                { $match: { userId } },
                {
                    $group: {
                        _id: '$filmId',
                        count: { $sum: 1 },
                    },
                },
            ]);
            const genres = new Map<string, number>();

            for (const row of counts) {
                const film = films.find(f => f.id === row._id);

                if (film) {
                    genres.set(
                        film.genre,
                        (genres.get(film.genre) ?? 0) + row.count
                    );
                }
            }

            res.json({
                total: summary?.total ?? 0,
                watched: summary?.watched ?? 0,
                averageRating: summary?.averageRating ?? null,
                byGenre: [...genres]
                    .map(([genre, count]) => ({ genre, count }))
                    .sort((a, b) => b.count - a.count),
            });
        } catch (e) {
            next(e);
        }
    });

    app.use((
        error: unknown,
        _req: Request,
        res: Response,
        _next: NextFunction
    ) => {
        console.error(error);

        if ((error as { code?: number }).code === 11000) {
            res.status(409).json({ error: 'Already exists' });
            return;
        }

        res.status(500).json({
            error: 'Server error. Please try again.',
        });
    });

    return app;
}
