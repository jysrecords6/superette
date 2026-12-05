export interface Scanner {
  scan(): Promise<string | null>;
}

export interface Printer {
  readonly name: string | null;
  print(lines: string[]): Promise<void>;
}

export interface Devices {
  scanner: Scanner;
  printer: Printer;
}
