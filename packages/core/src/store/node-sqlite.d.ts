declare module "node:sqlite" {
  export class DatabaseSync {
    constructor(path: string);
    exec(sql: string): void;
    prepare(sql: string): {
      run(...params: Array<string | number | bigint | null>): { changes: number };
      all(...params: Array<string | number | bigint | null>): Array<Record<string, unknown>>;
    };
  }
}
