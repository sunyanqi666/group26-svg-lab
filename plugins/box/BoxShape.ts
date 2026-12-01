import { Group } from '../../src/model/Group.js';
import type { Shape } from '../../src/model/Shape.js';

export class BoxShape extends Group {
  constructor(id: string, children: readonly Shape[]) {
    super(id);
    this.requirePart(children, this.frameId, 'rect');
    this.requirePart(children, this.titleId, 'text');
    for (const child of children) { this.insert(child); }
  }

  override get kind(): string { return 'box'; }
  override get editLabel(): string { return `box#${this.id}`; }
  override get creationDetail(): string { return ` (g#${this.id} + rect#${this.frameId} + text#${this.titleId})`; }
  override get dissolvable(): boolean { return false; }
  get frameId(): string { return this.id + '-rect'; }
  get titleId(): string { return this.id + '-label'; }

  protected override recreate(children: readonly Shape[]): BoxShape { return new BoxShape(this.id, children); }

  protected override assertRemovable(shape: Shape): void {
    if (shape.id === this.frameId || shape.id === this.titleId) {
      throw new Error(`cannot remove required box child: ${shape.id}`);
    }
  }

  protected override assertReplacement(before: Shape, after: Shape): void {
    if ((before.id === this.frameId || before.id === this.titleId) && before.tag !== after.tag) {
      throw new Error(`cannot change required box child type: ${before.id}`);
    }
  }

  private requirePart(children: readonly Shape[], id: string, tag: string): void {
    if (children.find(child => child.id === id)?.tag !== tag) {
      throw new Error(`invalid box ${this.id}: expected ${tag}#${id}`);
    }
  }
}
