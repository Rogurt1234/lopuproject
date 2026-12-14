# Translation attribution

Credit translated output to its actual provider and retain the original publisher link/rights.

- Hosted provider: TartuNLP, University of Tartu — https://tartunlp.ai/. The [translation API software](https://github.com/TartuNLP/translation-api/blob/main/LICENSE) is MIT; this does not establish commercial permission or an SLA for the public hosted endpoint. Its [data policy](https://tartunlp.ai/data-protection-policy) and source verification are documented in DATA-SOURCES.md.
- Local provider: Argos Translate — https://www.argosopentech.com/argos-translate/. [Software notices](https://github.com/argosopentech/argos-translate) and the [model index](https://github.com/argosopentech/argospm-index) describe MIT/CC0 choices. Keep all dependency notices installed by pip and each installed package's own notices. Four1.9 packages have now been downloaded, hash-pinned and inspected for local research acceptance. Their READMEs retain OPUS/dataset/model credits and mixed corpus terms, including share-alike/research-only wording; no separate weight redistribution licence was found. Commercial weight deployment/redistribution remains unclear, independently of the index/software MIT/CC0 licence. See models.lock.json and the retained README inside each installed package.
- The local adapter uses [CTranslate2](https://github.com/OpenNMT/CTranslate2) and the installed package's tokenizer. Retain these dependencies' bundled notices when distributing an image; no model weight or third-party source file is vendored here.

Public access is reachability evidence, not a publisher-content or commercial redistribution grant. See root DATA-SOURCES.md for the precise gaps before a commercial launch.
