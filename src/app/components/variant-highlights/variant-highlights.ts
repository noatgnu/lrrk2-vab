import { Component, input, model } from '@angular/core';

let nextId = 0;

/**
 * List of highlighted variants or residues. Typing in the box previews a highlight; Enter or the add
 * button keeps it as a chip, and each chip can be removed on its own.
 */
@Component({
  selector: 'app-variant-highlights',
  styleUrl: './variant-highlights.scss',
  templateUrl: './variant-highlights.html',
})
export class VariantHighlights {
  readonly terms = model<string[]>([]);
  readonly query = model('');
  readonly matches = input(0);
  readonly termMatches = input<Record<string, number>>({});
  readonly suggestions = input<string[]>([]);

  protected readonly listId = `variant-highlight-options-${nextId++}`;

  /**
   * Updates the preview, and keeps a suggestion straight away when it was picked from the list
   * rather than typed.
   */
  protected onInput(event: Event): void {
    const field = event.target as HTMLInputElement;
    this.query.set(field.value);
    const picked = !(event instanceof InputEvent) || event.inputType === 'insertReplacementText';
    if (picked && this.suggestions().includes(field.value)) {
      this.add();
      field.value = '';
    }
  }

  /**
   * Keeps the typed text as a highlight, ignoring empty text and terms already in the list.
   */
  protected add(): void {
    const term = this.query().trim();
    if (!term) {
      return;
    }
    if (!this.terms().some((t) => t.toLowerCase() === term.toLowerCase())) {
      this.terms.update((terms) => [...terms, term]);
    }
    this.query.set('');
  }

  protected remove(term: string): void {
    this.terms.update((terms) => terms.filter((t) => t !== term));
  }

  protected clear(): void {
    this.terms.set([]);
    this.query.set('');
  }

  /**
   * Removes the last highlight when Backspace is pressed in an empty box.
   */
  protected removeLast(): void {
    if (!this.query() && this.terms().length) {
      this.terms.update((terms) => terms.slice(0, -1));
    }
  }
}
