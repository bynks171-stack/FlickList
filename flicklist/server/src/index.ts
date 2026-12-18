import { randomBytes } from 'node:crypto';
import { fileURLToPath } from 'node:url';
import { config } from 'dotenv';
import mongoose from 'mongoose';
import { createApp } from './app.js';

config({ path: fileURLToPath(new URL('../.env', import.meta.url)) });
const uri =
    process.env.MONGODB_URI
    ?? 'mongodb://127.0.0.1:27017/flicklist';
const port = Number(process.env.PORT ?? 3001);

if (!Number.isInteger(port) || port < 1 || port > 65535) {
    throw new Error('Invalid PORT');
}

const configuredSecret = process.env.JWT_SECRET;

if (!configuredSecret || configuredSecret.startsWith('replace-with-')) {
    if (process.env.NODE_ENV === 'production') {
        throw new Error(
            'Set a private JWT_SECRET (32+ characters) in server/.env'
        );
    }

    process.env.JWT_SECRET = randomBytes(32).toString('hex');
    console.warn(
        'No JWT_SECRET configured; generated a temporary development secret. '
        + 'You will need to sign in again after restarting the server.'
    );
} else if (configuredSecret.length < 32) {
    throw new Error(
        'JWT_SECRET must contain at least 32 characters'
    );
}

try {
    await mongoose.connect(uri, { serverSelectionTimeoutMS: 5000 });
    console.log('MongoDB connected');
} catch (error) {
    console.error(
        'Could not connect to MongoDB. Start the MongoDB service '
        + 'and check MONGODB_URI in server/.env.'
    );
    throw error;
}

createApp().listen(port, '127.0.0.1', () =>
    console.log(`API listening at http://127.0.0.1:${port}`)
);
