import {
  Component,
  DestroyRef,
  effect,
  ElementRef,
  inject,
  input,
  output,
  Renderer2,
  signal,
  viewChild,
} from '@angular/core';
import { Domain } from '../../models/lrrk2';
import {
  ALPHAFOLD_MODEL,
  buildStructureSelection,
  focusWindow,
  MarkedResidue,
  MolstarClickEvent,
  onChain,
  PdbeMolstarElement,
  PdbeMolstarViewer,
  StructureModel,
} from '../../models/structure';
import { MolstarLoader } from '../../services/molstar-loader';
import { Theme } from '../../services/theme';

const VIEWER_ATTRIBUTES: Record<string, string> = {
  'custom-data-format': 'cif',
  'custom-data-binary': 'true',
  'visual-style': 'gaussian-surface',
  'hide-controls': 'true',
  'sequence-panel': 'false',
  'pdbe-link': 'false',
  'select-interaction': 'false',
  'loading-overlay': 'false',
  'hide-expand-icon': 'true',
  'hide-control-info-icon': 'true',
  'hide-animation-icon': 'true',
};

/**
 * PDBe Mol* view of a LRRK2 structure with domains drawn as translucent surfaces in their
 * domain colours and marked residues as spacefill. Focus moves the camera to a residue or domain;
 * clicking a residue of the LRRK2 chain in 3D emits its number through `residueClicked`.
 * The `<pdbe-molstar>` element is created in code because it reads its attributes once, when it is
 * attached, and is replaced whenever `structure` changes.
 */
@Component({
  selector: 'app-structure-viewer',
  styleUrl: './structure-viewer.scss',
  templateUrl: './structure-viewer.html',
})
export class StructureViewer {
  private readonly loader = inject(MolstarLoader);
  private readonly theme = inject(Theme);
  private readonly renderer = inject(Renderer2);
  private readonly host = inject(ElementRef<HTMLElement>);
  private readonly mount = viewChild<ElementRef<HTMLElement>>('mount');

  readonly domains = input<Domain[]>([]);
  readonly marked = input<MarkedResidue[]>([]);
  readonly hiddenDomains = input<ReadonlySet<string>>(new Set());
  readonly opacity = input(0.45);
  readonly focusResidues = input<number[]>([]);
  readonly focusDomain = input<Domain | undefined>();
  readonly structure = input<StructureModel>(ALPHAFOLD_MODEL);
  readonly residueClicked = output<number>();

  protected readonly scriptReady = signal(false);
  protected readonly failed = signal(false);
  private readonly viewer = signal<PdbeMolstarViewer | undefined>(undefined);

  constructor() {
    const destroyRef = inject(DestroyRef);
    const observer = this.whenVisible(() =>
      this.loader.load().then(
        () => this.scriptReady.set(true),
        () => this.failed.set(true),
      ),
    );
    destroyRef.onDestroy(() => observer?.disconnect());

    effect((onCleanup) => {
      const mount = this.mount()?.nativeElement;
      if (!mount) {
        return;
      }
      const model = this.structure();
      const element: PdbeMolstarElement = this.renderer.createElement('pdbe-molstar');
      for (const [name, value] of Object.entries(VIEWER_ATTRIBUTES)) {
        this.renderer.setAttribute(element, name, value);
      }
      this.renderer.setAttribute(element, 'custom-data-url', model.url);
      this.renderer.appendChild(mount, element);
      const instance = element.viewerInstance;
      const subscription = instance?.events.loadComplete.subscribe((loaded) => {
        if (loaded) {
          this.viewer.set(instance);
        }
      });
      const unlisten = this.renderer.listen(
        element,
        'PDB.molstar.click',
        (event: MolstarClickEvent) => {
          const chain = event.eventData?.auth_asym_id;
          const residue = event.eventData?.auth_seq_id ?? event.eventData?.residueNumber;
          if (residue !== undefined && (!model.chain || !chain || chain === model.chain)) {
            this.residueClicked.emit(residue);
          }
        },
      );
      onCleanup(() => {
        subscription?.unsubscribe();
        unlisten();
        this.viewer.set(undefined);
        instance?.plugin?.dispose();
        this.renderer.removeChild(mount, element);
      });
    });

    effect(() => {
      const viewer = this.viewer();
      if (!viewer) {
        return;
      }
      const selection = buildStructureSelection(
        this.domains(),
        this.hiddenDomains(),
        this.marked(),
        this.theme.palette(),
        this.opacity(),
        this.focusDomain()?.name,
      );
      void viewer.visual.select({ ...selection, data: onChain(selection.data, this.structure()) });
    });

    effect(() => {
      const viewer = this.viewer();
      if (!viewer) {
        return;
      }
      this.theme.scheme();
      void viewer.canvas.setBgColor(this.surfaceColor());
    });

    effect(() => {
      const viewer = this.viewer();
      if (!viewer) {
        return;
      }
      const model = this.structure();
      const residues = this.focusResidues();
      const domain = this.focusDomain();
      if (residues.length) {
        void viewer.visual.focus(
          onChain(
            residues.map((residue) => focusWindow(residue)),
            model,
          ),
        );
        void viewer.visual.highlight({
          data: onChain(
            residues.map((residue) => ({ auth_seq_id: residue })),
            model,
          ),
        });
      } else if (domain) {
        void viewer.visual.clearHighlight();
        void viewer.visual.focus(
          onChain([{ beg_auth_seq_id: domain.start, end_auth_seq_id: domain.end }], model),
        );
      } else {
        void viewer.visual.clearHighlight();
        void viewer.visual.reset({ camera: true });
      }
    });

    destroyRef.onDestroy(() => this.viewer.set(undefined));
  }

  /**
   * Runs `start` once the viewer scrolls near the viewport, or immediately where IntersectionObserver
   * is unavailable, so the Mol* bundle is only downloaded when the viewer is about to be seen.
   */
  private whenVisible(start: () => void): IntersectionObserver | undefined {
    const view = this.host.nativeElement.ownerDocument.defaultView;
    if (!view?.IntersectionObserver) {
      start();
      return undefined;
    }
    const observer = new view.IntersectionObserver(
      (entries: IntersectionObserverEntry[]) => {
        if (entries.some((entry) => entry.isIntersecting)) {
          observer.disconnect();
          start();
        }
      },
      { rootMargin: '200px' },
    );
    observer.observe(this.host.nativeElement);
    return observer;
  }

  /**
   * Returns the resolved background colour of the host element as a hex string for the Mol* canvas.
   */
  private surfaceColor(): string {
    const view = this.host.nativeElement.ownerDocument.defaultView;
    const rgb = view?.getComputedStyle(this.host.nativeElement).backgroundColor.match(/\d+/g) ?? [];
    const [r, g, b] = rgb.map(Number);
    return rgb.length >= 3
      ? '#' + [r, g, b].map((c) => c.toString(16).padStart(2, '0')).join('')
      : '#ffffff';
  }
}
