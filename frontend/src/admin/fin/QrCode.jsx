import { useEffect, useState } from 'react';

// The e-invoice QR code. The library is only fetched when an invoice has one.
const QrCode = ({ text }) => {
    const [src, setSrc] = useState('');
    useEffect(() => {
        let live = true;
        import('qrcode').then((lib) => lib.toDataURL(text, { margin: 1, width: 180 })).then((url) => live && setSrc(url)).catch(() => {});
        return () => { live = false; };
    }, [text]);
    return src ? <img className="fin-qr" src={src} width="180" height="180" alt="E-invoice QR code" /> : null;
};

export default QrCode;
