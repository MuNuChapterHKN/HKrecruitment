# Contributing

This project is gonna be managed by multiple people at the same time, thus we all have to follow some rules in order to keep the codebase clean and not loose trace of what is happening. Therefore, try to follow these guidelines whenever you contribute to the project:

1. Every new feature is gonna have an issue describing in brief terms the task. _E.g. Adding logout button in the dashboard._
2. Work on your own fork of the repository. Every new feature has a branch assigned to it that is followed by only one contributor, and its name has to be `yournickname/name-feature`. _E.g. peppe/dashboard-logout._
3. Before opening a pull request, run `pnpm lint`, `pnpm typecheck` and `pnpm pretty`: all three must pass.
4. When you think your feature is ready to be merged, open a pull request to `dev` (GitHub proposes `main` by default: change it) and add one of the Project Leads as a reviewer. On your first pull request a maintainer has to approve the CI run.
5. In the pull request write `Closes #<issue>` and how many hours the task took.

Regarding the code, as also defined in the [README](/docs/README.md):

1. Try to check if there's something similar already that you can use, instead of creating it from scratch.
2. Check if you're following the same guidelines as the other file and entities in the project.
3. Check if you're commiting in the right branch.
4. If you're using any AI related software, make sure they also follow these guidelines. Refer to [AGENTS](/AGENTS.md) for more info.
5. Make sure that your commit has a significant message, in order to explain others what you did. There is no syntax that we impose, but [Conventional Commits](https://www.conventionalcommits.org/en/v1.0.0/#summary) are suggested.

## Regarding AI

You're completely free to use AI whenever you see fit. The only suggestion is to give it enough context not to go against the points described above. Sometimes AIs tend to rewrite whole files when it isn't really needed, try to review your AI generated code before submitting it for approval.

With that said, [opencode](https://opencode.ai/) seems to be a good tool, especially if combined with [Context7](https://context7.com/) and [Vercel Grep](https://grep.app/). The program is open source, and it can be used for free with GitHub Copilot if you're a student, learn more [here](https://github.com/education).

## Contributors

We use [All Contributors](https://allcontributors.org) to acknowledge every contribution to this project. The complete list of contributors is available in [CONTRIBUTORS.md](./CONTRIBUTORS.md).

### Managing contributors

Project maintainers should use the All Contributors CLI installed as a development dependency to add contributors or update their contribution types.

To add a new contributor or acknowledge additional contributions from an existing contributor, run the following command from the root of the repository:

```bash
pnpm exec all-contributors add <username> <contribution-types>
```

The list of available contribution types can be found in the official [All Contributors Emoji Key](https://allcontributors.org/docs/en/emoji-key).

Contributors should be listed alphabetically by their display name. After updating and sorting the configuration, regenerate the contributors list:

```bash
pnpm exec all-contributors generate
```

Do not manually edit the automatically generated table in `CONTRIBUTORS.md`.

All changes to the contributors list should be submitted through a pull request targeting the `dev` branch.
