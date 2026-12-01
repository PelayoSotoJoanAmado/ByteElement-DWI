import { Component } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { DismissOnBackdrop } from './dismiss-on-backdrop';

@Component({
  imports: [DismissOnBackdrop],
  template:
    '<dialog [appDismissOnBackdrop]="enabled" (backdropDismiss)="dismissed = dismissed + 1"><button>Contenido</button></dialog>',
})
class Host {
  enabled = true;
  dismissed = 0;
}

describe('DismissOnBackdrop', () => {
  function setup() {
    const fixture = TestBed.createComponent(Host);
    fixture.detectChanges();
    const dialog = fixture.nativeElement.querySelector('dialog') as HTMLDialogElement;
    dialog.open = true;
    dialog.close = vi.fn(() => {
      dialog.open = false;
    });
    vi.spyOn(dialog, 'getBoundingClientRect').mockReturnValue({
      left: 100,
      right: 400,
      top: 100,
      bottom: 500,
    } as DOMRect);
    const event = (type: string, x: number, y: number) =>
      dialog.dispatchEvent(
        new MouseEvent(type, { bubbles: true, clientX: x, clientY: y, button: 0 }),
      );
    return { fixture, dialog, event };
  }

  it('closes on a backdrop click and invokes the existing cancellation cleanup', () => {
    const { fixture, dialog, event } = setup();
    const cancel = vi.fn();
    dialog.addEventListener('cancel', cancel);
    event('pointerdown', 20, 20);
    event('click', 20, 20);
    expect(dialog.open).toBe(false);
    expect(fixture.componentInstance.dismissed).toBe(1);
    expect(cancel).toHaveBeenCalledOnce();
  });
  it('keeps content and dialog padding clicks open', () => {
    const { dialog, event } = setup();
    event('pointerdown', 110, 110);
    event('click', 110, 110);
    dialog.querySelector('button')!.click();
    expect(dialog.close).not.toHaveBeenCalled();
  });
  it('does not dismiss when a drag starts inside or ends inside', () => {
    const { dialog, event } = setup();
    event('pointerdown', 200, 200);
    event('click', 20, 20);
    event('pointerdown', 20, 20);
    event('click', 200, 200);
    expect(dialog.close).not.toHaveBeenCalled();
  });
  it('respects canceled close requests and disabled dismissal', () => {
    const { fixture, dialog, event } = setup();
    const prevent = (e: Event) => e.preventDefault();
    dialog.addEventListener('cancel', prevent);
    event('pointerdown', 20, 20);
    event('click', 20, 20);
    expect(dialog.close).not.toHaveBeenCalled();
    dialog.removeEventListener('cancel', prevent);
    fixture.componentInstance.enabled = false;
    fixture.detectChanges();
    event('pointerdown', 20, 20);
    event('click', 20, 20);
    expect(dialog.close).not.toHaveBeenCalled();
  });
});
