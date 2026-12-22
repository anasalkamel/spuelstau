# SpülStau

How many reusable cups does an event need? Not one per drink, because cups come back and are washed. But during a rush they are with guests, waiting dirty in a crate, or in the dishwasher. SpülStau follows them minute by minute and shows the smallest stock that is enough, when a smaller one runs out, and what one disruption costs in extra cups.

![Result for the built-in example](docs/screenshot.png)

German and English.

## Try it

Download `release/SpuelStau.html`, open it in a browser and choose "Example". It is one file. It makes no network requests; a content security policy blocks them.

## What goes in, what comes out

- In: a schedule (start time; drinks per hour), how long a cup stays with a guest, how many come back, how fast the washing line is. Optional: the cups you have, rent and washing costs.
- Out: the smallest stock if everything goes to plan, a chart of where the cups are, and the stock that survives each single disruption: 20 % more drinks, cups back 50 % later, return rate 10 points lower, washing line down for an hour at the worst moment.
- Also: what a slower or faster washing line would change.

The size of the disruptions is our choice, not a measured value.

## Tests

| Command | What it does |
| --- | --- |
| `npm test` | 3000 small random events against a simulation that tracks every single cup, 400 outages against a second version |
| `npm run test:browser` | Built file in Microsoft Edge, desktop and phone size. Needs `playwright-core` |

## Limits

- Not tried at a real event yet. Do not order the smallest figure; plan a reserve.
- It assumes that all bars share the clean cups, that every cup stays with a guest for the same time, and that losses are spread evenly.
- At most 4 days. No racks, staff, transport or deposits.
- Browser tests ran in Microsoft Edge only.

## Made with AI assistance

Code, tests and texts were written with AI assistants (Claude and Codex). One wrote, the other reviewed; the review findings were handled afterwards.

## License

No license has been chosen yet, so the usual copyright applies.
