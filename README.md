# Yuorb
## Introduction
Yuorb is a website that provides a multilingual S·T·I (Signification, Translation, Interpretation) service of the New Ithkuil grammar. The website also includes a number of other resources for learning New Ithkuil, such as a [dictionary](https://yuorb.github.io/enthrirhc/) and a grammar guide.

Furthermore, this repository offers a communal revision of the New Ithkuil Grammar with the purpose of detecting and rectifying inaccuracies found in the official website’s explanations, as well as addressing discrepancies in the functioning of New Ithkuil.

## Features
* Translation of the New Ithkuil grammar
* Dictionary of New Ithkuil terms
* Grammar guide for New Ithkuil
* Forum for discussing New Ithkuil

## Installation
Yuorb is a web-based application, so there is no need to install it. Simply visit the website at https://yuorb.github.io/ to get started.

## Usage
To use Yuorb, simply browse the website and explore the different resources that are available. You can use the dictionary to look up the meaning of New Ithkuil terms, or you can use the grammar guide to learn more about the grammar of the language. You can also discuss New Ithkuil with other learners in [the Discord server](https://discord.gg/PMzFpYJ).

## Contributing
Yuorb is an open source project, and contributions are welcome. If you would like to contribute to the project, please visit the GitHub repository at https://github.com/yuorb/yuorb.github.io.

Before editing grammar pages, please read [CONTRIBUTING.md](./CONTRIBUTING.md): English content lives in the language-neutral `src/_core/docs/` skeleton, while `src/en/docs/` contains minimal `@include` shims (GitHub Preview hides their include comments) and `src/.vuepress/i18n/en/` holds the translation dictionaries.

## License
* **Website Source Code:** Released under the [MIT License](./LICENSE).
* **Original Community Content:** Independent tutorials, tools, and guides authored by Yuorb contributors are licensed under [CC BY-NC-SA 4.0](https://creativecommons.org).
* **New Ithkuil Grammar & Translations:** The underlying English text and structure remain the copyright of **John Quijada** ([ithkuil.net](https://ithkuil.net)). Community translations and annotations are maintained strictly for non-commercial educational and reference purposes.

## Build

Use [pnpm](https://pnpm.io/) as your package manager.

### Setup via CLI

1. First, fork the repo and clone it.
2. Navigate to the directory.

Run the following command to install the necessary packages:

```
pnpm install
```

To start the development server, run the following command:

```
pnpm docs:dev
```

VuePress will initiate a hot-reloading development server accessible at http://localhost:8080. Any modifications made to your markdown files will automatically update the content in the browser.

---

This project uses a mixed license: Code is licensed under the MIT License, and documentation content is licensed under CC BY 4.0. See LICENSE for details.
