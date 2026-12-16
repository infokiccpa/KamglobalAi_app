import { useState } from 'react';
import { Camera } from 'lucide-react';
import { adminRequest, saveSession, useSession } from './session';
import { ErrorNote } from './AdminUi';

const SIDE = 256;

// The middle square of the picture, shrunk, so a phone photo of several MB is sent as a few KB.
const shrink = async (file) => {
    const image = await createImageBitmap(file);
    const side = Math.min(image.width, image.height);
    const canvas = document.createElement('canvas');
    canvas.width = SIDE;
    canvas.height = SIDE;
    const draw = canvas.getContext('2d');
    // JPEG has no transparency; without this a clear background turns black.
    draw.fillStyle = '#fff';
    draw.fillRect(0, 0, SIDE, SIDE);
    draw.drawImage(image, (image.width - side) / 2, (image.height - side) / 2, side, side, 0, 0, SIDE, SIDE);
    return canvas.toDataURL('image/jpeg', 0.85);
};

const PhotoPicker = ({ user }) => {
    const session = useSession();
    const [busy, setBusy] = useState(false);
    const [error, setError] = useState('');

    const save = async (task) => {
        setError('');
        setBusy(true);
        try {
            const photo = await task();
            saveSession({ ...session, user: { ...session.user, photo } });
        } catch (err) {
            setError(err.message);
        } finally {
            setBusy(false);
        }
    };

    const choose = (e) => {
        const file = e.target.files[0];
        e.target.value = '';
        if (!file) return;
        save(async () => {
            const photo = await shrink(file).catch(() => { throw new Error('This file could not be read as a picture. Use JPG, PNG or WebP.'); });
            await adminRequest('/api/auth/photo', { method: 'PUT', body: { photo } });
            return photo;
        });
    };

    const remove = () => save(async () => {
        await adminRequest('/api/auth/photo', { method: 'DELETE' });
        return '';
    });

    return (
        <>
            <div className="adm-photo">
                <label className="adm-btn">
                    <Camera size={16} aria-hidden="true" /> {user.photo ? 'Change picture' : 'Upload picture'}
                    <input type="file" accept="image/jpeg,image/png,image/webp" disabled={busy} onChange={choose} />
                </label>
                {user.photo && <button type="button" className="adm-btn" disabled={busy} onClick={remove}>Remove</button>}
            </div>
            <ErrorNote>{error}</ErrorNote>
        </>
    );
};

export default PhotoPicker;
