# Spaced Repetition Pronunciation

Adds a pronunciation button to English cards in Spaced Repetition.

## BRAT

In Obsidian, enable [BRAT](https://github.com/TfTHacker/obsidian42-brat), choose **Add beta plugin**, enter `https://github.com/chupaniko/obsidian-spaced-repetition-pronunciation` and select the latest release. Enable **Spaced Repetition Pronunciation** in Community plugins.

For manual installation, copy the assets from the [latest release](https://github.com/chupaniko/obsidian-spaced-repetition-pronunciation/releases/latest) into `.obsidian/plugins/spaced-repetition-pronunciation/`. Keep any existing data.json.

Установите и включите Spaced Repetition. Откройте просмотр карточек из заметки `english.md`. У вопроса на латинице появится кнопка озвучки. Плагин использует системную речь en-US. Карточки с пропусками не поддерживаются.

## Выбор заметок

Откройте Settings → Spaced Repetition Pronunciation → Notes to pronounce. Укажите по одной заметке на строку и нажмите Apply.

```text
Languages/Business.md
Vocabulary/Travel.md
english
```

Путь с расширением задаёт конкретный файл от корня хранилища. Имя без папки и расширения совпадает с одноимёнными заметками во всех папках. По умолчанию разрешено `english`. Пустой список отключает кнопки. Если Spaced Repetition передаёт только имя, при неоднозначном пути кнопка не появится. Включите показ контекста карточек для резервного распознавания.

Пример для заметки из списка с тегом вашей колоды. Кнопка появляется у вопроса на латинице, скрыта у кириллицы и карточек с пропусками.

```markdown
#flashcards
morning::утро
вечер::evening
```

## Development and releases

Use Node.js 22. Run `npm ci`, `npm run build` and `npm test`. For local deployment set `OBSIDIAN_VAULT` to the vault path, run `npm run deploy:local` and reload the plugin.

Update manifest.json, versions.json, package.json, package-lock.json and CHANGELOG.md together. Push a tag matching the version (for example `0.1.1`) without a v prefix. GitHub Actions builds and publishes the release assets.

[MIT License](LICENSE)
