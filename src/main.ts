import { PluginSettingTab, Setting } from "obsidian";
import { Notice, Plugin, setIcon } from "obsidian";

const MODAL_ID = "sr-modal-view";
const CARD_VIEW = ".sr-card-container";

const defaults = {
  "notes": "english"
};
type Paths = typeof defaults;
function cleanPath(raw: string): string {
  const value = raw.trim().replace(/\\/g, "/");
  if (!value || /[:*?"<>|\x00-\x1f]/.test(value) || value.split("/").some(part => !part.trim() || part.startsWith("."))) {
    throw Error("Use a vault-relative path without empty, hidden or parent segments.");
  }
  return value;
}

function pathSettings(owner: Plugin, current: Paths, apply: (next: Paths) => Promise<void>) {
  return new class extends PluginSettingTab {
    display() {
      const el = this.containerEl;
      el.empty();
      const draft = { ...current };
      el.createEl("p", {text:"Paths are relative to the vault. Applying a path never moves or replaces existing files."});
      new Setting(el).setName("Notes to pronounce").setDesc("One vault-relative note per line, including .md. A bare name matches every note of that name.")
        .addTextArea(input => input.setValue(draft.notes).onChange(value => { draft.notes = value; }));
      new Setting(el).addButton(button => button.setButtonText("Apply").setCta().onClick(async () => {
        button.setDisabled(true);
        try {
          draft.notes = [...new Set(draft.notes.split(/\r?\n/).filter(v => v.trim()).map(cleanPath))].join("\n");
          await apply(draft);
          Object.assign(current, draft);
          this.display();
          new Notice("Settings saved");
        } catch (error) { new Notice(String(error)); }
        finally { button.setDisabled(false); }
      }));
    }
  }(owner.app, owner);
}

export = class SpacedRepetitionPronunciation extends Plugin {
  private observer: MutationObserver;
  private modal: HTMLElement | null = null;
  private cardView: Element | null = null;
  private button: HTMLButtonElement | null = null;
  private utterance: SpeechSynthesisUtterance | null = null;

  private paths = {...defaults};
  private sources = new WeakMap<Element, string>();

  async onload() {
    Object.assign(this.paths, (await this.loadData())?.paths);
    this.addSettingTab(pathSettings(this, this.paths, async next => {
      await this.saveData({...await this.loadData(), paths: next});
      Object.assign(this.paths, next);
      this.removeButton();
      this.update();
    }));
    this.registerMarkdownPostProcessor((el, ctx) => {
      if (!ctx.sourcePath) return;
      this.sources.set(el, ctx.sourcePath);
      for (const p of el.querySelectorAll("p")) this.sources.set(p, ctx.sourcePath);
      if (el.closest(CARD_VIEW)) queueMicrotask(() => this.update());
    });
    this.observer = new MutationObserver(() => this.update());
    this.observeWindow();
    this.update();
  }

  onunload() {
    this.observer.disconnect();
    this.removeButton();
    this.stopSpeech();
  }

  observeWindow(modal: HTMLElement | null = null, cardView: Element | null = null) {
    this.observer.disconnect();
    this.modal = modal;
    this.cardView = cardView;

    if (!modal) {
      this.observer.observe(document.body, { childList: true, subtree: true });
      return;
    }

    // Obsidian may detach a wrapper rather than the card or the modal itself.
    for (let parent = (cardView ?? modal).parentElement; parent; parent = parent.parentElement) {
      this.observer.observe(parent, { childList: true });
    }

    if (cardView) {
      this.observer.observe(cardView, {
        childList: true,
        subtree: true,
        characterData: true,
        attributes: true,
        attributeFilter: ["class"],
      });
    } else {
      this.observer.observe(modal, { childList: true, subtree: true });
    }
  }

  update() {
    let modal = this.modal;
    if (!modal?.isConnected) {
      modal = document.getElementById(MODAL_ID);
      if (this.modal && modal !== this.modal) {
        this.removeButton();
        this.stopSpeech();
      }
    }

    const cardView = modal?.querySelector(CARD_VIEW) ?? null;
    if (modal !== this.modal || cardView !== this.cardView) {
      this.observeWindow(modal, cardView);
    }
    const prompt = cardView ? this.getEnglishPrompt(cardView) : null;
    if (this.button && this.button.parentElement === prompt) return;
    this.removeButton();
    if (!prompt) return;

    const button = document.createElement("button");
    button.type = "button";
    button.className = "clickable-icon sr-pronunciation-button";
    button.setAttribute("aria-label", "Произнести по-английски");
    button.title = "Произнести по-английски";
    setIcon(button, "lucide-volume-2");
    button.addEventListener("keydown", (event) => {
      if (event.key === "Enter" || event.key === " ") event.stopPropagation();
    });
    button.addEventListener("click", (event) => {
      event.stopPropagation();
      const text = prompt.textContent.trim();
      if (text) this.speak(text);
    });
    this.button = button;
    prompt.append(button);
  }

  getEnglishPrompt(cardView: Element): Element | null {
    if (cardView.classList.contains("sr-is-hidden")) return null;

    // Spaced Repetition may expose only the basename in the context line.
    const context = cardView.querySelector(".sr-context")?.textContent.trim();


    const content = cardView.querySelector(".sr-content");
    let prompt = content?.firstElementChild;
    if (prompt?.classList.contains("sr-context")) prompt = prompt.nextElementSibling;
    if (prompt?.tagName !== "P" || prompt.querySelector(".cloze-input, .cloze-answer")) return null;

    const path = this.sources.get(prompt) ?? this.sources.get(content);
    const name = path?.split("/").pop()?.replace(/\.md$/i, "") ?? context?.split(" > ")[0];
    const allowed = this.paths.notes.split("\n").filter(Boolean).some(value => {
      if (!value.includes("/") && !/\.md$/i.test(value)) return value === name;
      const expected = /\.md$/i.test(value) ? value : value + ".md";
      if (path) return path === expected;
      if (!name || !this.app) return false;
      const matches = this.app.vault.getMarkdownFiles().filter(file => file.basename === name);
      return matches.length === 1 && matches[0].path === expected;
    });
    if (!allowed) return null;
    const letters = prompt.textContent.match(/\p{L}/gu);
    if (!letters?.length || letters.some((letter) => !/\p{Script=Latin}/u.test(letter))) return null;
    return prompt;
  }

  removeButton() {
    this.button?.remove();
    this.button = null;
  }

  stopSpeech() {
    if (!this.utterance) return;
    this.utterance = null;
    window.speechSynthesis.cancel();
  }

  speak(text: string) {
    const { speechSynthesis, SpeechSynthesisUtterance } = window;
    if (!speechSynthesis || !SpeechSynthesisUtterance) {
      new Notice("Системная озвучка недоступна на этом устройстве.");
      return;
    }

    this.stopSpeech();
    const utterance = new SpeechSynthesisUtterance(text);
    utterance.lang = "en-US";
    utterance.onend = () => {
      if (this.utterance === utterance) this.utterance = null;
    };
    utterance.onerror = ({ error }) => {
      if (this.utterance !== utterance) return;
      this.utterance = null;
      if (error !== "canceled" && error !== "interrupted") {
        new Notice("Не удалось воспроизвести системный голос для английского языка.");
      }
    };
    this.utterance = utterance;
    speechSynthesis.speak(utterance);
  }
};
