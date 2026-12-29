# aitero

A token cost calculator that uses your own prices.

**Use it: https://aitero.github.io**

Enter prices per million tokens for up to 12 models, your tokens per request and your requests per month. You get:

- the monthly cost of each model, split into uncached input, cached input, output and fixed cost
- a chart and a table
- the number of requests per month, and of output tokens per request, at which two models cost the same

## How it counts

```
per request = ((input - cached) x input price + cached x cached price + output x output price) / 1,000,000
month       = per request x requests + fixed cost
```

Cached tokens are part of the input tokens. A blank cached price means no discount.

## Limits

- It contains no real prices. The starting rows are made-up examples. Copy prices from your provider's own price page.
- Taxes, free tiers, volume or batch discounts, tiered prices and charges for writing to a cache are not included.
- Models split text into tokens differently, so the same text can use a different number of tokens on each.

Your numbers are saved only in your browser.

## Develop

```sh
npm test        # needs Node 20 or later
npm start       # http://localhost:8000
```

Not affiliated with any model provider.

## License

MIT
