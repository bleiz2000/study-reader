import { useEffect, useRef, type ReactNode } from 'react';
import { Icon } from './icons';
import type { Translate } from './i18n';

export function Dialog({ title, t, onClose, children }: {
  title: string; t: Translate; onClose: () => void; children: ReactNode;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const dialog = ref.current;
    const trigger = document.activeElement;
    dialog?.showModal();
    return () => {
      dialog?.close();
      if (trigger instanceof HTMLElement && trigger.isConnected) trigger.focus();
    };
  }, []);

  return <dialog ref={ref} aria-labelledby="dialog-title" onCancel={(event) => {
    event.preventDefault();
    onClose();
  }} onClick={(event) => { if (event.target === event.currentTarget) onClose(); }}>
    <section className="dialog-body">
      <header className="dialog-head">
        <h2 id="dialog-title">{title}</h2>
        <button type="button" className="icon-button" aria-label={t('close')} onClick={onClose}><Icon name="close" /></button>
      </header>
      {children}
    </section>
  </dialog>;
}
