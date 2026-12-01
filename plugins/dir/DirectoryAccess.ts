export interface DirectoryEntry {
  readonly name: string;
  readonly directory: boolean;
}

export interface DirectoryAccess {
  list(path: string): readonly DirectoryEntry[];
}
