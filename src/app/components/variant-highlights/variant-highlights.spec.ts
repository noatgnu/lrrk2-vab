import { ComponentFixture, TestBed } from '@angular/core/testing';
import { HighlightOption, VariantHighlights } from './variant-highlights';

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
    expect(options()).toEqual(['All matching “r144”', 'R1441C', 'R1441G', 'S455P-R1441H']);
    expect(fixture.nativeElement.querySelector('[role="option"] .detail').textContent).toBe(
      '3 variants',
    );

    type('r1441g');
    expect(options()).toEqual(['R1441G']);
    expect(component.terms()).toEqual([]);
    expect(fixture.nativeElement.querySelector('.matches')).toBeNull();
  });

  it('offers a whole residue first and matches either residue of a double mutant', () => {
    type('1441');

    expect(options()).toEqual(['Residue 1441', 'R1441C', 'R1441G', 'S455P-R1441H']);
  });

  it('adds the active item with Enter, moving it with the arrow keys', () => {
    type('1441');
    press('ArrowDown');
    press('ArrowDown');
    press('Enter');

    expect(component.terms()).toEqual(['R1441G']);
    expect(input.value).toBe('');
    expect(fixture.nativeElement.querySelector('[role="listbox"]')).toBeNull();

    type('1441');
    press('Enter');
    expect(component.terms()).toEqual(['R1441G', '1441']);
  });

  it('adds a clicked item and leaves highlighted variants out of the dropdown', () => {
    type('R1441');
    (fixture.nativeElement.querySelectorAll('[role="option"]')[1] as HTMLElement).click();
    fixture.detectChanges();
    type('R1441');

    expect(chips()).toEqual(['R1441C']);
    expect(options()).toEqual(['All matching “R1441”', 'R1441G', 'S455P-R1441H']);
  });

  it('closes the dropdown with Escape and on blur, and ignores Enter with nothing to add', () => {
    type('G2019');
    press('Escape');
    expect(fixture.nativeElement.querySelector('[role="listbox"]')).toBeNull();
    press('Enter');
    expect(component.terms()).toEqual([]);

    type('G2019');
    input.dispatchEvent(new Event('blur'));
    fixture.detectChanges();
    expect(fixture.nativeElement.querySelector('[role="listbox"]')).toBeNull();

    type('   ');
    press('Enter');
    expect(component.terms()).toEqual([]);
  });

  it('removes chips individually, with Backspace on an empty box, or all at once', () => {
    component.terms.set(['G2019S', '1441', 'I2020T']);
    fixture.componentRef.setInput('termMatches', { G2019S: 1, '1441': 3 });
    fixture.detectChanges();

    expect(
      Array.from(fixture.nativeElement.querySelectorAll('.chip .count')).map(
        (c) => (c as HTMLElement).textContent,
      ),
    ).toEqual(['1', '3', '0']);

    fixture.nativeElement.querySelector('[aria-label="Remove 1441"]').click();
    fixture.detectChanges();
    expect(chips()).toEqual(['G2019S', 'I2020T']);

    press('Backspace');
    expect(component.terms()).toEqual(['G2019S']);
    expect(fixture.nativeElement.querySelector('.clear-all')).toBeNull();

    component.terms.set(['G2019S', '1441']);
    fixture.detectChanges();
    fixture.nativeElement.querySelector('.clear-all').click();
    fixture.detectChanges();
    expect(chips()).toEqual([]);
  });

  it('shows the total match count only while something is highlighted', () => {
    fixture.componentRef.setInput('matches', 4);
    fixture.detectChanges();
    expect(fixture.nativeElement.querySelector('.matches')).toBeNull();

    component.terms.set(['R1441']);
    fixture.detectChanges();
    expect(fixture.nativeElement.querySelector('.matches').textContent.trim()).toBe('4 matches');
  });
});
