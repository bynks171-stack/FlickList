import mongoose, { Schema } from 'mongoose';

export const User = mongoose.model(
    'User',
    new Schema(
        {
            name: {
                type: String,
                required: true,
                trim: true,
                maxlength: 60,
            },
            email: {
                type: String,
                required: true,
                unique: true,
                lowercase: true,
                trim: true,
            },
            passwordHash: {
                type: String,
                required: true,
            },
        },
        { timestamps: true }
    )
);

const entrySchema = new Schema({
    userId: {
        type: Schema.Types.ObjectId,
        ref: 'User',
        required: true,
        index: true,
    },
    filmId: {
        type: Number,
        required: true,
    },
    status: {
        type: String,
        enum: ['watchlist', 'watched'],
        default: 'watchlist',
    },
    rating: {
        type: Number,
        min: 1,
        max: 5,
        default: null,
    },
    addedAt: {
        type: Date,
        default: Date.now,
    },
});

entrySchema.index({ userId: 1, filmId: 1 }, { unique: true });
export const Watchlist = mongoose.model('Watchlist', entrySchema);
