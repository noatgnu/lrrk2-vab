import { ComponentFixture, TestBed } from '@angular/core/testing';
import { HighlightOption, matchesText, VariantHighlights } from './variant-highlights';

const OPTIONS: HighlightOption[] = [
  { variant: 'R1441C', residues: [1441], detail: 'ROC · 2.94' },
  { variant: 'R1441G', residues: [1441], detail: 'ROC · 3.29' },
  { variant: 'G2019S', residues: [2019], detail: 'KIN · 1.44' },
  { variant: 'S455P-R1441H', residues: [455, 1441], detail: '– · 4.49' },
];

describe('VariantHighlights', () => {
  let component: VariantHighlights;
  let fixture: ComponentFixture<VariantHighlights>;
  let input: HTMLInputElement;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [VariantHighlights],
    }).compileComponents();

    fixture = TestBed.createComponent(VariantHighlights);
    component = fixture.componentInstance;
    fixture.componentRef.setInput('options', OPTIONS);
    await fixture.whenStable();
    input = fixture.nativeElement.querySelector('input');
  });

  function type(value: string): void {
    input.dispatchEvent(new Event('focus'));
    input.value = value;
    input.dispatchEvent(new Event('input'));
    fixture.detectChanges();
  }

  function press(key: string): void {
    input.dispatchEvent(new KeyboardEvent('keydown', { key }));
    fixture.detectChanges();
  }

  function options(): string[] {
    return Array.from(fixture.nativeElement.querySelectorAll('[role="option"] .label')).map(
      (o) => (o as HTMLElement).textContent!,
    );
  }

  function chips(): string[] {
    return Array.from(fixture.nativeElement.querySelectorAll('.chip .term')).map(
      (chip) => (chip as HTMLElement).textContent!,
    );
  }

  it('should create', () => {
    expect(component).toBeTruthy();
  });

  it('narrows the dropdown as the user types without adding a highlight', () => {
    type('r144');
    expect(options()).toEqual(['R1441C', 'R1441G', 'S455P-R1441H', 'Add all 3 matching “r144”']);
    expect(fixture.nativeElement.querySelector('[role="option"] .detail').textContent).toBe(
      'ROC · 2.94',
    );

    type('r1441g');
    expect(options()).toEqual(['R1441G']);
    expect(component.variants()).toEqual([]);
  });

  it('matches partial numbers in names as well as whole residue numbers', () => {
    type('144');
    expect(options()).toEqual(['R1441C', 'R1441G', 'S455P-R1441H', 'Add all 3 matching “144”']);

    type('455');
    expect(options()).toEqual(['S455P-R1441H']);
  });

  it('adds the active variant with Enter, moving it with the arrow keys', () => {
    type('1441');
    press('ArrowDown');
    press('Enter');

    expect(component.variants()).toEqual(['R1441G']);
    expect(input.value).toBe('');
    expect(fixture.nativeElement.querySelector('[role="listbox"]')).toBeNull();

    type('2019');
    press('Enter');
    expect(chips()).toEqual(['R1441G', 'G2019S']);
  });

  it('adds every matching variant as its own chip from the last row', () => {
    component.variants.set(['R1441C']);
    type('1441');
    expect(options().at(-1)).toBe('Add all 2 matching “1441”');

    press('ArrowUp');
    press('Enter');

    expect(chips()).toEqual(['R1441C', 'R1441G', 'S455P-R1441H']);
  });

  it('adds a clicked variant and leaves highlighted variants out of the dropdown', () => {
    type('R1441');
    (fixture.nativeElement.querySelectorAll('[role="option"]')[1] as HTMLElement).click();
    fixture.detectChanges();
    type('R1441');

    expect(chips()).toEqual(['R1441G']);
    expect(options()).toEqual(['R1441C', 'S455P-R1441H', 'Add all 2 matching “R1441”']);
  });

  it('closes the dropdown with Escape and on blur, and ignores Enter with nothing to add', () => {
    type('G2019');
    press('Escape');
    expect(fixture.nativeElement.querySelector('[role="listbox"]')).toBeNull();
    press('Enter');
    expect(component.variants()).toEqual([]);

    type('G2019');
    input.dispatchEvent(new Event('blur'));
    fixture.detectChanges();
    expect(fixture.nativeElement.querySelector('[role="listbox"]')).toBeNull();

    type('xyz');
    expect(fixture.nativeElement.querySelector('[role="listbox"]')).toBeNull();
    press('Enter');
    expect(component.variants()).toEqual([]);
  });

  it('removes chips individually, with Backspace on an empty box, or all at once', () => {
    component.variants.set(['G2019S', 'R1441C', 'R1441G']);
    fixture.detectChanges();

    fixture.nativeElement.querySelector('[aria-label="Remove R1441C"]').click();
    fixture.detectChanges();
    expect(chips()).toEqual(['G2019S', 'R1441G']);

    press('Backspace');
    expect(component.variants()).toEqual(['G2019S']);
    expect(fixture.nativeElement.querySelector('.clear-all')).toBeNull();

    component.variants.set(['G2019S', 'R1441G']);
    fixture.detectChanges();
    fixture.nativeElement.querySelector('.clear-all').click();
    fixture.detectChanges();
    expect(chips()).toEqual([]);
  });
});

describe('matchesText', () => {
  const double = OPTIONS[3];

  it('matches names case-insensitively, including partial numbers', () => {
    expect(matchesText(double, 's455')).toBe(true);
    expect(matchesText(double, '144')).toBe(true);
    expect(matchesText(double, ' ')).toBe(false);
  });

  it('matches a whole number against residues', () => {
    expect(matchesText({ variant: 'C1313*', residues: [1313, 1314] }, '1314')).toBe(true);
    expect(matchesText({ variant: 'C1313*', residues: [1313] }, '1314')).toBe(false);
  });
});
