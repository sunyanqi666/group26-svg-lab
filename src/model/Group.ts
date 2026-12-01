import { Shape } from './Shape.js';

export class Group extends Shape {
  readonly tag = 'g';
  private readonly items: Shape[] = [];

  constructor(id: string) { super(id); }

  override get isContainer(): boolean { return true; }
  get dissolvable(): boolean { return true; }
  override get children(): readonly Shape[] { return [...this.items]; }
  get geometry(): ReadonlyMap<string, number> { return new Map(); }
  get geometrySummary(): string { return ''; }
  override asGroup(): Group { return this; }

  insert(shape: Shape, index = this.items.length): void {
    if (!Number.isInteger(index) || index < 0 || index > this.items.length) {
      throw new Error('invalid child position');
    }
    if (shape.contains(this)) {
      throw new Error(`cannot insert a container into its own descendant: ${shape.id}`);
    }
    if (this.items.some((child) => child.id === shape.id)) {
      throw new Error(`id already exists: ${shape.id}`);
    }
    this.items.splice(index, 0, shape);
  }

  remove(id: string): void {
    const index = this.items.findIndex((child) => child.id === id);
    if (index === -1) { throw new Error(`no such shape: ${id}`); }
    this.assertRemovable(this.items[index]!);
    this.items.splice(index, 1);
  }

  replaceChild(shape: Shape): void {
    const index = this.items.findIndex(child => child.id === shape.id);
    if (index === -1) { throw new Error(`no such shape: ${shape.id}`); }
    this.assertReplacement(this.items[index]!, shape);
    if (shape.contains(this)) { throw new Error(`cannot insert a container into its own descendant: ${shape.id}`); }
    this.items[index] = shape;
  }

  protected assertRemovable(_shape: Shape): void {}
  protected assertReplacement(_before: Shape, _after: Shape): void {}

  clone(): Group { return this.copyStyles(this.recreate(this.items.map(child => child.clone()))); }

  protected moveGeometry(dx: number, dy: number): Group {
    return this.recreate(this.items.map(child => child.moved(dx, dy)));
  }

  protected scaleGeometry(factor: number): Group {
    return this.recreate(this.items.map(child => child.scaled(factor)));
  }

  protected recreate(children: readonly Shape[]): Group {
    const group = new Group(this.id);
    for (const child of children) { group.insert(child); }
    return group;
  }
}
