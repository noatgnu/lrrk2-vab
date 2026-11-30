import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { By } from '@angular/platform-browser';
import { provideRouter } from '@angular/router';
import { PlotlyComponent } from 'angular-plotly.js';
import { RankInset } from '../../components/rank-inset/rank-inset';
import { RANKING_FIXTURE, SCREEN_3_FIXTURE } from '../../testing/fixtures';
import { flushIndex, REPLICATES_URL, SCREEN_URL } from '../../testing/data-requests';
import { PlotlyStub } from '../../testing/plotly-stub';
import { ActivityRanking } from './activity-ranking';

interface Trace {
  name: string;
  x: number[];
}

describe('ActivityRanking', () => {
  let component: ActivityRanking;
  let fixture: ComponentFixture<ActivityRanking>;
  let http: HttpTestingController;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [ActivityRanking],
      providers: [provideHttpClient(), provideHttpClientTesting(), provideRouter([])],
    })
      .overrideComponent(ActivityRanking, {
        remove: { imports: [PlotlyComponent] },
        add: { imports: [PlotlyStub] },
      })
      .overrideComponent(RankInset, {
        remove: { imports: [PlotlyComponent] },
        add: { imports: [PlotlyStub] },
      })
      .compileComponents();

    fixture = TestBed.createComponent(ActivityRanking);
    component = fixture.componentInstance;
    http = TestBed.inject(HttpTestingController);
    fixture.detectChanges();
  });

  async function load(screen = RANKING_FIXTURE): Promise<PlotlyStub[]> {
    flushIndex(http);
    http.expectOne(SCREEN_URL).flush(screen);
    http.expectOne(REPLICATES_URL);
    await Promise.resolve();
    fixture.detectChanges();
    return fixture.debugElement.queryAll(By.directive(PlotlyStub)).map((d) => d.componentInstance);
  }

  it('should create', () => {
    expect(component).toBeTruthy();
  });

  it('splits ranked variants into the three activity groups', async () => {
    const [main] = await load();
    const traces = main.data() as Trace[];

    expect(traces.map((t) => t.name)).toEqual([
      '≥ p.G2019S (3)',
      'Within / around WT range (2)',
      '< 0.5-fold × WT (2)',
    ]);
    expect(traces[2].x).toEqual([6, 7]);
  });

  it('summarises group counts in the plot annotations', async () => {
    const [main] = await load();
    const text = (main.layout() as { annotations: { text: string }[] }).annotations
      .map((a) => a.text)
      .join(' ');

    expect(text).toContain('3 variants with activity ≥ p.G2019S');
    expect(text).toContain('(1 ≥ 1.5-fold × WT)');
    expect(text).toContain('2 variants<br>with reduced activity');
  });

  it('renders the main plot and both inserts', async () => {
    const plots = await load();

    expect(plots.length).toBe(3);
    expect(fixture.debugElement.queryAll(By.directive(RankInset)).length).toBe(2);
  });

  it('includes variants from every screen', async () => {
    const [main] = await load(SCREEN_3_FIXTURE);

    expect((main.data() as Trace[])[0].name).toBe('≥ p.G2019S (4)');
    expect(fixture.nativeElement.querySelector('app-screen-filter')).toBeNull();
  });

  function annotationTexts(main: PlotlyStub): string[] {
    return (main.layout() as { annotations: { text: string }[] }).annotations.map((a) => a.text);
  }

  function selected(main: PlotlyStub): (number[] | null)[] {
    return (main.data() as (Trace & { selectedpoints: number[] | null })[]).map(
      (t) => t.selectedpoints,
    );
  }

  function type(value: string): void {
    const input: HTMLInputElement = fixture.nativeElement.querySelector(
      'app-variant-highlights input',
    );
    input.dispatchEvent(new Event('focus'));
    input.value = value;
    input.dispatchEvent(new Event('input'));
    fixture.detectChanges();
  }

  function press(key: string): void {
    fixture.nativeElement
      .querySelector('app-variant-highlights input')
      .dispatchEvent(new KeyboardEvent('keydown', { key }));
    fixture.detectChanges();
  }

  it('leaves the plot unchanged while typing and highlights the variant once added', async () => {
    const [main] = await load();

    type('G2019');

    expect(selected(main)).toEqual([null, null, null]);
    expect(
      Array.from(
        fixture.nativeElement.querySelectorAll('app-variant-highlights [role="option"] .label'),
      ).map((o) => (o as HTMLElement).textContent),
    ).toEqual(['All matching “G2019”', 'G2019S']);
    expect(
      fixture.nativeElement.querySelector(
        'app-variant-highlights [role="option"] + [role="option"] .detail',
      ).textContent,
    ).toBe('KIN · 1.44');

    press('ArrowDown');
    press('Enter');

    expect(selected(main)).toEqual([[2], [], []]);
    expect(annotationTexts(main)).toContain('<b>G2019S</b> 1.44');
    expect(
      fixture.nativeElement.querySelector('app-variant-highlights .matches').textContent.trim(),
    ).toBe('1 match');
  });

  it('highlights several added variants and removes them one at a time', async () => {
    const [main] = await load();
    const ranked = (main.data() as { customdata: string[][] }[]).flatMap((t) =>
      t.customdata.map((c) => c[0]),
    );
    const [first, , , , , , last] = ranked;

    type(first);
    press('Enter');
    type(last);
    press('Enter');

    expect(selected(main)).toEqual([[0], [], [1]]);
    expect(annotationTexts(main).filter((t) => /^<b>[^<]+<\/b> \d/.test(t)).length).toBe(2);
    expect(
      fixture.nativeElement.querySelector('app-variant-highlights .matches').textContent.trim(),
    ).toBe('2 matches');

    fixture.nativeElement.querySelector(`[aria-label="Remove ${first}"]`).click();
    fixture.detectChanges();

    expect(selected(main)).toEqual([[], [], [1]]);

    fixture.nativeElement.querySelector(`[aria-label="Remove ${last}"]`).click();
    fixture.detectChanges();

    expect(selected(main)).toEqual([null, null, null]);
  });
});
