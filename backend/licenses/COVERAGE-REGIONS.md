# Coverage region lookup

The country-to-region lookup in `src/services/story-coverage/regions.json` is derived from [mledoze/countries](https://github.com/mledoze/countries) and is made available under the [Open Database License1.0](https://opendatacommons.org/licenses/odbl/1-0/). Keep this attribution and licence URI with the lookup and any redistribution of it. Publisher/RSS content has separate rights.

The public API supplies the complete derived lookup at `/api/v1/reference/coverage-regions`, with the upstream content hash and attribution. Derivation selects each record's `cca2` and `region` fields, sorts by country code and retains the original region labels. Estonia is displayed separately by application grouping logic. Unknown publisher locations remain unknown; no editorial or political assessment is made.
