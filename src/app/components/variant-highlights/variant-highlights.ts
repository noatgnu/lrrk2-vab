import { Component, computed, ElementRef, input, model, signal, viewChild } from '@angular/core';
import { matchesQuery } from '../../models/variant-search';

const MAX_OPTIONS = 10;

let nextId = 0;

/**
 * A variant offered in the highlight dropdown, with a short description shown beside its name.
 */
export interface HighlightOption {
  variant: string;
  residues: number[];
  detail: string;
}

/**
 * One row of the dropdown: either the typed text itself, highlighting every variant it matches,
 * or a single variant.
 */
export interface DropdownItem {
  term: string;
  label: string;
  detail: string;
}

/**
 * List of highlighted variants or residues. Typing narrows a dropdown of matching variants without
 * changing the highlights; picking an item, or Enter on the active one, adds it as a chip, and each
 * chip can be removed on its own.
 */
@Component({
  selector: 'app-variant-highlights',
  styleUrl: './variant-highlights.scss',
  templateUrl: './variant-highlights.html',
})
export class VariantHighlights {
  readonly terms = model<string[]>([]);
  readonly matches = input(0);
  readonly termMatches = input<Record<string, number>>({});
  readonly options = input<HighlightOption[]>([]);

  private readonly field = viewChild.required<ElementRef<HTMLInputElement>>('field');

  protected readonly listId = `variant-highlight-options-${nextId++}`;
  protected readonly query = signal('');
  protected readonly open = signal(false);
  protected readonly active = signal(0);

  /**
   * The dropdown for the typed text: the text itself first, unless it is exactly one variant's name
   * or already highlighted, then up to `MAX_OPTIONS` matching variants not highlighted yet.
   */
  protected readonly items = computed<DropdownItem[]>(() => {
    const text = this.query().trim();
    if (!text) {
      return [];
    }
    const added = new Set(this.terms().map((t) => t.toLowerCase()));
    const matching = this.options().filter((o) => matchesQuery(o, text));
    const exact = matching.some((o) => o.variant.toLowerCase() === text.toLowerCase());
    const whole: DropdownItem[] =
      exact || added.has(text.toLowerCase())
        ? []
        : [
            {
              term: text,
              label: /^\d+$/.test(text) ? `Residue ${text}` : `All matching “${text}”`,
              detail: `${matching.length} variant${matching.length === 1 ? '' : 's'}`,
            },
          ];
    const variants = matching
      .filter((o) => !added.has(o.variant.toLowerCase()))
      .slice(0, MAX_OPTIONS)
      .map((o) => ({ term: o.variant, label: o.variant, detail: o.detail }));
    return [...whole, ...variants];
  });

  protected readonly expanded = computed(() => this.open() && this.items().length > 0);

  protected onInput(value: string): void {
    this.query.set(value);
    this.active.set(0);
    this.open.set(true);
  }

  /**
   * Moves the active dropdown item with the arrow keys, adds it with Enter, closes the dropdown with
   * Escape, and removes the last chip with Backspace in an empty box.
   */
  protected onKeydown(event: KeyboardEvent): void {
    const count = this.items().length;
    switch (event.key) {
      case 'ArrowDown':
        event.preventDefault();
        this.open.set(true);
        this.active.set(count ? (this.active() + 1) % count : 0);
        break;
      case 'ArrowUp':
        event.preventDefault();
        this.active.set(count ? (this.active() - 1 + count) % count : 0);
        break;
      case 'Enter': {
        const item = this.expanded() ? this.items()[this.active()] : undefined;
        if (item) {
          event.preventDefault();
          this.add(item.term);
        }
        break;
      }
      case 'Escape':
        this.open.set(false);
        break;
      case 'Backspace':
        if (!this.query() && this.terms().length) {
          this.terms.update((terms) => terms.slice(0, -1));
        }
        break;
    }
  }

  /**
   * Adds a highlight unless it is already in the list, and clears the box straight away so
   * keystrokes that follow before the next render start a new search.
   */
  protected add(term: string): void {
    if (!this.terms().some((t) => t.toLowerCase() === term.toLowerCase())) {
      this.terms.update((terms) => [...terms, term]);
    }
    this.query.set('');
    this.field().nativeElement.value = '';
    this.active.set(0);
  }

  protected remove(term: string): void {
    this.terms.update((terms) => terms.filter((t) => t !== term));
  }

  protected clear(): void {
    this.terms.set([]);
  }
}
