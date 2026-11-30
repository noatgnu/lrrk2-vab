import { ComponentFixture, TestBed } from '@angular/core/testing';
import { VariantHighlights } from './variant-highlights';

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
    await fixture.whenStable();
    input = fixture.nativeElement.querySelector('input');
  });

  function type(value: string): void {
    input.value = value;
    input.dispatchEvent(new InputEvent('input', { inputType: 'insertText' }));
    fixture.detectChanges();
  }

  function press(key: string): void {
    input.dispatchEvent(new KeyboardEvent('keydown', { key }));
    fixture.detectChanges();
  }

  function chips(): string[] {
    return Array.from(fixture.nativeElement.querySelectorAll('.chip .term')).map(
      (chip) => (chip as HTMLElement).textContent!,
    );
  }

  it('should create', () => {
    expect(component).toBeTruthy();
  });

  it('previews the typed text and adds it as a chip on Enter', () => {
    type(' G2019S ');
    expect(component.query()).toBe(' G2019S ');
    expect(component.terms()).toEqual([]);

    press('Enter');

    expect(component.terms()).toEqual(['G2019S']);
    expect(component.query()).toBe('');
    expect(chips()).toEqual(['G2019S']);
  });

  it('adds with the add button and ignores empty text and duplicates', () => {
    const add: HTMLButtonElement = fixture.nativeElement.querySelector('.add');
    expect(add.disabled).toBe(true);

    type('1441');
    add.click();
    type('g2019s');
    press('Enter');
    type('G2019S');
    press('Enter');
    type('   ');
    press('Enter');

    expect(component.terms()).toEqual(['1441', 'g2019s']);
  });

  it('adds a suggestion picked from the list straight away', () => {
    fixture.componentRef.setInput('suggestions', ['G2019S', 'R1441C']);
    fixture.detectChanges();

    input.value = 'R1441C';
    input.dispatchEvent(new InputEvent('input', { inputType: 'insertReplacementText' }));
    fixture.detectChanges();

    expect(component.terms()).toEqual(['R1441C']);
    expect(input.value).toBe('');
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
