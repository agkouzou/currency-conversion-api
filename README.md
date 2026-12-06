# Currency Conversion API

A lightweight REST API built with Node.js and TypeScript that converts currencies using live exchange rates from the ExchangeRate API.

## Features

- **Real-time Exchange Rates**: Fetches live currency exchange rates from [ExchangeRate API](https://www.exchangerate-api.com/)
- **Currency Conversion**: Convert amounts between any supported currencies
- **Request Logging**: Built-in logging for all API requests and errors
- **Error Handling**: Comprehensive error handling and validation
- **TypeScript**: Full type safety with TypeScript
- **Environment Configuration**: Uses `.env` for secure configuration

## Prerequisites

- Node.js (v18 or higher)
- `npm`
- An API key from [ExchangeRate API](https://www.exchangerate-api.com/)

## Installation

1. Clone the repository:

```bash
git clone https://github.com/agkouzou/currency-conversion-api.git
cd currency-conversion-api
```

2. Install dependencies:

```bash
npm install
```

3. Create a `.env` file in the root directory. You can use the `.env.example` file as a template:

```bash
cp .env.example .env
```

Then update the variables in your `.env` file with your own values:

PORT=4000
EXCHANGE_API_URL=https://v6.exchangerate-api.com/v6/
EXCHANGE_API_KEY=your_api_key_here

Replace `your_api_key_here` with your actual API key from [ExchangeRate API](https://www.exchangerate-api.com/).

## Running the Project

### Development Mode

Start the server with hot-reload using `nodemon` and `ts-node/esm` loader:

```bash
npm run dev
```

The server will start on the port defined in your `.env` file (defaults to `http://localhost:4000`).

### Production Mode

Clean the `dist` directory and compile TypeScript to JavaScript (ESM):

```bash
npm run build
```

Run the compiled application using the native Node.js engine:

```bash
npm start
```

## API Endpoint

### GET `/convert`

Converts a specified amount from one currency to another.

**Query Parameters:**

- `base` (required): The base currency code (e.g., `USD`, `EUR`, `GBP`), as a single non-empty string
- `target` (required): The target currency code (e.g., `EUR`, `USD`, `GBP`), as a single non-empty string
- `amount` (required): The amount to convert, as a finite positive number

**Example Request:**

- Using a command-line tool (curl) in the terminal:

```bash
curl "http://localhost:4000/convert?base=USD&target=EUR&amount=100"
```

- Using a GUI API client, like Bruno:

GET http://localhost:4000/convert?base=USD&target=EUR&amount=100

**Example Response:**

```bash
{
  "base": "USD",
  "target": "EUR",
  "originalAmount": 100,
  "convertedAmount": 85.85,
  "rate": 0.8585
}
```

**Error Response (Missing Parameters):**

```bash
{
  "error": "Missing required parameters"
}
```

**Error Response (Invalid Amount):**

```bash
{
  "error": "Amount must be a positive number"
}
```

**Error Response (Invalid Currency):**

```bash
{
  "error": "Invalid target currency: XYZ"
}
```

**Error Response (Conversion Out of Range):**

```bash
{
  "error": "The requested conversion exceeds the supported numeric range."
}
```

## Project Structure

```bash
currency-conversion-api/
├── dist/                               # Compiled JavaScript code (Production)
├── src/                                # TypeScript source code (Development)
│   ├── app.ts                          # Express app configuration
│   ├── server.ts                       # Server entry point
│   ├── controllers/
│   │   └── conversion.controller.ts    # API request handlers
│   ├── middleware/
│   │   └── request.logger.ts           # Request logging middleware
│   ├── routes/
│   │   └── conversion.routes.ts        # API route definitions
│   ├── services/
│   │   ├── conversion.service.ts       # Conversion logic
│   │   └── exchange.rate.service.ts    # External API integration
│   ├── types/
│   │   └── exchange.rate.types.ts      # TypeScript type definitions
│   └── utils/
│       └── logger.ts                   # Logging utility
├── package.json
├── tsconfig.json
└── README.md
```

## Logging

The API includes built-in logging functionality that logs:

- `INFO`: Successful API requests and conversions
- `ERROR`: Failed requests and API integration errors
- `WARN`: Warning messages

Logs are printed to the console with timestamps in ISO 8601 format.

**Example log output:**

[2026-01-15T18:32:33.336Z] INFO: Conversion request received { amount: 100 }

[2026-01-15T18:32:33.336Z] INFO: Processing conversion request { amount: 100 }

[2026-01-15T18:32:33.336Z] INFO: Fetching live rates from external API

Client-supplied currency codes and any upstream response content are intentionally omitted from log messages - see Error Handling below.

## Dependencies

### Core Dependencies

- `express`: Web framework for Node.js
- `dotenv`: Environment variable configuration
- `typescript`: TypeScript language support

### Dev Dependencies

- `@types/express`: Type definitions for Express
- `@types/node`: Type definitions for Node.js
- `ts-node`: TypeScript execution for Node.js
- `nodemon`: Auto-reload development server
- `jest`, `ts-jest`, `@jest/globals`: Unit testing

## Available Scripts

- `npm run dev`: Start development server with hot-reload
- `npm run build`: Compile TypeScript to JavaScript
- `npm start`: Run production build
- `npm test`: Run the Jest unit test suite, covering currency conversion, input validation, upstream response validation, HTTP error handling and API-key protection. External API requests are mocked, so no network access or API key is required.

## API Documentation

For more information about supported currencies and the ExchangeRate API, visit:

- [ExchangeRate API Documentation](https://www.exchangerate-api.com/docs/overview)
- [Supported Currencies List](https://www.exchangerate-api.com/docs/currency-codes)

## Error Handling

The API validates all inputs and returns appropriate HTTP status codes:

- `200 OK`: Successful conversion
- `400 Bad Request`: Missing, non-scalar, whitespace-only or otherwise invalid parameters; an unsupported target currency; or a conversion result outside the supported numeric range
- `502 Bad Gateway`: The external exchange-rate API failed, was unreachable, or returned an unusable response (unexpected status, invalid JSON, a malformed or unrecognized payload, or rates for an unexpected base currency)
- `500 Internal Server Error`: An unexpected internal application failure, unrelated to the external exchange-rate API

Upstream (502) and internal (500) failures always return a generic, safe client-facing message - internal error details are never exposed to the client. In the request-processing and upstream-failure paths, client-supplied currency codes, upstream response content, and the external API key (embedded in the upstream request URL) are kept out of log messages; this protects those specific values in those paths, not every conceivable category of sensitive data, and the HTTP 500 branch intentionally retains internal exception-message logging for unexpected internal failures.

Successful upstream responses are validated at runtime: `result` must be `'success'`, `base_code` must match the requested base currency, and `conversion_rates` must be a plain object whose values are finite, positive numbers. An API-level error envelope (`result: 'error'`) is a separate, recognized shape and does not need `base_code`/`conversion_rates`. A response that is well-formed but simply omits the requested target currency is not treated as malformed - it still returns the existing 400 "invalid target currency" response.
