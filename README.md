# Commit Garden

Write a GitHub name and its public repositories grow as a night garden. The ones nobody pushes to wither.

**[Walk through it](https://keyoneeri.github.io/commit-garden/)**

![Plants of different species growing at night under a real moon, with their roots visible below ground](preview.png)

## How to read it

| In the garden | On GitHub |
| --- | --- |
| Species and colour | Main language: sunflowers are JavaScript, bamboo is Go, red spider lilies are Ruby |
| Height | Repository size |
| Root depth | Year it was created, marked in the soil |
| Blooms, fruit or lanterns | Stars |
| Moths | Forks |
| Weeds | Open issues |
| Fireflies | A push in the last 30 days |
| Falling leaves, then a headstone | No pushes for a while, then none for three years |
| Glass jar | Archived |

The moon shows tonight's actual phase. Leave the garden alone for 40 seconds and someone comes to look after it.

You can link straight to a garden with `?user=name`, and save the whole thing as a picture.

## Running it

There is nothing to install or build. Serve the folder with any static server and open it:

```
npx serve .
```

Tests need Node 20 or newer:

```
npm test
```

## How it is made

Plain JavaScript and one canvas, with no libraries. `src/garden.js` turns repository data into plant traits, `src/plants.js` draws the thirteen species, and `src/scene.js` draws everything around them. Each plant is seeded by its repository's name, so it grows the same way every time.

Data comes from GitHub's public API, straight from your browser. Without signing in, GitHub allows 60 lookups an hour, and only the 100 most recently pushed repositories are read.

The look is a nod to *Death Note*. All artwork is original and drawn in code.
