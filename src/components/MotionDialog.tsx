import { useEffectEvent, useLayoutEffect, useRef, type ReactNode } from 'react';
import './MotionDialog.css';

interface Props {
  open: boolean;
  className: string;
  labelledBy: string;
  describedBy?: string;
  onDismiss: () => void;
  onExited: () => void;
  children: ReactNode;
}

/** Hold the native top layer, focus trap and scroll lock through the entire exit. */
export function MotionDialog({ open, className, labelledBy, describedBy, onDismiss, onExited, children }: Props) {
  const ref = useRef<HTMLDialogElement>(null);
  const backdropPress = useRef(false);
  const finish = useEffectEvent(onExited);

  useLayoutEffect(() => {
    const el = ref.current!;
    const trigger = document.activeElement;
    const overflow = document.body.style.overflow;
    const anchor = trigger instanceof HTMLElement && trigger.matches('button, a')
      ? trigger.getBoundingClientRect() : null;
    if (anchor && anchor.width && anchor.height) {
      const origin = (center: number, size: number) => Math.max(8, Math.min(92, center / size * 100));
      const x = origin(anchor.left + anchor.width / 2, window.innerWidth);
      const y = origin(anchor.top + anchor.height / 2, window.innerHeight);
      el.style.transformOrigin = `${x}% ${y}%`;
      el.style.setProperty('--pop-lift', `${(y - 50) * .38}px`);
    }
    document.body.style.overflow = 'hidden';
    el.showModal();
    return () => {
      el.close();
      document.body.style.overflow = overflow;
      if (trigger instanceof HTMLElement && trigger.isConnected) trigger.focus({ preventScroll: true });
    };
  }, []);

  useLayoutEffect(() => {
    const el = ref.current!;
    if (open && !el.dataset.closing) return;
    // Both Escape during entry and Forward during exit can reverse the motion.
    const { transform, opacity } = getComputedStyle(el);
    const { backgroundColor, backdropFilter } = getComputedStyle(el, '::backdrop');
    el.style.setProperty('--panel-from', transform);
    el.style.setProperty('--panel-alpha', opacity);
    el.style.setProperty('--veil-from', backgroundColor);
    el.style.setProperty('--blur-from', backdropFilter || 'blur(0px)');
    if (open) {
      delete el.dataset.closing;
      return;
    }
    el.dataset.closing = 'true';
    const exit = el.getAnimations?.().find(animation =>
      'animationName' in animation && animation.animationName === 'isle-dismiss');
    if (!exit) {
      finish();
      return;
    }
    let cancelled = false;
    const done = () => { if (!cancelled) finish(); };
    // A motion preference change can cancel the animation partway through.
    void exit.finished.then(done, done);
    return () => { cancelled = true; };
  }, [open]);

  return (
    <dialog
      ref={ref}
      className={`motion-dialog ${className}`}
      aria-labelledby={labelledBy}
      aria-describedby={describedBy}
      onCancel={event => {
        event.preventDefault();
        if (open) onDismiss();
      }}
      onPointerDown={event => {
        backdropPress.current = false;
        if (event.target !== event.currentTarget) return;
        const rect = event.currentTarget.getBoundingClientRect();
        backdropPress.current = event.clientX < rect.left || event.clientX >= rect.right ||
          event.clientY < rect.top || event.clientY >= rect.bottom;
      }}
      onClick={event => {
        if (open && backdropPress.current && event.target === event.currentTarget) onDismiss();
        backdropPress.current = false;
      }}
      onClickCapture={event => {
        if (!open) {
          event.preventDefault();
          event.stopPropagation();
        }
      }}
    >
      {children}
    </dialog>
  );
}
