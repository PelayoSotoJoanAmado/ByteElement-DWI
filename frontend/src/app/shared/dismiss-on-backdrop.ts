import { Directive, ElementRef, inject, input, output } from '@angular/core';

@Directive({
  selector: 'dialog[appDismissOnBackdrop]',
  host: {
    '(pointerdown)': 'startPointer($event)',
    '(pointercancel)': 'resetPointer()',
    '(click)': 'dismiss($event)',
  },
})
export class DismissOnBackdrop {
  readonly appDismissOnBackdrop = input(true);
  readonly backdropDismiss = output<void>();
  private readonly dialog = inject<ElementRef<HTMLDialogElement>>(ElementRef).nativeElement;
  private startedOutside = false;

  startPointer(event: PointerEvent): void {
    this.startedOutside = event.button === 0 && this.outside(event);
  }

  resetPointer(): void {
    this.startedOutside = false;
  }

  dismiss(event: MouseEvent): void {
    const shouldClose = this.startedOutside && this.outside(event);
    this.resetPointer();
    if (!this.appDismissOnBackdrop() || !this.dialog.open || !shouldClose) return;
    // Conserva los manejadores de cancelación que ya usa Escape.
    if (!this.dialog.dispatchEvent(new Event('cancel', { cancelable: true }))) return;
    this.backdropDismiss.emit();
    if (this.dialog.open) this.dialog.close();
  }

  private outside(event: MouseEvent): boolean {
    if (event.target !== this.dialog) return false;
    const bounds = this.dialog.getBoundingClientRect();
    return (
      event.clientX < bounds.left ||
      event.clientX > bounds.right ||
      event.clientY < bounds.top ||
      event.clientY > bounds.bottom
    );
  }
}
