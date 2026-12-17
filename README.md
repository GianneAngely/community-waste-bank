# Community Waste Bank

A waste bank works like a savings account for recyclables. Households bring sorted material, it is weighed, and its value is credited to their savings. The material then goes to a recycler.

This app replaces the paper ledger behind that. It opens in a browser or installs on a phone or computer, works without internet, needs no account or server, and keeps the book on the device.

![The overview: a dial scale whose black hand shows the kilograms sent to recyclers, and whose red hand also counts what is still stored](docs/overview.png)

## The waste problem

People generate more than two billion tonnes of municipal solid waste every year. In 2020, 38 percent of it was dumped in the environment or burned in the open, according to the [Global Waste Management Outlook 2024](https://www.unep.org/resources/global-waste-management-outlook-2024) by UNEP and the International Solid Waste Association.

Waste banks turn sorting at home into something that pays. Their records are the weak point. UN-Habitat's [Community Waste Bank Guidelines](https://unhabitat.org/community-waste-bank-guidelines) (2026, based on waste banks in Thailand) name low digitalization as a common gap and recommend digital tools for tracking transactions and environmental impact.

Where waste banks are an established model, reporting can be a formal duty. In Indonesia, for example, [Ministerial Regulation LHK 14/2021](https://pasal.id/peraturan/permen/permen-lhk-no-14-tahun-2021) asks them to record the type and volume of material they handle, and those that partner with the government to report at least every six months. A volunteer with a notebook has to add all of that up by hand.

## What it does

- **Weigh in.** Pick a household and a material, enter the weight on the number pad, add it to the list, save. The scale follows the weight as it is typed. The credit uses the price of that day, so later price changes never alter old savings.
- **Passbooks.** Every household has a running record of deposits and withdrawals that can be printed.
- **Pickups.** Material counts as sent to recyclers only after a pickup is recorded. Until then it is shown as stored. A deposit alone does not prove that anything was recycled.
- **Reports.** One month or six months on a single A4 page, or as CSV: weight by material, participation and money.
- **Corrections.** Entries are never edited or deleted. A wrong one is voided with a reason and stays visible.
- **Local money.** Each community sets its own currency, materials and prices.
- **Backup.** The whole book saves to one file and can be restored on another device.

![Weighing in a household](docs/weigh-in.png)

![A household passbook, with one entry crossed out and marked void](docs/passbook.png)

## Try it

Open the [live demo](https://gianneangely.github.io/community-waste-bank/), or run it yourself:

```sh
npm install
npm run dev
```

Choose **Try it with sample data** for 40 invented households and six months of entries. Every screen carries a **Sample data** label, and so does every printout. Tap the label to start your own book.

On a phone, the five tabs at the bottom are Overview, Passbooks, Weigh in, Pickups and More, with Reports and Settings under More. On a computer the same places are in a sidebar. Where the browser allows it, **Install this app** is under More, or in Settings on a computer.

```sh
npm test         # ledger, reports, export and backup rules
npm run build    # production build with offline support
npm run preview  # serve that build, then stop the server to see it work offline
```

## How it is built

| Part | Role |
|---|---|
| `src/core` | The ledger in plain TypeScript with no browser code: balances, stock, reports, CSV, backup |
| `src/views` | One file per screen, in React |
| `src/shell.tsx` | What the screens share: tabs, app bar, sheets, and the back button |
| `src/studio` | The scale, drawn with three.js. Every shape and surface is made in code, with no models or textures. Without WebGL the pages still work as text |
| `src/store.ts` | Saves to IndexedDB and keeps open tabs in step |

Three decisions shape the code:

1. **Whole numbers only.** Weight is stored in grams and money in the smallest unit of the currency, so balances never drift from rounding.
2. **One rule guards the book.** `findProblem` replays every entry in date order and stops at the first negative savings balance or the first kilogram sold that was never stored. Deposits, withdrawals, pickups, corrections and restored backups all pass through it.
3. **Saved means saved.** The screen confirms an entry only after the device has written it.

The pictures shown while the 3D loads are made by `node tools/stills.mjs`, and the folds of the sack by `tools/drape-sack.ts`. Run them again only after changing the scale.

## Measuring whether it works

The app produces these numbers itself:

- kilograms sent to recyclers each month, by material
- share of member households that deposit at least once a month
- kilograms still stored, which shows when pickups fall behind

One number needs a person with a watch: how long the monthly report takes by hand and with the app.

## Limits

- It has not been used by a real waste bank yet. All figures in the app and the screenshots are sample data.
- The book lives on one device. Two officers cannot record at the same time on different phones.
- Anyone who can open the device can open the book.
- The report covers weight, participation and money, but it is not an official form of any government.

## Next

Run a trial with one community waste bank, add more languages, then let two devices share a book.

## License

MIT. Built with [React](https://react.dev), [three.js](https://threejs.org) and [idb](https://github.com/jakearchibald/idb), and set in [Instrument Sans](https://github.com/Instrument/instrument-sans) (SIL Open Font License).
