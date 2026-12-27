import { Children, Component, createElement, createRef, isValidElement, type CSSProperties, type ReactNode } from 'react';

interface Props {
  children: ReactNode;
  as?: 'div' | 'ul' | 'ol' | 'tbody' | 'tr';
  className?: string;
  style?: CSSProperties;
  'aria-label'?: string;
  focusTarget?: string;
}

type Position = { rect: DOMRect; radius?: string };
type Snapshot = { before: Map<string, Position>; keys: string[]; start: number; focus?: HTMLElement | null } | null;

function childKeys(children: ReactNode) {
  const keys: string[] = [];
  Children.forEach(children, child => {
    if (isValidElement(child)) keys.push(String(child.key ?? keys.length));
  });
  return keys;
}

function canAnimate() {
  return typeof Element.prototype.animate === 'function' && !document.hidden &&
    !window.matchMedia('(prefers-reduced-motion: reduce)').matches;
}

function inView(rect: DOMRect) {
  return rect.width && rect.height && rect.bottom > 0 && rect.top < innerHeight && rect.right > 0 && rect.left < innerWidth;
}

// Each keyed child renders one element. Snapshot only structural changes,
// never edits to the text or value of an existing field.
export class AdminMotionGroup extends Component<Props, object, Snapshot> {
  private container = createRef<HTMLElement>();
  private active = new Set<Animation>();

  getSnapshotBeforeUpdate(previous: Props): Snapshot {
    const keys = childKeys(this.props.children);
    const oldKeys = childKeys(previous.children);
    let start = 0;
    while (start < keys.length && keys[start] === oldKeys[start]) start++;
    if (start === keys.length && start === oldKeys.length) return null;
    const container = this.container.current;
    if (!container || container.children.length !== oldKeys.length) return null;
    const focus = this.props.focusTarget && container.contains(document.activeElement) &&
      document.activeElement?.matches(':focus-visible')
      ? container.parentElement?.querySelector<HTMLElement>(this.props.focusTarget) : null;
    const before = new Map<string, Position>();
    if (!canAnimate()) return { before, keys: [], start: 0, focus };
    // A column operation updates every row. Skip work for offscreen cells.
    if (this.props.as === 'tr' && !inView(container.getBoundingClientRect())) return null;
    const kept = new Set(keys);
    for (let i = start; i < oldKeys.length; i++) {
      const key = oldKeys[i];
      const node = container.children[i] as HTMLElement;
      if (node) before.set(key, {
        rect: node.getBoundingClientRect(),
        radius: kept.has(key) ? undefined : getComputedStyle(node).borderRadius,
      });
    }
    return { before, keys, start, focus };
  }

  private play(node: HTMLElement, frames: Keyframe[], id: string, duration: number, done?: () => void) {
    const animation = node.animate(frames, { id, duration, easing: 'cubic-bezier(.2,.8,.2,1)' });
    this.active.add(animation);
    const finish = () => { this.active.delete(animation); done?.(); };
    void animation.finished.then(finish, finish);
  }

  private leave({ rect, radius }: Position) {
    const host = this.container.current?.closest('.admin-body');
    if (!host || !inView(rect)) return;
    // Keep only a fading outline. No old content, duplicate IDs or controls
    // remain in the form, even if the user saves again during the animation.
    const ghost = document.createElement('div');
    ghost.inert = true;
    ghost.setAttribute('aria-hidden', 'true');
    ghost.className = 'admin-motion-exit';
    Object.assign(ghost.style, {
      top: rect.top + 'px', left: rect.left + 'px', width: rect.width + 'px', height: rect.height + 'px',
      borderRadius: radius,
    });
    host.append(ghost);
    this.play(ghost, [{ opacity: .8 }, { opacity: 0, translate: '0 -4px', scale: '.98' }], 'admin-exit', 145, () => ghost.remove());
  }

  componentDidUpdate(_prev: Props, _state: object, snapshot: Snapshot) {
    const container = this.container.current;
    if (!snapshot || !container) return;
    const { before, keys, start, focus } = snapshot;
    if (focus?.isConnected && document.activeElement === document.body) focus.focus({ preventScroll: true });
    this.cancelAnimations();
    if (container.children.length !== keys.length) return;
    const current = keys.slice(start).map((key, i) => {
      const node = container.children[start + i] as HTMLElement;
      return { node, key, rect: node.getBoundingClientRect() };
    });
    current.forEach(({ node, rect, key }) => {
      const previous = before.get(key);
      before.delete(key);
      if (!previous) {
        if (inView(rect)) this.play(node, [{ opacity: 0, translate: '0 7px' }, { opacity: 1, translate: 'none' }], 'admin-enter', 190);
      } else if (inView(rect) || inView(previous.rect)) {
        const x = previous.rect.left - rect.left;
        const y = previous.rect.top - rect.top;
        if (Math.abs(x) + Math.abs(y) > 1) {
          this.play(node, [{ translate: x + 'px ' + y + 'px' }, { translate: 'none' }], 'admin-move', 210);
        }
      }
    });
    before.forEach(pos => this.leave(pos));
  }

  private cancelAnimations() {
    this.active.forEach(animation => animation.cancel());
    this.active.clear();
  }

  componentWillUnmount() {
    this.cancelAnimations();
  }

  render() {
    const { as = 'div', className, children, style } = this.props;
    return createElement(as, {
      ref: this.container, className: className ?? (as === 'div' ? 'admin-motion-flow' : undefined),
      'aria-label': this.props['aria-label'], style,
    }, children);
  }
}
