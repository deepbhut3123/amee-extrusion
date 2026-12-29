import { useEffect, useId, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import Icon from './Icon';

export default function ActionIconButton({ icon, label, onClick }: {
  icon: 'edit' | 'delete';
  label: string;
  onClick: () => void;
}) {
  const button = useRef<HTMLButtonElement>(null);
  const tooltipId = useId();
  const [position, setPosition] = useState<{ top: number; left: number; below: boolean } | null>(null);

  useEffect(() => {
    if (!position) return;
    const hide = () => setPosition(null);
    window.addEventListener('scroll', hide, true);
    window.addEventListener('resize', hide);
    return () => { window.removeEventListener('scroll', hide, true); window.removeEventListener('resize', hide); };
  }, [position]);

  function showTooltip() {
    const rect = button.current?.getBoundingClientRect();
    if (rect) setPosition({ top: rect.top >= 52 ? rect.top - 8 : rect.bottom + 8, left: rect.left + rect.width / 2, below: rect.top < 52 });
  }

  return <>
    <button ref={button} type="button" className={`action-icon-button action-icon-${icon}`} aria-label={label} aria-describedby={position ? tooltipId : undefined} onClick={() => { setPosition(null); onClick(); }} onMouseEnter={showTooltip} onMouseLeave={() => setPosition(null)} onFocus={showTooltip} onBlur={() => setPosition(null)}><Icon name={icon} size={18} /></button>
    {position && createPortal(<span id={tooltipId} role="tooltip" className={`action-icon-tooltip${position.below ? ' is-below' : ''}`} style={{ top: position.top, left: position.left }}>{label}</span>, document.body)}
  </>;
}
