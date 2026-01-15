export interface ExchangeRateResponse {
    result: string;
    base_code: string;
    conversion_rates: {
        [key: string]: number;
    };
}

export interface ConversionResult {
    base: string;
    target: string;
    originalAmount: number;
    convertedAmount: number;
    rate: number;
}
