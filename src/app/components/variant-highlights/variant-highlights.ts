import { Component, computed, ElementRef, input, model, signal, viewChild } from '@angular/core';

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
 * One row of the dropdown: a single variant, or every variant the typed text matches.
 */
export interface DropdownItem {
  key: string;
  variants: string[];
  label: string;
  detail: string;
}

/**
 * True when the typed text is part of the variant's name, or, for a whole number, one of its residues.
 */
export function matchesText(
  option: Pick<HighlightOption, 'variant' | 'residues'>,
  text: string,
): boolean {
  const query = text.trim().toLowerCase();
  if (!query) {
    return false;
  }
  return (
    option.variant.toLowerCase().includes(query) ||
    (/^\d+$/.test(query) && option.residues.includes(Number(query)))
  );
}

/**
 * List of highlighted variants. Typing narrows a dropdown of matching variants without changing the
 * highlights; picking a variant, or Enter on the active one, adds it as a chip named after the
 * variant, and each chip can be removed on its own. The last row adds every matching variant.
 */
@Component({
  selector: 'app-variant-highlights',
  styleUrl: './variant-highlights.scss',
  templateUrl: './variant-highlights.html',
})
export class VariantHighlights {
  readonly variants = model<string[]>([]);
  readonly options = input<HighlightOption[]>([]);

  private readonly field = viewChild.required<ElementRef<HTMLInputElement>>('field');

  protected readonly listId = `variant-highlight-options-${nextId++}`;
  protected readonly query = signal('');
  protected readonly open = signal(false);
  protected readonly active = signal(0);

  /**
   * Up to `MAX_OPTIONS` matching variants not highlighted yet, followed, when more than one matches,
   * by a row adding all of them.
   */
  protected readonly items = computed<DropdownItem[]>(() => {
    const text = this.query().trim();
    if (!text) {
      return [];
    }
    const added = new Set(this.variants());
    const matching = this.options().filter((o) => !added.has(o.variant) && matchesText(o, text));
    const single = matching.slice(0, MAX_OPTIONS).map((o) => ({
      key: o.variant,
      variants: [o.variant],
      label: o.variant,
      detail: o.detail,
    }));
    const all: DropdownItem[] =
      matching.length > 1
        ? [
            {
              key: '*all',
              variants: matching.map((o) => o.variant),
              label: `Add all ${matching.length} matching “${text}”`,
              detail: '',
            },
          ]
        : [];
    return [...single, ...all];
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
          this.add(item.variants);
        }
        break;
      }
      case 'Escape':
        this.open.set(false);
        break;
      case 'Backspace':
        if (!this.query() && this.variants().length) {
          this.variants.update((variants) => variants.slice(0, -1));
        }
        break;
    }
  }

  /**
   * Adds variants that are not highlighted yet, and clears the box straight away so keystrokes that
   * follow before the next render start a new search.
   */
  protected add(variants: string[]): void {
    const added = new Set(this.variants());
    this.variants.update((current) => [...current, ...variants.filter((v) => !added.has(v))]);
    this.query.set('');
    this.field().nativeElement.value = '';
    this.active.set(0);
  }

  protected remove(variant: string): void {
    this.variants.update((variants) => variants.filter((v) => v !== variant));
  }

  protected clear(): void {
    this.variants.set([]);
  }
}
