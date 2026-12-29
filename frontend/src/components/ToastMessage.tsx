import { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';

function toastRegion() {
  let region = document.getElementById('app-toast-region');
  if (!region) {
    region = document.createElement('div');
    region.id = 'app-toast-region';
    region.className = 'toast-region';
    document.body.appendChild(region);
  }
  return region;
}

export default function ToastMessage({ message, tone, onDismiss }: {
  message: string;
  tone: 'success' | 'error';
  onDismiss: () => void;
}) {
  const [closing, setClosing] = useState(false);
  const onDismissRef = useRef(onDismiss);
  onDismissRef.current = onDismiss;

  useEffect(() => {
    if (!message) return;
    setClosing(false);
    const timer = window.setTimeout(() => setClosing(true), tone === 'error' ? 6500 : 4500);
    return () => window.clearTimeout(timer);
  }, [message, tone]);

  useEffect(() => {
    if (!closing) return;
    const timer = window.setTimeout(() => onDismissRef.current(), 180);
    return () => window.clearTimeout(timer);
  }, [closing]);

  if (!message) return null;
  return createPortal(<div className={`toast-message toast-${tone}`} data-closing={closing} role={tone === 'error' ? 'alert' : 'status'}>
    <span className="toast-icon" aria-hidden="true">{tone === 'success' ? '✓' : '!'}</span>
    <span className="toast-copy">{message}</span>
    <button type="button" className="toast-dismiss" aria-label="Dismiss notification" onClick={() => setClosing(true)}>×</button>
  </div>, toastRegion());
}
