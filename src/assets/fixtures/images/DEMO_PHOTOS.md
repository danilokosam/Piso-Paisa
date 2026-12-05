# Demo photos — remove before launch

The sample listings use real interior photos from [Unsplash](https://unsplash.com/license)
(free to use) so the owner can see how the site looks. They are **temporary**: before the
site goes to production with real data, restore the generated placeholders:

```sh
bun scripts/generate-fixture-images.ts
```

Tracked in `docs/MILESTONES.md` (M8 launch checklist). Sources (Unsplash photo ids):

1554995207-c18c203602cb, 1484154218962-a197022b5858, 1595526114035-0d45ed16cfbf,
1600210492486-724fe5c67fb0, 1556911220-bff31c812dba, 1615874959474-d609969a20ed,
1584622650111-993a426fbf0a, 1493809842364-78817add7ffb, 1522708323590-d24dbb6b0267,
1502672260266-1c1ef2d93688, 1505691938895-1758d7feb511, 1600607687939-ce8a6c25118c,
1560440021-33f9b867899d, 1617806118233-18e1de247200, 1586023492125-27b2c045efd7,
1552321554-5fefe8c9ef14, 1560448204-e02f11c3d0e2, 1560185007-cde436f6a4d0

Listings 10–32 of the fixture dataset (added for pagination) have no files of their own: they
reuse these photos through `FIXTURE_PHOTO_ALIASES` in `src/adapters/in-memory/fixtures.ts`, so
regenerating the placeholders covers them too.
