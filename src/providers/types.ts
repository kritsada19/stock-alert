export interface Quote {
  symbol: string;
  price: number;
  changePct: number | null;
  high: number | null;
  low: number | null;
  prevClose: number | null;
  at: Date;
}

export interface PriceProvider {
  readonly name: string;
  getQuote(symbol: string): Promise<Quote>;
  callCount(): number;
}